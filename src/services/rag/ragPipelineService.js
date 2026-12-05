const fs = require("fs");
const path = require("path");
const CodeChunk = require("../../models/CodeChunk");
const { tokenizeText, generateEmbedding } = require("./tokenEmbeddingService");
const { calculateAttentionWeights } = require("./attentionScorer");

const EXCLUDED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".mongodb-data",
  "sandbox"
]);

const SUPPORTED_EXTS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs"]);

/**
 * Scan project files recursively and gather code files
 */
function collectCodeFiles(dirPath, rootDir, fileList = []) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRS.has(entry.name)) {
        collectCodeFiles(fullPath, rootDir, fileList);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTS.has(ext)) {
        fileList.push({
          fullPath,
          relativePath: path.relative(rootDir, fullPath).replace(/\\/g, "/")
        });
      }
    }
  }

  return fileList;
}

/**
 * Infer chunk type from path and content
 */
function inferChunkType(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.includes("controller")) return "controller";
  if (lower.includes("route")) return "route";
  if (lower.includes("model") || lower.includes("schema")) return "model";
  if (lower.includes("middleware")) return "middleware";
  if (lower.includes("service")) return "service";
  return "general";
}

/**
 * Chunk a single file content logically into digestible blocks (max ~400 lines or by functions)
 */
function chunkFileContent(content, relPath) {
  const lines = content.split("\n");
  const chunks = [];
  const chunkSize = 60; // Lines per chunk for fine-grained attention
  const overlap = 10;

  if (lines.length <= chunkSize) {
    chunks.push({
      content: content.trim(),
      startLine: 1,
      endLine: lines.length
    });
    return chunks;
  }

  let start = 0;
  while (start < lines.length) {
    const end = Math.min(start + chunkSize, lines.length);
    const slice = lines.slice(start, end).join("\n").trim();
    if (slice.length > 0) {
      chunks.push({
        content: slice,
        startLine: start + 1,
        endLine: end
      });
    }
    start += (chunkSize - overlap);
  }

  return chunks;
}

/**
 * Index a project codebase: Tokenize, embed, and save chunks to MongoDB
 */
async function indexCodebase({ projectId, folderPath }) {
  const absolutePath = path.resolve(folderPath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Project path does not exist: ${absolutePath}`);
  }

  const files = collectCodeFiles(absolutePath, absolutePath);
  console.log(`[RAG] Found ${files.length} code files to index for project: ${projectId}`);

  // Clean old chunks for this project
  await CodeChunk.deleteMany({ projectId });

  let positionalCounter = 0;
  const chunkDocs = [];

  for (const file of files) {
    try {
      const content = fs.readFileSync(file.fullPath, "utf-8");
      if (!content.trim()) continue;

      const rawChunks = chunkFileContent(content, file.relativePath);
      const chunkType = inferChunkType(file.relativePath);

      for (const rc of rawChunks) {
        // 1. Tokenize into Token IDs
        const { tokenIds, tokenCount } = await tokenizeText(rc.content);

        // 2. Generate Dense Embedding (384 floats)
        const embedding = await generateEmbedding(rc.content);

        chunkDocs.push({
          projectId,
          folderPath: absolutePath,
          filePath: file.fullPath,
          relativePath: file.relativePath,
          chunkType,
          symbolName: path.basename(file.relativePath),
          content: rc.content,
          tokenIds,
          tokenCount,
          positionalIndex: positionalCounter++,
          embedding,
          metadata: {
            startLine: rc.startLine,
            endLine: rc.endLine
          }
        });
      }
    } catch (err) {
      console.warn(`[RAG] Failed to index ${file.relativePath}:`, err.message);
    }
  }

  if (chunkDocs.length > 0) {
    // Insert into MongoDB in batches
    await CodeChunk.insertMany(chunkDocs);
  }

  return {
    success: true,
    totalFiles: files.length,
    totalChunksIndexed: chunkDocs.length,
    projectId
  };
}

/**
 * Retrieve top relevant code chunks using Scaled Dot-Product Attention & Cosine scoring
 */
async function retrieveContext({ projectId, query, topK = 5 }) {
  // 1. Generate query embedding and tokenization
  const { tokenIds: queryTokenIds, tokenCount: queryTokenCount } = await tokenizeText(query);
  const queryEmbedding = await generateEmbedding(query);

  // 2. Fetch candidate chunks for this project from MongoDB
  const candidates = await CodeChunk.find({ projectId }).lean();

  if (!candidates || candidates.length === 0) {
    return {
      query,
      queryTokenCount,
      chunks: [],
      augmentedPromptContext: ""
    };
  }

  // 3. Compute Attention Weights & Relevance Scores
  const rankedChunks = calculateAttentionWeights(queryEmbedding, candidates);
  const topChunks = rankedChunks.slice(0, topK);

  // 4. Construct context string for LLM
  const contextString = topChunks
    .map(
      (c, idx) =>
        `--- Context Chunk #${idx + 1} (${c.relativePath} | Type: ${c.chunkType} | Relevance: ${(c.relevanceScore * 100).toFixed(1)}%) ---\n${c.content}\n`
    )
    .join("\n");

  return {
    query,
    queryTokenCount,
    totalCandidates: candidates.length,
    topChunks,
    augmentedPromptContext: contextString
  };
}

module.exports = {
  indexCodebase,
  retrieveContext
};

