import express from "express";
import dotenv from "dotenv";
import signalRoute from "./routes/signalRoute.js";
import trainingRoute from "./routes/trainingRoute.js";
import dataRoute from "./routes/dataRoute.js";
import { connectDB } from "./config/db.js";
import cron from "node-cron";
import aiSignalService from "./services/aiSignalService.js";
import dataCollectionService from "./services/dataCollection.js";
import Signal from "./models/signals.js";
import { evaluateSignalPerformance } from "./utils/cronJobs.js";

dotenv.config();
const app = express();
app.use(express.json());

// Routes
app.use("/api/signal", signalRoute);
app.use("/api/training", trainingRoute);
app.use("/api/data", dataRoute);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Schedule cron job: Generate AI signals every 15 minutes
cron.schedule("*/15 * * * *", async () => {
  console.log("⏰ Running AI signal generation cron...");
  try {
    // Try AI signal first, fallback to basic if model not available
    let signalData;
    try {
      signalData = await aiSignalService.generateSignal("BTCUSDT", "5m");
      signalData.signalStrength = aiSignalService.getSignalStrength(signalData.confidence);
    } catch (aiError) {
      console.warn("AI signal unavailable, using basic signal:", aiError.message);
      // Fallback to basic signal generation
      const { generateSignal } = await import("./routes/signalRoute.js");
      const basicSignal = await generateSignal();
      signalData = {
        pair: "BTCUSDT",
        latestClose: basicSignal.latestClose,
        signal: basicSignal.signal,
        source: "BASIC",
        smaShort: basicSignal.smaShort,
        smaLong: basicSignal.smaLong,
        rsi: basicSignal.rsi,
        timestamp: new Date()
      };
    }

    await Signal.create(signalData);
    console.log(`✅ Signal saved: ${signalData.signal} (${signalData.source})${signalData.confidence ? ` - Confidence: ${(signalData.confidence * 100).toFixed(1)}%` : ''} at ${new Date().toLocaleTimeString()}`);
  } catch (err) {
    console.error("❌ Cron job failed:", err.message);
  }
});

// Schedule cron job: Update latest candle data every 5 minutes
cron.schedule("*/5 * * * *", async () => {
  console.log("📊 Updating latest candle data...");
  try {
    await dataCollectionService.updateLatestCandles("BTCUSDT", "5m");
  } catch (err) {
    console.error("❌ Data update failed:", err.message);
  }
});

// Schedule cron job: Evaluate signal performance every 15 minutes
cron.schedule("*/15 * * * *", async () => {
  console.log("📈 Evaluating signal performance...");
  try {
    await evaluateSignalPerformance();
  } catch (err) {
    console.error("❌ Signal evaluation failed:", err.message);
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Trading Bot Server running on port ${PORT}`);
  console.log(`📡 API Endpoints:`);
  console.log(`   GET  /api/signal - Get current signal`);
  console.log(`   GET  /api/signal/latest - Get latest saved signal`);
  console.log(`   GET  /api/signal/history - Get signal history`);
  console.log(`   POST /api/training/train - Train ML model`);
  console.log(`   POST /api/training/backtest/:modelName - Backtest model`);
  console.log(`   POST /api/data/collect - Collect historical data`);
  console.log(`   POST /api/data/update - Update latest data`);
  console.log(`   GET  /api/data/stats - Get data statistics`);
});
