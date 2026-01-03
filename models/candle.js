// models/Candle.js
import mongoose from "mongoose";

const candleSchema = new mongoose.Schema({
  pair: { type: String, required: true, index: true },
  interval: { type: String, required: true, index: true }, // e.g. "5m"
  openTime: { type: Date, required: true, index: true }, // unique per pair+interval
  open: Number,
  high: Number,
  low: Number,
  close: Number,
  volume: Number,
  // computed features (snapshot at that candle)
  features: {
    sma10: Number,
    sma30: Number,
    rsi14: Number,
    macd: {
      MACD: Number,
      signal: Number,
      histogram: Number
    }
    // add more as you compute them
  },
  createdAt: { type: Date, default: Date.now }
});

// prevent duplicate insert for same pair+interval+openTime
candleSchema.index({ pair: 1, interval: 1, openTime: 1 }, { unique: true });

export default mongoose.model("Candle", candleSchema);
