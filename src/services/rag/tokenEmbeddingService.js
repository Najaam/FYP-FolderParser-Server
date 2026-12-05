let pipeline = null;
let env = null;

async function getEmbeddingPipeline() {
  if (!pipeline) {
    const transformers = await import("@xenova/transformers");
    pipeline = transformers.pipeline;
    env = transformers.env;

    // Use local cache or allow remote download on first run
    env.allowLocalModels = false;
    env.useBrowserCache = false;
  }
  return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
}

let tokenizer = null;
async function getTokenizer() {
  if (!tokenizer) {
    const { AutoTokenizer } = await import("@xenova/transformers");
    tokenizer = await AutoTokenizer.from_pretrained("Xenova/all-MiniLM-L6-v2");
  }
  return tokenizer;
}

/**
 * Tokenize text into Token IDs and calculate sequence length
 */
async function tokenizeText(text) {
  try {
    const tok = await getTokenizer();
    const encoded = await tok(text, {
      padding: false,
      truncation: true,
      max_length: 512
    });

    const tokenIds = Array.from(encoded.input_ids.data).map(Number);
    return {
      tokenIds,
      tokenCount: tokenIds.length
    };
  } catch (error) {
    console.error("Tokenization error:", error);
    return {
      tokenIds: [],
      tokenCount: text.split(/\s+/).length
    };
  }
}

/**
 * Generate 384-dimensional dense vector embeddings with mean pooling & normalization
 */
async function generateEmbedding(text) {
  try {
    const extractor = await getEmbeddingPipeline();
    const output = await extractor(text, {
      pooling: "mean",
      normalize: true
    });
    return Array.from(output.data);
  } catch (error) {
    console.error("Embedding generation error:", error);
    throw error;
  }
}

module.exports = {
  tokenizeText,
  generateEmbedding
};

