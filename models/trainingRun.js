import mongoose from "mongoose";

const trainingRunSchema = new mongoose.Schema({
  symbol: { type: String, required: true },
  interval: { type: String, required: true },
  modelName: { type: String, required: true, unique: true },
  sequenceLength: { type: Number, required: true },
  predictionHorizon: { type: Number, required: true },
  trainingSamples: { type: Number, required: true },
  testSamples: { type: Number, required: true },
  testAccuracy: { type: Number, required: true },
  testLoss: { type: Number, required: true },
  epochs: { type: Number, required: true },
  batchSize: { type: Number, required: true },
  normalizationParams: { type: mongoose.Schema.Types.Mixed },
  status: { 
    type: String, 
    enum: ["PENDING", "TRAINING", "COMPLETED", "FAILED"],
    default: "PENDING"
  },
  backtestResults: {
    totalReturn: Number,
    winRate: Number,
    totalTrades: Number
  },
  createdAt: { type: Date, default: Date.now },
  completedAt: Date
});

export default mongoose.model("TrainingRun", trainingRunSchema);

