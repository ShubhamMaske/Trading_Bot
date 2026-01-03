/**
 * AI Signal Service
 * Uses trained ML models to generate trading signals with confidence scores
 */

import dataCollectionService from "./dataCollection.js";
import featureEngineeringService from "./featureEngineering.js";
import mlModelService from "./mlModel.js";
import TrainingRun from "../models/trainingRun.js";

class AISignalService {
  /**
   * Generate AI-powered trading signal
   * @param {string} symbol - Trading pair
   * @param {string} interval - Time interval
   * @param {string} modelName - Name of the model to use (optional, uses latest if not provided)
   */
  async generateSignal(symbol = "BTCUSDT", interval = "5m", modelName = null) {
    try {
      // Load the latest model if not specified
      if (!modelName) {
        const latestRun = await TrainingRun.findOne({ 
          symbol, 
          interval, 
          status: "COMPLETED" 
        })
        .sort({ createdAt: -1 });

        if (!latestRun) {
          throw new Error(`No trained model found for ${symbol} ${interval}. Please train a model first.`);
        }

        modelName = latestRun.modelName;
      }

      // Load model
      await mlModelService.loadModel(modelName);

      // Get latest candles (need enough for sequence + features)
      const candles = await dataCollectionService.getStoredCandles(symbol, interval, 200);
      
      if (candles.length < 100) {
        // Fetch more if needed
        await dataCollectionService.updateLatestCandles(symbol, interval);
        const updatedCandles = await dataCollectionService.getStoredCandles(symbol, interval, 200);
        candles.push(...updatedCandles);
        candles.sort((a, b) => a.openTime - b.openTime);
      }

      if (candles.length < 100) {
        throw new Error("Insufficient data for signal generation");
      }

      // Calculate features
      const features = featureEngineeringService.calculateFeatures(candles);
      
      // Get normalization params from training run
      const trainingRun = await TrainingRun.findOne({ modelName });
      const normalizationParams = trainingRun?.normalizationParams;

      // Normalize features
      const { normalized } = featureEngineeringService.normalizeFeatures(
        features,
        normalizationParams
      );

      // Create sequence (last 60 time steps)
      const sequenceLength = trainingRun?.sequenceLength || 60;
      const sequence = normalized.slice(-sequenceLength);

      if (sequence.length < sequenceLength) {
        throw new Error(`Insufficient sequence data. Need ${sequenceLength}, got ${sequence.length}`);
      }

      // Get prediction
      const predictions = await mlModelService.predict([sequence]);
      const prediction = predictions[0];

      // Get latest price data
      const latestCandle = candles[candles.length - 1];
      const latestFeatures = features[features.length - 1];

      return {
        pair: symbol,
        signal: prediction.signal,
        confidence: prediction.confidence,
        probabilities: prediction.probabilities,
        latestPrice: latestCandle.close,
        timestamp: new Date(),
        modelName: modelName,
        indicators: {
          sma10: latestFeatures.sma10,
          sma20: latestFeatures.sma20,
          sma50: latestFeatures.sma50,
          rsi14: latestFeatures.rsi14,
          macd: latestFeatures.macd,
          macdSignal: latestFeatures.macdSignal,
          macdHistogram: latestFeatures.macdHistogram,
          bbPosition: latestFeatures.bbPosition,
          adx: latestFeatures.adx
        },
        // Additional context
        priceChange: latestFeatures.priceChange,
        volumeRatio: latestFeatures.volumeRatio
      };
    } catch (error) {
      console.error("Error generating AI signal:", error.message);
      throw error;
    }
  }

  /**
   * Get signal strength/confidence interpretation
   */
  getSignalStrength(confidence) {
    if (confidence >= 0.8) return "VERY_STRONG";
    if (confidence >= 0.65) return "STRONG";
    if (confidence >= 0.5) return "MODERATE";
    return "WEAK";
  }
}

export default new AISignalService();

