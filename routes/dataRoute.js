import express from "express";
import * as dataController from "../controllers/dataController.js";

const router = express.Router();

router.post("/collect", dataController.collectHistoricalData);
router.post("/update", dataController.updateLatestData);
router.get("/stats", dataController.getDataStats);

export default router;

