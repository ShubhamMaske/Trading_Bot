/**
 * Training Service
 * Orchestrates the entire ML training pipeline
 */

import dataCollectionService from "./dataCollection.js";
import featureEngineeringService from "./featureEngineering.js";
import mlModelService from "./mlModel.js";
import TrainingRun from "../models/trainingRun.js";

class TrainingService {
  /**
   * Full training pipeline
   * @param {Object} config - Training configuration
   */
  async trainModel(config = {}) {
    const {
      symbol = "BTCUSDT",
      interval = "5m",
      sequenceLength = 60,
      predictionHorizon = 1,
      trainTestSplit = 0.8,
      epochs = 50,
      batchSize = 32,
      startDate = null,
      endDate = new Date()
    } = config;

    console.log("🤖 Starting ML Model Training Pipeline...");
    console.log(`   Symbol: ${symbol}`);
    console.log(`   Interval: ${interval}`);
    console.log(`   Sequence Length: ${sequenceLength}`);
    console.log(`   Prediction Horizon: ${predictionHorizon} steps`);

    try {
      // Step 1: Collect/Retrieve historical data
      console.log("\n📊 Step 1: Collecting historical data...");
      let candles;
      
      if (startDate) {
        // Collect new data
        await dataCollectionService.collectHistoricalData(symbol, interval, startDate, endDate);
        candles = await dataCollectionService.getStoredCandles(symbol, interval, null, startDate, endDate);
      } else {
        // Use existing data
        candles = await dataCollectionService.getStoredCandles(symbol, interval);
      }

      if (candles.length < 200) {
        throw new Error(`Insufficient data: Need at least 200 candles, got ${candles.length}`);
      }

      console.log(`   ✓ Collected ${candles.length} candles`);

      // Step 2: Feature engineering
      console.log("\n🔧 Step 2: Engineering features...");
      const features = featureEngineeringService.calculateFeatures(candles);
      console.log(`   ✓ Created ${features.length} feature vectors`);
      console.log(`   ✓ Feature count: ${Object.keys(features[0]).length - 1} features per sample`);

      // Step 3: Normalize features
      console.log("\n📐 Step 3: Normalizing features...");
      const { normalized, normalizationParams } = featureEngineeringService.normalizeFeatures(features);
      console.log(`   ✓ Normalized ${normalized.length} feature vectors`);

      // Step 4: Create sequences
      console.log("\n🔄 Step 4: Creating sequences...");
      const { sequences, labels } = featureEngineeringService.createSequences(
        normalized,
        sequenceLength,
        predictionHorizon
      );
      console.log(`   ✓ Created ${sequences.length} sequences`);

      // Convert labels to one-hot encoding
      const oneHotLabels = labels.map(label => {
        if (label === -1) return [1, 0, 0]; // SELL
        if (label === 1) return [0, 0, 1];  // BUY
        return [0, 1, 0]; // HOLD
      });

      // Step 5: Split train/test
      console.log("\n✂️  Step 5: Splitting data...");
      const splitIndex = Math.floor(sequences.length * trainTestSplit);
      const trainSequences = sequences.slice(0, splitIndex);
      const trainLabels = oneHotLabels.slice(0, splitIndex);
      const testSequences = sequences.slice(splitIndex);
      const testLabels = oneHotLabels.slice(splitIndex);

      console.log(`   ✓ Training: ${trainSequences.length} samples`);
      console.log(`   ✓ Testing: ${testSequences.length} samples`);

      // Step 6: Create and train model
      console.log("\n🧠 Step 6: Creating model...");
      const featureCount = normalized[0].length;
      mlModelService.createModel([sequenceLength, featureCount], {
        hiddenLayers: [128, 64, 32],
        dropout: 0.2,
        learningRate: 0.001
      });

      // Step 7: Train model
      console.log("\n🏋️  Step 7: Training model...");
      const trainingHistory = await mlModelService.train(trainSequences, trainLabels, {
        epochs: epochs,
        batchSize: batchSize,
        validationSplit: 0.2,
        verbose: 1
      });

      // Step 8: Evaluate model
      console.log("\n📈 Step 8: Evaluating model...");
      const evaluation = await mlModelService.evaluate(testSequences, testLabels);
      console.log(`   ✓ Test Loss: ${evaluation.loss.toFixed(4)}`);
      console.log(`   ✓ Test Accuracy: ${(evaluation.accuracy * 100).toFixed(2)}%`);

      // Step 9: Save model
      console.log("\n💾 Step 9: Saving model...");
      const modelName = `model_${symbol}_${interval}_${Date.now()}`;
      await mlModelService.saveModel(modelName);

      // Step 10: Save training run metadata
      const trainingRun = await TrainingRun.create({
        symbol,
        interval,
        modelName,
        sequenceLength,
        predictionHorizon,
        trainingSamples: trainSequences.length,
        testSamples: testSequences.length,
        testAccuracy: evaluation.accuracy,
        testLoss: evaluation.loss,
        epochs: epochs,
        batchSize: batchSize,
        normalizationParams: normalizationParams,
        status: "COMPLETED"
      });

      console.log("\n✅ Training pipeline completed successfully!");
      console.log(`   Model saved as: ${modelName}`);
      console.log(`   Training Run ID: ${trainingRun._id}`);

      return {
        modelName,
        trainingRun: trainingRun._id,
        evaluation,
        trainingHistory
      };
    } catch (error) {
      console.error("❌ Training pipeline failed:", error.message);
      throw error;
    }
  }

