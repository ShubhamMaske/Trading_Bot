import fetch from "node-fetch";
import Signal from "../models/signals.js";

export const evaluateSignalPerformance = async () => {
  try {
    // Find signals where no outcome assigned and older than 1 hour
    const pendingSignals = await Signal.find({
      outcome: "PENDING",
      timestamp: { $lte: new Date(Date.now() - 60 * 60 * 1000) }, // older than 1 hour
    });

    for (const signal of pendingSignals) {
      const { latestClose, signal: direction } = signal;

      // Fetch current price (same Binance API you're already using)
      const priceResponse = await fetch(
        "https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT"
      );
      const priceData = await priceResponse.json();
      const currentPrice = parseFloat(priceData.price);

      // Calculate profit percentage
      const profitPercent =
        direction === "BUY"
          ? ((currentPrice - latestClose) / latestClose) * 100
          : ((latestClose - currentPrice) / latestClose) * 100;

      // Determine outcome
      const outcome = profitPercent > 0 ? "WIN" : "LOSS";

      // Update the signal
      await Signal.findByIdAndUpdate(signal._id, {
        outcome,
        profitPercent: profitPercent.toFixed(2),
      });

      console.log(`Updated signal ${signal._id}: ${outcome} (${profitPercent.toFixed(2)}%)`);
    }
  } catch (error) {
    console.error("Error evaluating signal performance:", error.message);
  }
};
