const mongoose = require("mongoose");

const projectFileSnapshotSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    relativePath: { type: String, required: true },
    hash: { type: String, required: true },
    fileEntry: { type: mongoose.Schema.Types.Mixed, required: true }
  },
  { timestamps: true }
);

projectFileSnapshotSchema.index({ projectId: 1, relativePath: 1 }, { unique: true });
projectFileSnapshotSchema.index({ userId: 1, projectId: 1 });

module.exports = mongoose.model("ProjectFileSnapshot", projectFileSnapshotSchema);
