/**
 * Feature Engineering Service
 * Creates ML-ready features from raw candle data
 */

import { 
  SMA, EMA, RSI, MACD, BollingerBands, Stochastic, 
  ATR, ADX, CCI, OBV, WilliamsR 
} from "technicalindicators";

// Helper function to safely calculate indicators
const safeCalculate = (fn, defaultValue = []) => {
  try {
    return fn() || defaultValue;
  } catch (error) {
    console.warn(`Indicator calculation failed: ${error.message}`);
    return defaultValue;
  }
};

class FeatureEngineeringService {
  /**
   * Calculate all technical indicators for a series of candles
   * @param {Array} candles - Array of candle objects with OHLCV data
   * @returns {Array} Array of feature objects
   */
  calculateFeatures(candles) {
    if (candles.length < 50) {
      throw new Error("Need at least 50 candles for feature calculation");
    }

    const closes = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);
    const opens = candles.map(c => c.open);
    const volumes = candles.map(c => c.volume);

    // Calculate indicators
    const sma10 = SMA.calculate({ period: 10, values: closes });
    const sma20 = SMA.calculate({ period: 20, values: closes });
    const sma30 = SMA.calculate({ period: 30, values: closes });
    const sma50 = SMA.calculate({ period: 50, values: closes });
    
    const ema12 = EMA.calculate({ period: 12, values: closes });
    const ema26 = EMA.calculate({ period: 26, values: closes });
    
    const rsi14 = RSI.calculate({ period: 14, values: closes });
    const rsi7 = RSI.calculate({ period: 7, values: closes });
    
    const macd = MACD.calculate({
      fastPeriod: 12,
      slowPeriod: 26,
      signalPeriod: 9,
      values: closes
    });

    const bb = BollingerBands.calculate({
      period: 20,
      stdDev: 2,
      values: closes
    });

