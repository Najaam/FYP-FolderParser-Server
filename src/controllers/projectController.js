const mongoose = require("mongoose");
const { analyzeProject, deleteOwnedProject, getOwnedProjects } = require("../services/projectService");

async function listProjects(req, res) {
  try {
    const projects = await getOwnedProjects(req.user.id);
    return res.status(200).json({ success: true, projects });
  } catch (error) {
    console.error("List projects error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load saved projects" });
  }
}

async function saveAndAnalyzeProject(req, res) {
  try {
    if (req.body?.consent !== true) {
      return res.status(400).json({
        success: false,
        message: "Consent is required before saving a project to your workspace"
      });
    }

    const result = await analyzeProject({ userId: req.user.id, folderPath: req.body.folderPath });
    return res.status(200).json(result);
  } catch (error) {
    const status = error.status || 500;
    if (status === 500) console.error("Save and analyze project error:", error.message);
    return res.status(status).json({ success: false, message: error.message || "Could not analyze saved project" });
  }
}

async function analyzeSavedProject(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: "Saved project not found" });
    }
    const result = await analyzeProject({ userId: req.user.id, projectId: req.params.id });
    return res.status(200).json(result);
  } catch (error) {
    const status = error.status || 500;
    if (status === 500) console.error("Analyze saved project error:", error.message);
    return res.status(status).json({ success: false, message: error.message || "Could not analyze saved project" });
  }
}

async function removeSavedProject(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: "Saved project not found" });
    }
    const removed = await deleteOwnedProject({ userId: req.user.id, projectId: req.params.id });
    if (!removed) return res.status(404).json({ success: false, message: "Saved project not found" });
    return res.status(200).json({ success: true, message: "Saved project and its analysis snapshots were removed" });
  } catch (error) {
    console.error("Remove saved project error:", error.message);
    return res.status(500).json({ success: false, message: "Could not remove saved project" });
  }
}

module.exports = { analyzeSavedProject, listProjects, removeSavedProject, saveAndAnalyzeProject };
