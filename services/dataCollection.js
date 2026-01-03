/**
 * Historical Data Collection Service
 * Fetches and stores historical candle data from Binance for ML training
 */

import fetch from "node-fetch";
import Candle from "../models/candle.js";

class DataCollectionService {
  /**
   * Fetch klines from Binance API
   * @param {string} symbol - Trading pair (e.g., "BTCUSDT")
   * @param {string} interval - Time interval (1m, 5m, 15m, 1h, 4h, 1d)
   * @param {number} limit - Number of candles to fetch (max 1000)
   * @param {number} startTime - Optional start timestamp
   * @param {number} endTime - Optional end timestamp
   */
  async fetchKlines(symbol = "BTCUSDT", interval = "5m", limit = 1000, startTime = null, endTime = null) {
    let url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    
    if (startTime) url += `&startTime=${startTime}`;
    if (endTime) url += `&endTime=${endTime}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Binance API error: ${response.status} - ${response.statusText}`);
      }
      const data = await response.json();
      
      return data.map(k => ({
        openTime: new Date(k[0]),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5]),
        closeTime: new Date(k[6]),
        quoteVolume: parseFloat(k[7]),
        trades: parseInt(k[8]),
        takerBuyBaseVolume: parseFloat(k[9]),
        takerBuyQuoteVolume: parseFloat(k[10])
      }));
    } catch (error) {
      console.error(`Error fetching klines for ${symbol}:`, error.message);
      throw error;
    }
  }

  /**
   * Fetch historical data in batches and store in database
   * @param {string} symbol - Trading pair
   * @param {string} interval - Time interval
   * @param {Date} startDate - Start date for historical data
   * @param {Date} endDate - End date (default: now)
   */
  async collectHistoricalData(symbol = "BTCUSDT", interval = "5m", startDate, endDate = new Date()) {
    console.log(`📊 Starting historical data collection for ${symbol} (${interval})...`);
    
    const startTime = startDate.getTime();
    const endTime = endDate.getTime();
    let currentStart = startTime;
    let totalCollected = 0;
    let totalSaved = 0;

    try {
      while (currentStart < endTime) {
        // Fetch batch of 1000 candles (Binance max limit)
        const klines = await this.fetchKlines(symbol, interval, 1000, currentStart, endTime);
        
        if (klines.length === 0) break;

        // Save to database
        for (const kline of klines) {
          try {
            await Candle.findOneAndUpdate(
              {
                pair: symbol,
                interval: interval,
                openTime: kline.openTime
              },
              {
                pair: symbol,
                interval: interval,
                openTime: kline.openTime,
                open: kline.open,
                high: kline.high,
                low: kline.low,
                close: kline.close,
                volume: kline.volume
              },
              { upsert: true, new: true }
            );
            totalSaved++;
          } catch (err) {
            // Skip duplicates or other errors
            if (err.code !== 11000) {
              console.error(`Error saving candle:`, err.message);
            }
          }
        }

        totalCollected += klines.length;
        console.log(`  ✓ Collected ${klines.length} candles (Total: ${totalCollected})`);

        // Move to next batch (use closeTime of last candle)
        currentStart = klines[klines.length - 1].closeTime.getTime() + 1;

        // Rate limiting: wait 1 second between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log(`✅ Historical data collection complete! Saved ${totalSaved} candles to database.`);
      return { totalCollected, totalSaved };
    } catch (error) {
      console.error("Error in historical data collection:", error.message);
      throw error;
    }
  }

  /**
   * Get stored candles from database
   * @param {string} symbol - Trading pair
   * @param {string} interval - Time interval
   * @param {number} limit - Number of candles to retrieve
   * @param {Date} startDate - Optional start date filter
   * @param {Date} endDate - Optional end date filter
   */
  async getStoredCandles(symbol = "BTCUSDT", interval = "5m", limit = null, startDate = null, endDate = null) {
    const query = { pair: symbol, interval: interval };
    
    if (startDate || endDate) {
      query.openTime = {};
      if (startDate) query.openTime.$gte = startDate;
      if (endDate) query.openTime.$lte = endDate;
    }

    const candles = await Candle.find(query)
      .sort({ openTime: 1 })
      .limit(limit || 10000);

    return candles;
  }

  /**
   * Update latest candles (for real-time data collection)
   */
  async updateLatestCandles(symbol = "BTCUSDT", interval = "5m") {
    try {
      // Get the latest candle from database
      const latestCandle = await Candle.findOne({ pair: symbol, interval: interval })
        .sort({ openTime: -1 });

      const startTime = latestCandle 
        ? latestCandle.openTime.getTime() + 1 
        : Date.now() - (7 * 24 * 60 * 60 * 1000); // Default to 7 days ago

      const klines = await this.fetchKlines(symbol, interval, 1000, startTime);

      let saved = 0;
      for (const kline of klines) {
        try {
          await Candle.findOneAndUpdate(
            {
              pair: symbol,
              interval: interval,
              openTime: kline.openTime
            },
            {
              pair: symbol,
              interval: interval,
              openTime: kline.openTime,
              open: kline.open,
              high: kline.high,
              low: kline.low,
              close: kline.close,
              volume: kline.volume
            },
            { upsert: true, new: true }
          );
          saved++;
        } catch (err) {
          if (err.code !== 11000) {
            console.error(`Error updating candle:`, err.message);
          }
        }
      }

      console.log(`✅ Updated ${saved} latest candles for ${symbol} (${interval})`);
      return saved;
    } catch (error) {
      console.error("Error updating latest candles:", error.message);
      throw error;
    }
  }
}

export default new DataCollectionService();