  /**
   * Backtest a trained model
   * @param {string} modelName - Name of the model to backtest
   * @param {Object} config - Backtest configuration
   */
  async backtest(modelName, config = {}) {
    const {
      symbol = "BTCUSDT",
      interval = "5m",
      startDate = null,
      endDate = new Date(),
      initialCapital = 10000,
      commission = 0.001 // 0.1% commission
    } = config;

    console.log(`🔬 Starting backtest for model: ${modelName}`);

    try {
      // Load model
      await mlModelService.loadModel(modelName);

      // Get test data
      const candles = await dataCollectionService.getStoredCandles(
        symbol,
        interval,
        null,
        startDate,
        endDate
      );

      if (candles.length < 200) {
        throw new Error("Insufficient data for backtesting");
      }

      // Generate features and sequences
      const features = featureEngineeringService.calculateFeatures(candles);
      const { normalized } = featureEngineeringService.normalizeFeatures(features);
      const { sequences } = featureEngineeringService.createSequences(normalized, 60, 1);

      // Get predictions
      const predictions = await mlModelService.predict(sequences);

      // Simulate trading
      let capital = initialCapital;
      let position = 0; // 0 = no position, 1 = long, -1 = short
      let entryPrice = 0;
      const trades = [];
      let wins = 0;
      let losses = 0;

      for (let i = 0; i < predictions.length; i++) {
        const pred = predictions[i];
        const currentPrice = candles[60 + i].close; // Offset by sequence length

        // Execute signal if confidence > 0.6
        if (pred.confidence > 0.6) {
          if (pred.signal === "BUY" && position !== 1) {
            // Close short if exists
            if (position === -1) {
              const pnl = (entryPrice - currentPrice) / entryPrice;
              capital *= (1 + pnl - commission);
              trades.push({ type: "CLOSE_SHORT", price: currentPrice, pnl });
              if (pnl > 0) wins++; else losses++;
            }
            // Open long
            position = 1;
            entryPrice = currentPrice;
            trades.push({ type: "OPEN_LONG", price: currentPrice });
          } else if (pred.signal === "SELL" && position !== -1) {
            // Close long if exists
            if (position === 1) {
              const pnl = (currentPrice - entryPrice) / entryPrice;
              capital *= (1 + pnl - commission);
              trades.push({ type: "CLOSE_LONG", price: currentPrice, pnl });
              if (pnl > 0) wins++; else losses++;
            }
            // Open short
            position = -1;
            entryPrice = currentPrice;
            trades.push({ type: "OPEN_SHORT", price: currentPrice });
          }
        }
      }

      // Close final position
      if (position !== 0) {
        const finalPrice = candles[candles.length - 1].close;
        const pnl = position === 1 
          ? (finalPrice - entryPrice) / entryPrice
          : (entryPrice - finalPrice) / entryPrice;
        capital *= (1 + pnl - commission);
        trades.push({ 
          type: position === 1 ? "CLOSE_LONG" : "CLOSE_SHORT", 
          price: finalPrice, 
          pnl 
        });
        if (pnl > 0) wins++; else losses++;
      }

      const totalReturn = ((capital - initialCapital) / initialCapital) * 100;
      const winRate = trades.length > 0 ? (wins / (wins + losses)) * 100 : 0;

      const results = {
        initialCapital,
        finalCapital: capital,
        totalReturn,
        totalTrades: trades.length,
        wins,
        losses,
        winRate,
        trades
      };

      console.log(`✅ Backtest completed:`);
      console.log(`   Initial Capital: $${initialCapital.toFixed(2)}`);
      console.log(`   Final Capital: $${capital.toFixed(2)}`);
      console.log(`   Total Return: ${totalReturn.toFixed(2)}%`);
      console.log(`   Win Rate: ${winRate.toFixed(2)}%`);
      console.log(`   Total Trades: ${trades.length}`);

      return results;
    } catch (error) {
      console.error("❌ Backtest failed:", error.message);
      throw error;
    }
  }
}

export default new TrainingService();

