const { indexCodebase, retrieveContext } = require("../services/rag/ragPipelineService");
const { generateTestsWithVariation } = require("../services/rag/ragComparisonService");
const CodeChunk = require("../models/CodeChunk");

/**
 * Trigger indexing of a local codebase into MongoDB
 */
async function handleIndexCodebase(req, res) {
  try {
    const { projectId, folderPath } = req.body;

    if (!projectId || !folderPath) {
      return res.status(400).json({
        success: false,
        message: "projectId and folderPath are required"
      });
    }

    const result = await indexCodebase({ projectId, folderPath });
    return res.status(200).json(result);
  } catch (error) {
    console.error("RAG indexing error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to index codebase"
    });
  }
}

/**
 * Query RAG retrieval: returns top attention-weighted chunks & score breakdown
 */
async function handleRetrieveContext(req, res) {
  try {
    const { projectId, query, topK } = req.body;

    if (!projectId || !query) {
      return res.status(400).json({
        success: false,
        message: "projectId and query are required"
      });
    }

    const result = await retrieveContext({
      projectId,
      query,
      topK: topK || 5
    });

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error("RAG retrieval error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve context"
    });
  }
}

/**
 * Run test generation across variations (without_rag, with_rag, guided_rag)
 * for meeting evaluation and comparison chart metrics
 */
async function handleCompareVariations(req, res) {
  try {
    const { projectId, userStory, topK } = req.body;

    if (!projectId || !userStory) {
      return res.status(400).json({
        success: false,
        message: "projectId and userStory are required"
      });
    }

    // Run parallel evaluation for With RAG vs Without RAG
    const [withoutRagResult, withRagResult, guidedRagResult] = await Promise.all([
      generateTestsWithVariation({ projectId, userStory, variation: "without_rag", topK }),
      generateTestsWithVariation({ projectId, userStory, variation: "with_rag", topK }),
      generateTestsWithVariation({ projectId, userStory, variation: "guided_rag", topK })
    ]);

    return res.status(200).json({
      success: true,
      projectId,
      userStory,
      comparison: {
        withoutRag: withoutRagResult,
        withRag: withRagResult,
        guidedRag: guidedRagResult
      }
    });
  } catch (error) {
    console.error("RAG comparison error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to compare variations"
    });
  }
}

/**
 * Get project indexing status
 */
async function handleGetIndexStatus(req, res) {
  try {
    const { projectId } = req.params;
    const count = await CodeChunk.countDocuments({ projectId });
    return res.status(200).json({
      success: true,
      projectId,
      isIndexed: count > 0,
      totalChunks: count
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
}

module.exports = {
  handleIndexCodebase,
  handleRetrieveContext,
  handleCompareVariations,
  handleGetIndexStatus
};

