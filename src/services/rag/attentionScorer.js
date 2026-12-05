/**
 * Attention Scorer and Cosine Similarity Calculation
 *
 * Implements scaled dot-product attention scoring and cosine similarity
 * between Query vector Q and Key vectors K.
 */

function dotProduct(vecA, vecB) {
  let sum = 0;
  const len = Math.min(vecA.length, vecB.length);
  for (let i = 0; i < len; i++) {
    sum += vecA[i] * vecB[i];
  }
  return sum;
}

function magnitude(vec) {
  let sum = 0;
  for (let i = 0; i < vec.length; i++) {
    sum += vec[i] * vec[i];
  }
  return Math.sqrt(sum);
}

function cosineSimilarity(vecA, vecB) {
  const dot = dotProduct(vecA, vecB);
  const magA = magnitude(vecA);
  const magB = magnitude(vecB);
  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
}

/**
 * Scaled Dot-Product Attention:
 * Attention(Q, K) = Softmax( (Q . K^T) / sqrt(d_k) )
 */
function calculateAttentionWeights(queryEmbedding, chunkCandidates) {
  if (!chunkCandidates || chunkCandidates.length === 0) return [];

  const d_k = queryEmbedding.length || 384;
  const sqrt_dk = Math.sqrt(d_k);

  // 1. Calculate raw scaled dot-product scores
  const rawScores = chunkCandidates.map((chunk) => {
    const rawDot = dotProduct(queryEmbedding, chunk.embedding);
    const scaledScore = rawDot / sqrt_dk;
    const cosine = cosineSimilarity(queryEmbedding, chunk.embedding);
    return {
      chunk,
      scaledScore,
      cosine
    };
  });

  // 2. Softmax normalization over the top candidates to get Attention Probability Distribution
  const maxScaled = Math.max(...rawScores.map((s) => s.scaledScore));
  const expScores = rawScores.map((s) => Math.exp(s.scaledScore - maxScaled));
  const sumExp = expScores.reduce((acc, val) => acc + val, 0);

  const scoredResults = rawScores.map((item, index) => {
    const attentionWeight = sumExp > 0 ? expScores[index] / sumExp : 0;
    return {
      chunkId: item.chunk._id,
      filePath: item.chunk.filePath,
      relativePath: item.chunk.relativePath,
      chunkType: item.chunk.chunkType,
      symbolName: item.chunk.symbolName,
      content: item.chunk.content,
      tokenCount: item.chunk.tokenCount,
      positionalIndex: item.chunk.positionalIndex,
      attentionWeight: Number(attentionWeight.toFixed(4)),
      cosineScore: Number(item.cosine.toFixed(4)),
      relevanceScore: Number(((item.cosine * 0.7) + (attentionWeight * 0.3)).toFixed(4))
    };
  });

  // Sort descending by highest relevance score
  return scoredResults.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

module.exports = {
  cosineSimilarity,
  dotProduct,
  calculateAttentionWeights
};

