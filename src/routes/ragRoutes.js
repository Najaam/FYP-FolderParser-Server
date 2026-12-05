const express = require("express");
const {
  handleIndexCodebase,
  handleRetrieveContext,
  handleCompareVariations,
  handleGetIndexStatus
} = require("../controllers/ragController");

const router = express.Router();

router.post("/index", handleIndexCodebase);
router.post("/retrieve", handleRetrieveContext);
router.post("/compare", handleCompareVariations);
router.get("/status/:projectId", handleGetIndexStatus);

module.exports = router;

