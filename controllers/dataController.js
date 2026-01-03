import dataCollectionService from "../services/dataCollection.js";

export const collectHistoricalData = async (req, res) => {
  try {
    const {
      symbol = "BTCUSDT",
      interval = "5m",
      days = 30
    } = req.body;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const result = await dataCollectionService.collectHistoricalData(
      symbol,
      interval,
      startDate,
      new Date()
    );

    res.json({
      success: true,
      message: "Historical data collection completed",
      data: result
    });
  } catch (error) {
    console.error("Data collection error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

export const updateLatestData = async (req, res) => {
  try {
    const { symbol = "BTCUSDT", interval = "5m" } = req.body;

    const saved = await dataCollectionService.updateLatestCandles(symbol, interval);

    res.json({
      success: true,
      message: "Latest data updated",
      candlesSaved: saved
    });
  } catch (error) {
    console.error("Data update error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

export const getDataStats = async (req, res) => {
  try {
    const { symbol = "BTCUSDT", interval = "5m" } = req.query;

    const candles = await dataCollectionService.getStoredCandles(symbol, interval, 1);
    
    const latest = candles.length > 0 ? candles[candles.length - 1] : null;
    const oldest = candles.length > 0 ? candles[0] : null;

    res.json({
      success: true,
      data: {
        totalCandles: candles.length,
        oldestCandle: oldest?.openTime || null,
        latestCandle: latest?.openTime || null,
        symbol,
        interval
      }
    });
  } catch (error) {
    console.error("Data stats error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

