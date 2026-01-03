import trainingService from "../services/trainingService.js";

export const trainModel = async (req, res) => {
  try {
    const {
      symbol = "BTCUSDT",
      interval = "5m",
      sequenceLength = 60,
      predictionHorizon = 1,
      epochs = 50,
      batchSize = 32,
      days = 30 // Days of historical data to collect
    } = req.body;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const result = await trainingService.trainModel({
      symbol,
      interval,
      sequenceLength: parseInt(sequenceLength),
      predictionHorizon: parseInt(predictionHorizon),
      epochs: parseInt(epochs),
      batchSize: parseInt(batchSize),
      startDate,
      endDate: new Date()
    });

    res.json({
      success: true,
      message: "Model training completed successfully",
      data: result
    });
  } catch (error) {
    console.error("Training error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

export const backtestModel = async (req, res) => {
  try {
    const { modelName } = req.params;
    const {
      symbol = "BTCUSDT",
      interval = "5m",
      days = 7,
      initialCapital = 10000
    } = req.body;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const results = await trainingService.backtest(modelName, {
      symbol,
      interval,
      startDate,
      endDate: new Date(),
      initialCapital: parseFloat(initialCapital)
    });

    res.json({
      success: true,
      data: results
    });
  } catch (error) {
    console.error("Backtest error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

