const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const Project = require("../models/Project");
const ProjectFileSnapshot = require("../models/ProjectFileSnapshot");
const { readLocalFolder } = require("./localFolderservice");

const ignoredFolders = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".vscode"
]);
const sourceExtensions = new Set([".js", ".jsx", ".ts", ".tsx"]);
const supportedJsonFiles = new Set(["package.json", "tsconfig.json", "jsconfig.json"]);

function getFolderKey(folderPath) {
  const absolutePath = path.resolve(folderPath);
  return process.platform === "win32" ? absolutePath.toLowerCase() : absolutePath;
}

function isSnapshotFile(filePath) {
  return sourceExtensions.has(path.extname(filePath)) || supportedJsonFiles.has(path.basename(filePath));
}

function toPersistedFileEntry(fileEntry) {
  const parseResult = fileEntry?.parseResult;
  const summary = parseResult?.summary;
  if (!summary || !Object.prototype.hasOwnProperty.call(summary, "data")) return fileEntry;

  return {
    ...fileEntry,
    parseResult: {
      ...parseResult,
      summary: Object.fromEntries(Object.entries(summary).filter(([key]) => key !== "data"))
    }
  };
}

function readProjectFolder(folderPath, previousSnapshots) {
  const snapshots = new Map();
  const changedSnapshots = new Map();
  const addedFiles = [];
  const modifiedFiles = [];

  function readNode(absolutePath) {
    const name = path.basename(absolutePath);
    if (ignoredFolders.has(name)) return null;

    const stats = fs.statSync(absolutePath);
    if (stats.isDirectory()) {
      const children = fs.readdirSync(absolutePath)
        .map((childName) => readNode(path.join(absolutePath, childName)))
        .filter(Boolean);
      return { name, path: absolutePath, type: "folder", children };
    }
    if (!stats.isFile()) return null;

    if (!isSnapshotFile(absolutePath)) return readLocalFolder(absolutePath);

    const relativePath = path.relative(folderPath, absolutePath).split(path.sep).join("/");
    const contents = fs.readFileSync(absolutePath);
    const hash = crypto.createHash("sha256").update(contents).digest("hex");
    const previous = previousSnapshots.get(relativePath);

    if (previous?.hash === hash) {
      const reusedEntry = toPersistedFileEntry(previous.fileEntry);
      if (reusedEntry !== previous.fileEntry) {
        changedSnapshots.set(relativePath, { hash, fileEntry: reusedEntry });
      }
      snapshots.set(relativePath, { hash, fileEntry: reusedEntry });
      return reusedEntry;
    }

    const fileEntry = readLocalFolder(absolutePath);
    const snapshot = { hash, fileEntry: toPersistedFileEntry(fileEntry) };
    snapshots.set(relativePath, snapshot);
    changedSnapshots.set(relativePath, snapshot);
    (previous ? modifiedFiles : addedFiles).push(relativePath);
    return fileEntry;
  }

  return {
    tree: readNode(folderPath),
    snapshots,
    changedSnapshots,
    addedFiles,
    modifiedFiles
  };
}

async function getOwnedProjects(userId) {
  return Project.find({ userId })
    .select("name folderPath fileCount lastAnalyzedAt lastChangeSet updatedAt")
    .sort({ updatedAt: -1 })
    .lean();
}

async function analyzeProject({ userId, folderPath, projectId }) {
  let project;
  if (projectId) {
    project = await Project.findOne({ _id: projectId, userId });
    if (!project) {
      const error = new Error("Saved project not found");
      error.status = 404;
      throw error;
    }
    folderPath = project.folderPath;
  }

  if (typeof folderPath !== "string" || !folderPath.trim()) {
    const error = new Error("folderPath is required");
    error.status = 400;
    throw error;
  }

  const absolutePath = path.resolve(folderPath.trim());
  if (!fs.existsSync(absolutePath)) {
    const error = new Error("Folder does not exist");
    error.status = 404;
    throw error;
  }
  if (!fs.statSync(absolutePath).isDirectory()) {
    const error = new Error("Provided path is not a folder");
    error.status = 400;
    throw error;
  }

  if (!projectId) {
    const folderKey = getFolderKey(absolutePath);
    project = await Project.findOneAndUpdate(
      { userId, folderKey },
      {
        $setOnInsert: {
          userId,
          folderKey,
          folderPath: absolutePath,
          name: path.basename(absolutePath) || absolutePath
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  const priorDocuments = await ProjectFileSnapshot.find({ userId, projectId: project._id })
    .select("relativePath hash fileEntry")
    .lean();
  const priorSnapshots = new Map(priorDocuments.map((item) => [item.relativePath, item]));
  const scan = readProjectFolder(absolutePath, priorSnapshots);
  if (!scan.tree) {
    const error = new Error("The selected folder could not be scanned");
    error.status = 400;
    throw error;
  }

  const deletedFiles = Array.from(priorSnapshots.keys()).filter((relativePath) => !scan.snapshots.has(relativePath));
  const changedFiles = [...scan.addedFiles, ...scan.modifiedFiles].sort();
  const changeSet = {
    addedFiles: scan.addedFiles.sort(),
    modifiedFiles: scan.modifiedFiles.sort(),
    deletedFiles: deletedFiles.sort(),
    changedFiles,
    hasChanges: changedFiles.length > 0 || deletedFiles.length > 0
  };
  const firstAnalysis = !project.lastAnalyzedAt;
  project.folderPath = absolutePath;
  project.name = path.basename(absolutePath) || project.name;
  project.fileCount = scan.snapshots.size;
  project.lastAnalyzedAt = new Date();
  project.lastChangeSet = changeSet;
  await project.save();

  const bulkOperations = Array.from(scan.changedSnapshots, ([relativePath, snapshot]) => ({
    updateOne: {
      filter: { projectId: project._id, userId, relativePath },
      update: {
        $set: { hash: snapshot.hash, fileEntry: snapshot.fileEntry },
        $setOnInsert: { projectId: project._id, userId, relativePath }
      },
      upsert: true
    }
  }));
  if (bulkOperations.length) await ProjectFileSnapshot.bulkWrite(bulkOperations);
  if (deletedFiles.length) {
    await ProjectFileSnapshot.deleteMany({ userId, projectId: project._id, relativePath: { $in: deletedFiles } });
  }

  return {
    success: true,
    message: "Saved project analyzed successfully",
    folderPath: absolutePath,
    result: scan.tree,
    project: {
      id: project._id.toString(),
      name: project.name,
      lastAnalyzedAt: project.lastAnalyzedAt,
      fileCount: project.fileCount
    },
    projectId: project._id.toString(),
    analysisMode: firstAnalysis ? "initial" : "incremental",
    ...changeSet
  };
}

async function deleteOwnedProject({ userId, projectId }) {
  const project = await Project.findOneAndDelete({ _id: projectId, userId });
  if (!project) return false;
  await ProjectFileSnapshot.deleteMany({ userId, projectId: project._id });
  return true;
}

module.exports = { analyzeProject, deleteOwnedProject, getOwnedProjects };
