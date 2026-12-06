const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    folderPath: { type: String, required: true },
    folderKey: { type: String, required: true },
    fileCount: { type: Number, default: 0 },
    lastAnalyzedAt: { type: Date, default: null },
    lastChangeSet: {
      addedFiles: { type: [String], default: [] },
      modifiedFiles: { type: [String], default: [] },
      deletedFiles: { type: [String], default: [] },
      changedFiles: { type: [String], default: [] },
      hasChanges: { type: Boolean, default: false }
    }
  },
  { timestamps: true }
);

projectSchema.index({ userId: 1, folderKey: 1 }, { unique: true });

module.exports = mongoose.model("Project", projectSchema);