    const stoch = safeCalculate(() => Stochastic.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 14,
      signalPeriod: 3
    }), []);

    const atr = safeCalculate(() => ATR.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 14
    }), []);

    const adx = safeCalculate(() => ADX.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 14
    }), []);

    const cci = safeCalculate(() => CCI.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 20
    }), []);

    const obv = safeCalculate(() => OBV.calculate({
      close: closes,
      volume: volumes
    }), []);

    const williamsR = safeCalculate(() => WilliamsR.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 14
    }), []);

    // Create feature vectors for each candle
    const features = [];
    const maxLength = candles.length;
    const startIdx = 50; // Start from index 50 to have all indicators

    for (let i = startIdx; i < maxLength; i++) {
      const idx = i - startIdx;
      
      // Price-based features
      const priceChange = (closes[i] - closes[i - 1]) / closes[i - 1];
      const highLowRatio = (highs[i] - lows[i]) / closes[i];
      const openCloseRatio = (closes[i] - opens[i]) / opens[i];
      
      // Volume features
      const volumeChange = volumes[i] > 0 ? (volumes[i] - volumes[i - 1]) / volumes[i - 1] : 0;
      const volumeSMA = volumes.slice(Math.max(0, i - 20), i + 1).reduce((a, b) => a + b, 0) / Math.min(20, i + 1);
      const volumeRatio = volumes[i] / volumeSMA;

      // Feature vector
      const feature = {
        // Price features
        close: closes[i],
        priceChange: priceChange,
        highLowRatio: highLowRatio,
        openCloseRatio: openCloseRatio,
        
        // Moving averages
        sma10: sma10[idx] || null,
        sma20: sma20[idx] || null,
        sma30: sma30[idx] || null,
        sma50: sma50[idx] || null,
        ema12: ema12[idx] || null,
        ema26: ema26[idx] || null,
        
        // Price relative to MAs
        priceVsSma10: sma10[idx] ? (closes[i] - sma10[idx]) / sma10[idx] : 0,
        priceVsSma20: sma20[idx] ? (closes[i] - sma20[idx]) / sma20[idx] : 0,
        priceVsSma50: sma50[idx] ? (closes[i] - sma50[idx]) / sma50[idx] : 0,
        sma10VsSma20: sma10[idx] && sma20[idx] ? (sma10[idx] - sma20[idx]) / sma20[idx] : 0,
        sma20VsSma50: sma20[idx] && sma50[idx] ? (sma20[idx] - sma50[idx]) / sma50[idx] : 0,
        
        // RSI
        rsi14: rsi14[idx] || null,
        rsi7: rsi7[idx] || null,
        
        // MACD
        macd: macd[idx]?.MACD || null,
        macdSignal: macd[idx]?.signal || null,
        macdHistogram: macd[idx]?.histogram || null,
        
        // Bollinger Bands
        bbUpper: bb[idx]?.upper || null,
        bbMiddle: bb[idx]?.middle || null,
        bbLower: bb[idx]?.lower || null,
        bbWidth: bb[idx] ? (bb[idx].upper - bb[idx].lower) / bb[idx].middle : null,
        bbPosition: bb[idx] ? (closes[i] - bb[idx].lower) / (bb[idx].upper - bb[idx].lower) : null,
        
        // Stochastic
        stochK: stoch[idx]?.k || null,
        stochD: stoch[idx]?.d || null,
        
        // ATR (volatility)
        atr: atr[idx] || null,
        atrPercent: atr[idx] ? atr[idx] / closes[i] : null,
        
        // ADX (trend strength)
        adx: adx[idx]?.adx || null,
        plusDI: adx[idx]?.pdi || null,
        minusDI: adx[idx]?.mdi || null,
        
        // CCI
        cci: cci[idx] || null,
        
        // OBV
        obv: obv[idx] || null,
        obvChange: idx > 0 && obv[idx] && obv[idx - 1] ? (obv[idx] - obv[idx - 1]) / Math.abs(obv[idx - 1]) : 0,
        
        // Williams %R
        williamsR: williamsR[idx] || null,
        
        // Volume features
        volume: volumes[i],
        volumeChange: volumeChange,
        volumeRatio: volumeRatio,
        
        // Timestamp
        timestamp: candles[i].openTime || new Date()
      };

      features.push(feature);
    }

    return features;
  }

  /**
   * Normalize features for ML model input
   * @param {Array} features - Array of feature objects
   * @param {Object} normalizationParams - Min/max values for normalization
   * @returns {Array} Normalized feature arrays
   */
  normalizeFeatures(features, normalizationParams = null) {
    if (features.length === 0) return [];

    // Extract feature names (excluding timestamp)
    const featureNames = Object.keys(features[0]).filter(key => key !== 'timestamp');
    
    // Calculate normalization params if not provided
    if (!normalizationParams) {
      normalizationParams = {};
      featureNames.forEach(name => {
        const values = features.map(f => f[name]).filter(v => v !== null && !isNaN(v));
        if (values.length > 0) {
          normalizationParams[name] = {
            min: Math.min(...values),
            max: Math.max(...values)
          };
        }
      });
    }

    // Normalize features
    const normalized = features.map(feature => {
      return featureNames.map(name => {
        const value = feature[name];
        if (value === null || isNaN(value)) return 0;
        
        const params = normalizationParams[name];
        if (!params || params.max === params.min) return value;
        
        // Min-max normalization to [0, 1]
        return (value - params.min) / (params.max - params.min);
      });
    });

    return { normalized, normalizationParams };
  }

  /**
   * Create sequences for time series prediction (LSTM/RNN style)
   * @param {Array} features - Array of normalized feature arrays
   * @param {number} sequenceLength - Number of time steps to look back
   * @param {number} predictionHorizon - Number of steps ahead to predict
   * @returns {Object} Training sequences and labels
   */
  createSequences(features, sequenceLength = 60, predictionHorizon = 1) {
    const sequences = [];
    const labels = [];

    for (let i = sequenceLength; i < features.length - predictionHorizon; i++) {
      // Input sequence: last N time steps
      const sequence = features.slice(i - sequenceLength, i);
      
      // Label: future price change (for predictionHorizon steps ahead)
      const currentPrice = features[i][0]; // Assuming first feature is close price
      const futurePrice = features[i + predictionHorizon][0];
      const priceChange = (futurePrice - currentPrice) / currentPrice;
      
      // Convert to classification: BUY (1), SELL (-1), HOLD (0)
      let label = 0; // HOLD
      if (priceChange > 0.01) label = 1; // BUY (1%+ gain)
      else if (priceChange < -0.01) label = -1; // SELL (1%+ loss)
      
      sequences.push(sequence);
      labels.push(label);
    }

    return { sequences, labels };
  }
}

export default new FeatureEngineeringService();

