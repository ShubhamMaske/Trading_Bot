/**
 * ML Model Service
 * Handles model creation, training, prediction, and persistence
 */

import * as tf from "@tensorflow/tfjs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class MLModelService {
  constructor() {
    this.model = null;
    this.modelPath = path.join(__dirname, "../models/ml");
    this.ensureModelDirectory();
  }

  ensureModelDirectory() {
    if (!fs.existsSync(this.modelPath)) {
      fs.mkdirSync(this.modelPath, { recursive: true });
    }
  }

  /**
   * Create a new neural network model
   * @param {number} inputShape - Shape of input features [sequenceLength, featureCount]
   * @param {Object} options - Model configuration options
   */
  createModel(inputShape, options = {}) {
    const {
      hiddenLayers = [128, 64, 32],
      dropout = 0.2,
      learningRate = 0.001
    } = options;

    const model = tf.sequential();

    // Input layer
    model.add(tf.layers.lstm({
      units: hiddenLayers[0],
      returnSequences: hiddenLayers.length > 1,
      inputShape: inputShape,
      dropout: dropout
    }));

    // Hidden LSTM layers
    for (let i = 1; i < hiddenLayers.length - 1; i++) {
      model.add(tf.layers.lstm({
        units: hiddenLayers[i],
        returnSequences: i < hiddenLayers.length - 2,
        dropout: dropout
      }));
    }

    // Dense layers
    model.add(tf.layers.dense({
      units: hiddenLayers[hiddenLayers.length - 1],
      activation: 'relu'
    }));

    model.add(tf.layers.dropout({ rate: dropout }));

    // Output layer: 3 classes (SELL=-1, HOLD=0, BUY=1)
    model.add(tf.layers.dense({
      units: 3,
      activation: 'softmax'
    }));

    // Compile model
    model.compile({
      optimizer: tf.train.adam(learningRate),
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy']
    });

    this.model = model;
    console.log("✅ ML Model created successfully");
    return model;
  }

  /**
   * Train the model
   * @param {Array} sequences - Training sequences
   * @param {Array} labels - Training labels (one-hot encoded)
   * @param {Object} options - Training options
   */
  async train(sequences, labels, options = {}) {
    if (!this.model) {
      throw new Error("Model not created. Call createModel() first.");
    }

    const {
      epochs = 50,
      batchSize = 32,
      validationSplit = 0.2,
      verbose = 1
    } = options;

    // Convert to tensors
    const xs = tf.tensor3d(sequences);
    const ys = tf.tensor2d(labels);

    console.log(`🚀 Starting model training...`);
    console.log(`   Training samples: ${sequences.length}`);
    console.log(`   Epochs: ${epochs}`);
    console.log(`   Batch size: ${batchSize}`);

    // Train model
    const history = await this.model.fit(xs, ys, {
      epochs: epochs,
      batchSize: batchSize,
      validationSplit: validationSplit,
      verbose: verbose,
      callbacks: {
        onEpochEnd: (epoch, logs) => {
          if (verbose > 0) {
            console.log(`   Epoch ${epoch + 1}/${epochs} - loss: ${logs.loss.toFixed(4)}, acc: ${logs.acc.toFixed(4)}, val_loss: ${logs.val_loss?.toFixed(4)}, val_acc: ${logs.val_acc?.toFixed(4)}`);
          }
        }
      }
    });

    // Clean up tensors
    xs.dispose();
    ys.dispose();

    console.log("✅ Model training completed");
    return history;
  }

  /**
   * Make predictions
   * @param {Array} sequences - Input sequences for prediction
   * @returns {Array} Predictions with confidence scores
   */
  async predict(sequences) {
    if (!this.model) {
      throw new Error("Model not loaded. Load or create a model first.");
    }

    const xs = tf.tensor3d(sequences);
    const predictions = this.model.predict(xs);
    const predictionsArray = await predictions.array();
    
    xs.dispose();
    predictions.dispose();

    // Convert predictions to signal format
    return predictionsArray.map(pred => {
      const [sellProb, holdProb, buyProb] = pred;
      const maxProb = Math.max(sellProb, holdProb, buyProb);
      let signal = "HOLD";
      let confidence = holdProb;

      if (buyProb > sellProb && buyProb > holdProb) {
        signal = "BUY";
        confidence = buyProb;
      } else if (sellProb > buyProb && sellProb > holdProb) {
        signal = "SELL";
        confidence = sellProb;
      }

      return {
        signal,
        confidence: confidence,
        probabilities: {
          BUY: buyProb,
          HOLD: holdProb,
          SELL: sellProb
        }
      };
    });
  }

  /**
   * Save model to disk
   * @param {string} modelName - Name for the saved model
   */
  async saveModel(modelName = "trading_model") {
    if (!this.model) {
      throw new Error("No model to save");
    }

    const savePath = path.join(this.modelPath, modelName);
    
    // Ensure directory exists
    if (!fs.existsSync(savePath)) {
      fs.mkdirSync(savePath, { recursive: true });
    }

    // Save model (browser version uses local storage path format)
    await this.model.save(`file://${savePath}`);
    console.log(`✅ Model saved to ${savePath}`);
    return savePath;
  }

  /**
   * Load model from disk
   * @param {string} modelName - Name of the model to load
   */
  async loadModel(modelName = "trading_model") {
    const modelPath = path.join(this.modelPath, modelName);
    const modelJsonPath = path.join(modelPath, "model.json");
    
    if (!fs.existsSync(modelJsonPath)) {
      throw new Error(`Model not found at ${modelPath}. Please train a model first.`);
    }

    // Load model using file:// protocol
    this.model = await tf.loadLayersModel(`file://${modelJsonPath}`);
    console.log(`✅ Model loaded from ${modelPath}`);
    return this.model;
  }

  /**
   * Get model summary
   */
  getModelSummary() {
    if (!this.model) {
      return null;
    }
    this.model.summary();
    return {
      layers: this.model.layers.length,
      trainableParams: this.model.countParams()
    };
  }

  /**
   * Evaluate model performance
   * @param {Array} testSequences - Test sequences
   * @param {Array} testLabels - Test labels (one-hot encoded)
   */
  async evaluate(testSequences, testLabels) {
    if (!this.model) {
      throw new Error("Model not loaded");
    }

    const xs = tf.tensor3d(testSequences);
    const ys = tf.tensor2d(testLabels);

    const result = await this.model.evaluate(xs, ys);
    const loss = await result[0].array();
    const accuracy = await result[1].array();

    xs.dispose();
    ys.dispose();
    result[0].dispose();
    result[1].dispose();

    return {
      loss: loss[0],
      accuracy: accuracy[0]
    };
  }
}

export default new MLModelService();

