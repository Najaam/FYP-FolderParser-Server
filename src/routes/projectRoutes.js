const express = require("express");
const {
  analyzeSavedProject,
  listProjects,
  removeSavedProject,
  saveAndAnalyzeProject
} = require("../controllers/projectController");

const router = express.Router();

router.get("/", listProjects);
router.post("/analyze", saveAndAnalyzeProject);
router.post("/:id/analyze", analyzeSavedProject);
router.delete("/:id", removeSavedProject);

module.exports = router;
