const mongoose = require("mongoose");

const CodeChunkSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      required: true,
      index: true
    },
    folderPath: {
      type: String,
      required: true
    },
    filePath: {
      type: String,
      required: true
    },
    relativePath: {
      type: String,
      required: true
    },
    chunkType: {
      type: String,
      enum: ["route", "controller", "model", "middleware", "service", "general"],
      default: "general"
    },
    symbolName: {
      type: String,
      default: ""
    },
    content: {
      type: String,
      required: true
    },
    tokenIds: {
      type: [Number],
      default: []
    },
    tokenCount: {
      type: Number,
      default: 0
    },
    positionalIndex: {
      type: Number,
      default: 0
    },
    embedding: {
      type: [Number],
      required: true
    },
    metadata: {
      startLine: { type: Number, default: 1 },
      endLine: { type: Number, default: 1 },
      httpMethod: { type: String, default: "" },
      routePath: { type: String, default: "" }
    }
  },
  {
    timestamps: true
  }
);


// Compound index for querying project chunks fast
CodeChunkSchema.index({ projectId: 1, relativePath: 1 });

module.exports = mongoose.model("CodeChunk", CodeChunkSchema);

