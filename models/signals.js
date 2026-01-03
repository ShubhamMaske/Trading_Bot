import mongoose from "mongoose";

const signalSchema = new mongoose.Schema({
  pair: String,
  latestClose: Number,
  // Legacy fields (for backward compatibility)
  smaShort: Number,
  smaLong: Number,
  rsi: Number,
  // AI fields
  signal: String, // BUY, SELL, HOLD
  confidence: Number, // 0-1 confidence score
  signalStrength: String, // VERY_STRONG, STRONG, MODERATE, WEAK
  probabilities: {
    BUY: Number,
    HOLD: Number,
    SELL: Number
  },
  modelName: String, // Name of the ML model used
  source: { type: String, enum: ["AI", "BASIC"], default: "BASIC" },
  // Technical indicators (for reference)
  indicators: {
    sma10: Number,
    sma20: Number,
    sma50: Number,
    rsi14: Number,
    macd: Number,
    macdSignal: Number,
    macdHistogram: Number,
    bbPosition: Number,
    adx: Number
  },
  priceChange: Number,
  volumeRatio: Number,
  // Performance tracking
  timestamp: { type: Date, default: Date.now },
  outcome: { type: String, default: "PENDING", enum: ["PENDING", "WIN", "LOSS"] },
  profitPercent: { type: Number, default: null },
});

export default mongoose.model("Signal", signalSchema);
