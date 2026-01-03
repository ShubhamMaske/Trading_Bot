import express from "express";
import * as trainingController from "../controllers/trainingController.js";

const router = express.Router();

router.post("/train", trainingController.trainModel);
router.post("/backtest/:modelName", trainingController.backtestModel);

export default router;

