const { retrieveContext } = require("./ragPipelineService");

const DEEPSEEK_API_URL =
  process.env.DEEPSEEK_API_URL || "https://api.deepseek.com/chat/completions";

const DEEPSEEK_API_KEY =
  process.env.deepseek_model_api || process.env.DEEPSEEK_API_KEY;

const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL || "deepseek-v4-flash";

/**
 * System Guidelines for Test Generation (Balanced, avoids over-prompting)
 */
const BASE_TESTING_GUIDELINE = `
You are an expert QA and Jest testing architect.
Generate comprehensive, production-grade Jest tests based on the provided scenario.
Include both positive and negative boundary cases.
Output clean JSON containing the test suite and assertions.
`;

/**
 * Generate Tests across 3 Variations:
 * 1. 'without_rag': Uses only user story / raw query
 * 2. 'with_rag': Uses Scaled Dot-Product Attention & Cosine retrieved code chunks
 * 3. 'guided_rag': Uses RAG + Curated Test Design Guidelines & Few-Shot rules
 */
async function generateTestsWithVariation({
  projectId,
  userStory,
  variation = "with_rag", // "without_rag" | "with_rag" | "guided_rag"
  topK = 5
}) {
  const startTime = Date.now();
  let retrievedData = null;
  let userPrompt = "";

  if (variation === "without_rag") {
    // Mode 1: Without RAG (Raw LLM)
    userPrompt = `User Scenario / Requirement:\n"${userStory}"\n\nGenerate Jest test cases covering this scenario.`;
  } else {
    // Mode 2 & 3: With RAG Context
    retrievedData = await retrieveContext({
      projectId,
      query: userStory,
      topK
    });

    userPrompt = `User Scenario:\n"${userStory}"\n\nRelevant Codebase Context (Retrieved via Scaled Dot-Product Attention):\n${retrievedData.augmentedPromptContext}\n\n`;

    if (variation === "guided_rag") {
      // Mode 3: Guided RAG (Guidelines + High-accuracy schema alignment)
      userPrompt += `
Testing Guidelines:
1. Mock external services and DB calls cleanly.
2. Assert exact response status codes and body structure from the retrieved code.
3. Test edge cases: invalid tokens, missing fields, duplicate records.
`;
    }

    userPrompt += `Generate precise Jest unit/integration tests matching the exact handlers and models found above.`;
  }

  // Call DeepSeek LLM via native fetch (built-in Node.js)
  let responseText = "";
  try {
    const res = await fetch(DEEPSEEK_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          { role: "system", content: BASE_TESTING_GUIDELINE },
          { role: "user", content: userPrompt }
        ],
        temperature: variation === "without_rag" ? 0.7 : 0.2
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`DeepSeek API failed with status ${res.status}: ${errText}`);
    }

    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || "";
  } catch (err) {
    console.error("DeepSeek API call error:", err.message);
    throw new Error(err.message);
  }

  const durationMs = Date.now() - startTime;

  return {
    variation,
    durationMs,
    retrievedChunksCount: retrievedData?.topChunks?.length || 0,
    topRankedChunks: retrievedData?.topChunks || [],
    generatedTests: responseText,
    metrics: {
      hasGroundingContext: Boolean(retrievedData && retrievedData.topChunks.length > 0),
      avgAttentionWeight: retrievedData?.topChunks?.length
        ? Number(
            (
              retrievedData.topChunks.reduce((acc, c) => acc + c.attentionWeight, 0) /
              retrievedData.topChunks.length
            ).toFixed(4)
          )
        : 0,
      avgCosineSimilarity: retrievedData?.topChunks?.length
        ? Number(
            (
              retrievedData.topChunks.reduce((acc, c) => acc + c.cosineScore, 0) /
              retrievedData.topChunks.length
            ).toFixed(4)
          )
        : 0
    }
  };
}

module.exports = {
  generateTestsWithVariation
};

