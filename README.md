# 🤖 AI Trading Bot

An intelligent cryptocurrency trading bot that uses machine learning to learn from historical data and generate strong buy/sell signals.

## 🚀 Features

- **AI-Powered Signal Generation**: Uses LSTM neural networks trained on historical market data
- **Advanced Feature Engineering**: 30+ technical indicators (SMA, EMA, RSI, MACD, Bollinger Bands, ADX, CCI, OBV, etc.)
- **Historical Data Collection**: Automated collection and storage of candle data from Binance
- **Model Training Pipeline**: End-to-end ML training with backtesting capabilities
- **Confidence Scoring**: Each signal includes confidence level and probability distribution
- **Performance Tracking**: Automatic evaluation of signal outcomes
- **RESTful API**: Complete API for training, data collection, and signal generation

## 📋 Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

## 🛠️ Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd TradingBot
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```env
MONGO_URI=mongodb://localhost:27017/cryptoBot
PORT=5000
```

4. Start MongoDB (if running locally):
```bash
# Windows
mongod

# Mac/Linux
sudo systemctl start mongod
```

5. Start the server:
```bash
npm start
```

## 📚 API Endpoints

### Signal Generation
- `GET /api/signal` - Get current AI-powered trading signal
  - Query params: `symbol` (default: BTCUSDT), `interval` (default: 5m), `useAI` (default: true)
- `GET /api/signal/latest` - Get the latest saved signal from database
- `GET /api/signal/history` - Get signal history
  - Query params: `limit` (default: 50), `outcome` (optional: WIN/LOSS/PENDING)

### Model Training
- `POST /api/training/train` - Train a new ML model
  ```json
  {
    "symbol": "BTCUSDT",
    "interval": "5m",
    "sequenceLength": 60,
    "predictionHorizon": 1,
    "epochs": 50,
    "batchSize": 32,
    "days": 30
  }
  ```
- `POST /api/training/backtest/:modelName` - Backtest a trained model
  ```json
  {
    "symbol": "BTCUSDT",
    "interval": "5m",
    "days": 7,
    "initialCapital": 10000
  }
  ```

### Data Collection
- `POST /api/data/collect` - Collect historical data
  ```json
  {
    "symbol": "BTCUSDT",
    "interval": "5m",
    "days": 30
  }
  ```
- `POST /api/data/update` - Update latest candle data
  ```json
  {
    "symbol": "BTCUSDT",
    "interval": "5m"
  }
  ```
- `GET /api/data/stats` - Get data statistics
  - Query params: `symbol`, `interval`

## 🎯 Quick Start Guide

### Step 1: Collect Historical Data
First, you need to collect historical data for training:

```bash
curl -X POST http://localhost:5000/api/data/collect \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "BTCUSDT",
    "interval": "5m",
    "days": 60
  }'
```

### Step 2: Train Your First Model
Train an AI model on the collected data:

```bash
curl -X POST http://localhost:5000/api/training/train \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "BTCUSDT",
    "interval": "5m",
    "sequenceLength": 60,
    "predictionHorizon": 1,
    "epochs": 50,
    "batchSize": 32,
    "days": 60
  }'
```

This will:
- Collect historical data (if needed)
- Engineer features from raw candles
- Train an LSTM neural network
- Evaluate model performance
- Save the trained model

### Step 3: Get AI Signals
Once trained, get AI-powered signals:

```bash
curl http://localhost:5000/api/signal?symbol=BTCUSDT&interval=5m
```

Response example:
```json
{
  "success": true,
  "data": {
    "pair": "BTCUSDT",
    "signal": "BUY",
    "confidence": 0.85,
    "signalStrength": "STRONG",
    "probabilities": {
      "BUY": 0.85,
      "HOLD": 0.10,
      "SELL": 0.05
    },
    "latestPrice": 43250.50,
    "modelName": "model_BTCUSDT_5m_1234567890",
    "indicators": {
      "sma10": 43100,
      "sma20": 42900,
      "rsi14": 55.2,
      "macd": 125.5
    }
  }
}
```

### Step 4: Backtest Your Model
Test how your model would have performed:

```bash
curl -X POST http://localhost:5000/api/training/backtest/model_BTCUSDT_5m_1234567890 \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "BTCUSDT",
    "interval": "5m",
    "days": 7,
    "initialCapital": 10000
  }'
```

## 🏗️ Project Structure

```
TradingBot/
├── config/
│   └── db.js                 # MongoDB connection
├── controllers/
│   ├── dataController.js     # Data collection endpoints
│   └── trainingController.js # Training endpoints
├── models/
│   ├── candle.js            # Candle data schema
│   ├── signals.js           # Signal schema
│   └── trainingRun.js       # Training run metadata
├── routes/
│   ├── dataRoute.js         # Data collection routes
│   ├── signalRoute.js       # Signal generation routes
│   └── trainingRoute.js     # Training routes
├── services/
│   ├── aiSignalService.js   # AI signal generation
│   ├── dataCollection.js   # Historical data collection
│   ├── featureEngineering.js # Feature calculation
│   ├── mlModel.js           # ML model operations
│   └── trainingService.js   # Training pipeline
├── utils/
│   └── cronJobs.js          # Scheduled tasks
├── models/ml/               # Saved ML models (auto-created)
├── server.js                # Main server file
└── package.json
```

## 🧠 How It Works

1. **Data Collection**: Fetches historical OHLCV data from Binance API and stores in MongoDB
2. **Feature Engineering**: Calculates 30+ technical indicators from raw price data
3. **Model Training**: Trains an LSTM neural network to predict future price movements
4. **Signal Generation**: Uses trained model to generate BUY/SELL/HOLD signals with confidence scores
5. **Performance Tracking**: Automatically evaluates signal outcomes after 1 hour

## 🔧 Configuration

### Model Architecture
- **Type**: LSTM (Long Short-Term Memory) Neural Network
- **Input**: 60 time steps × 30+ features
- **Output**: 3 classes (BUY, HOLD, SELL) with probability distribution
- **Layers**: 128 → 64 → 32 → 3 (configurable)

### Cron Jobs
- **Signal Generation**: Every 15 minutes
- **Data Update**: Every 5 minutes
- **Performance Evaluation**: Every 15 minutes

## 📊 Technical Indicators Used

- Moving Averages: SMA (10, 20, 30, 50), EMA (12, 26)
- Momentum: RSI (7, 14), Stochastic, Williams %R
- Trend: MACD, ADX, CCI
- Volatility: Bollinger Bands, ATR
- Volume: OBV, Volume Ratios
- Price Patterns: Price changes, High-Low ratios

## 🚨 Important Notes

- **This is for educational purposes only**. Always do your own research before trading.
- Start with paper trading or small amounts
- ML models need sufficient data (at least 200+ candles)
- Model performance depends on market conditions
- Regularly retrain models as market dynamics change

## 🔮 Future Enhancements

- [ ] Multi-exchange support
- [ ] Real-time WebSocket data streaming
- [ ] Multiple trading pairs
- [ ] Advanced risk management
- [ ] Portfolio optimization
- [ ] Reinforcement learning
- [ ] Web dashboard
- [ ] Email/Telegram notifications

## 📝 License

ISC

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

