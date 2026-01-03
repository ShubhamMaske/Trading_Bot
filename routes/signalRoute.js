import express from "express";
import fetch from "node-fetch";
import { SMA, RSI } from "technicalindicators";
import { formatISO } from 'date-fns';
import aiSignalService from "../services/aiSignalService.js";
import Signal from "../models/signals.js";

const router = express.Router();

async function getKlines(symbol = "BTCUSDT", interval = "5m", limit = 100) {
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Binance API error: ${res.status}`);
  const data = await res.json();
  return data.map(k => ({
    close: Number(k[4]),
    volume: Number(k[5]),
    closeTime: k[6],
  }));
}

// Legacy basic signal generation (fallback)
export async function generateSignal() {
  const klines = await getKlines();
  const closes = klines.map(k => k.close);

  const smaShort = SMA.calculate({ period: 10, values: closes });
  const smaLong = SMA.calculate({ period: 30, values: closes });
  const rsi = RSI.calculate({ period: 14, values: closes });

  const latestClose = closes.at(-1);
  const latestSmaShort = smaShort.at(-1);
  const latestSmaLong = smaLong.at(-1);
  const latestRsi = rsi.at(-1);

  let signal = "HOLD";
  if (latestSmaShort > latestSmaLong && latestRsi < 70) signal = "BUY";
  if (latestSmaShort < latestSmaLong && latestRsi > 30) signal = "SELL";

  return {
    pair: "BTC/USDT",
    latestClose,
    smaShort: latestSmaShort,
    smaLong: latestSmaLong,
    rsi: latestRsi,
    signal,
    timestamp: formatISO(new Date()),
  };
}

// AI-powered signal generation (primary)
router.get("/", async (req, res) => {
  try {
    const { symbol = "BTCUSDT", interval = "5m", useAI = "true" } = req.query;
    
    let result;
    
    if (useAI === "true") {
      // Try AI signal first
      try {
        result = await aiSignalService.generateSignal(symbol, interval);
        result.source = "AI";
        result.signalStrength = aiSignalService.getSignalStrength(result.confidence);
      } catch (aiError) {
        // Fallback to basic if AI model not available
        console.warn("AI signal failed, using basic signal:", aiError.message);
        result = await generateSignal();
        result.source = "BASIC";
      }
    } else {
      // Use basic signal
      result = await generateSignal();
      result.source = "BASIC";
    }

    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
});

// Get latest signal from database
router.get("/latest", async (req, res) => {
  try {
    const latestSignal = await Signal.findOne()
      .sort({ timestamp: -1 });
    
    if (!latestSignal) {
      return res.status(404).json({
        success: false,
        message: "No signals found"
      });
    }

    res.json({
      success: true,
      data: latestSignal
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// Get signal history
router.get("/history", async (req, res) => {
  try {
    const { limit = 50, outcome } = req.query;
    
    const query = {};
    if (outcome) query.outcome = outcome;

    const signals = await Signal.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: signals.length,
      data: signals
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

export default router;
