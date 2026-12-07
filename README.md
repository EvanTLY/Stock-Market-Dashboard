# Stock Market Dashboard

A full-stack real-time stock market dashboard with AI-powered predictions, risk analysis, and live WebSocket data streaming.

## 🚀 Features

### Real-Time Data

- **Live WebSocket streaming** from Polygon.io for real-time trade data
- **REST API** for historical OHLCV data with PostgreSQL + TimescaleDB
- **Automated ETL pipeline** with rate-limited incremental updates

### AI-Powered Analytics

- **XGBoost model** for 5-day price direction prediction (BUY/SELL/HOLD)
- **Confidence scoring** with probability estimates
- **Risk scoring** (0-100) with VaR, Sharpe ratio, Max Drawdown, Beta

### Interactive Dashboard

- **Real-time candlestick charts** with volume (HTML5 Canvas)
- **Watchlist** with autocomplete search (70+ stocks)
- **Drag-to-reorder** watchlist items
- **Price change animations** (green/red flash)
- **Keyboard shortcuts** for power users

### Technical Stack

| Layer          | Technology                               |
| -------------- | ---------------------------------------- |
| **Frontend**   | React 18, TypeScript, Vite, Tailwind CSS |
| **Charts**     | HTML5 Canvas (custom)                    |
| **State**      | Zustand + TanStack Query                 |
| **Backend**    | FastAPI (Python)                         |
| **Database**   | PostgreSQL + TimescaleDB                 |
| **Cache**      | Redis                                    |
| **ML**         | XGBoost, scikit-learn                    |
| **Real-time**  | WebSockets (Polygon.io)                  |
| **Deployment** | Docker Compose                           |

---

## 📁 Project Structure

```
stock-market-dashboard/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── stocks.py
│   │   │   ├── predictions.py
│   │   │   └── risk.py
│   │   ├── ml/
│   │   │   ├── features.py
│   │   │   ├── train.py
│   │   │   └── risk.py
│   │   ├── worker/
│   │   │   ├── etl.py
│   │   │   └── scheduler.py
│   │   └── services/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   ├── ui/
│   │   │   └── watchlist/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── store/
│   │   └── types/
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## 🛠 Quick Start

### Prerequisites

- Docker Desktop
- Node.js 18+
- Python 3.11+
- Polygon.io API key

### 1. Clone & Configure

```bash
git clone <repo-url>
cd stock-market-dashboard

# Copy environment template
cp .env.example .env

# Edit .env with your API keys
# POLYGON_API_KEY=your_key_here
# ALPHA_VANTAGE_API_KEY=your_key_here (optional)
```

### 2. Start with Docker

```bash
# Build and start all services
docker compose up -d --build

# Check status
docker compose ps
```

### 3. Initialize Database & Train Models

```bash
# Run ETL to populate historical data (run once)
docker compose run --rm backend python app/worker/etl.py --mode backfill --years 2

# Train ML models
docker compose run --rm ml-worker python app/ml/run_worker.py train

# Generate initial predictions & risk scores
docker compose run --rm ml-worker python app/ml/run_worker.py predict
```

### 4. Access the Dashboard

- **Frontend**: http://localhost:5173
- **API Docs**: http://localhost:8000/docs
- **API Health**: http://localhost:8000/health

---

## 🔧 Development

### Frontend Development

```bash
cd frontend
npm install
npm run dev          # Dev server with hot reload
npm run build        # Production build
npm run lint         # ESLint
```

### Backend Development

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Run Tests

```bash
# Backend
cd backend && pytest

# Frontend
cd frontend && npm test
```

---

## 📡 API Reference

### Stocks

| Method | Endpoint                               | Description                   |
| ------ | -------------------------------------- | ----------------------------- |
| GET    | `/api/stocks`                          | List all tracked stocks       |
| GET    | `/api/stocks/{symbol}`                 | Stock metadata + latest price |
| GET    | `/api/stocks/{symbol}/history?days=30` | OHLCV history                 |
| GET    | `/api/stocks/{symbol}/quote`           | Latest real-time quote        |

### Predictions

| Method | Endpoint                    | Description                |
| ------ | --------------------------- | -------------------------- |
| GET    | `/api/predictions/{symbol}` | Latest prediction          |
| GET    | `/api/predictions`          | All latest predictions     |
| POST   | `/api/predictions/refresh`  | Generate fresh predictions |

### Risk

| Method | Endpoint             | Description          |
| ------ | -------------------- | -------------------- |
| GET    | `/api/risk/{symbol}` | Risk metrics         |
| GET    | `/api/risk`          | All risk scores      |
| POST   | `/api/risk/refresh`  | Recalculate all risk |

### WebSocket

```
ws://localhost:8000/ws/stocks/{symbol}
```

Real-time trade stream from Polygon.io

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action                |
| -------- | --------------------- |
| `Ctrl+K` | Focus search          |
| `Ctrl+1` | 1 Day view            |
| `Ctrl+2` | 1 Week view           |
| `Ctrl+3` | 1 Month view          |
| `Ctrl+4` | 3 Month view          |
| `Ctrl+5` | 1 Year view           |
| `←`      | Back to dashboard     |
| `R`      | Refresh (detail page) |
| `?`      | Show shortcuts        |

---

## 🗄 Database Schema

```sql
-- Stock metadata
CREATE TABLE stocks (
    symbol TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sector TEXT,
    exchange TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- OHLCV data (TimescaleDB hypertable)
CREATE TABLE stock_prices (
    time TIMESTAMPTZ NOT NULL,
    symbol TEXT REFERENCES stocks(symbol),
    open DOUBLE PRECISION,
    high DOUBLE PRECISION,
    low DOUBLE PRECISION,
    close DOUBLE PRECISION,
    volume BIGINT,
    PRIMARY KEY (time, symbol)
);
SELECT create_hypertable('stock_prices', 'time');

-- ML Predictions
CREATE TABLE predictions (
    id SERIAL PRIMARY KEY,
    symbol TEXT REFERENCES stocks(symbol),
    prediction_date TIMESTAMPTZ,
    predicted_return DOUBLE PRECISION,
    signal TEXT,  -- BUY/SELL/HOLD
    confidence DOUBLE PRECISION,
    model_version TEXT
);

-- Risk Scores
CREATE TABLE risk_scores (
    symbol TEXT PRIMARY KEY REFERENCES stocks(symbol),
    volatility DOUBLE PRECISION,
    var_95 DOUBLE PRECISION,
    sharpe_ratio DOUBLE PRECISION,
    max_drawdown DOUBLE PRECISION,
    beta DOUBLE PRECISION,
    risk_score DOUBLE PRECISION  -- 0-100
);
```

---

## 🐳 Docker Commands

```bash
# Start all services
docker compose up -d

# View logs
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f scheduler

# Rebuild specific service
docker compose build --no-cache backend
docker compose up -d backend

# Run one-off commands
docker compose run --rm backend python app/worker/etl.py --mode incremental
docker compose run --rm ml-worker python app/ml/run_worker.py train

# Stop everything
docker compose down

# Nuclear option (removes volumes)
docker compose down -v
```

---

## 📈 ML Pipeline

### Feature Engineering (60+ features)

- **Returns**: 1D, 5D, 21D, 63D
- **Moving Averages**: SMA/EMA 5,10,20,50,100,200
- **Technical**: RSI, MACD, Bollinger Bands, ATR, Stochastic, Williams %R, CCI, ADX
- **Volume**: Ratio, change, price-volume trend
- **Momentum**: 5D, 21D, ROC
- **Lagged features**: 1,2,3,5,10 days

### Model Training

- **Algorithm**: XGBoost (binary classification)
- **Validation**: Walk-forward (5 folds)
- **Target**: 5-day forward return direction
- **Metrics**: Accuracy, Precision, Recall, F1

### Risk Metrics

- **Volatility**: Annualized std dev of returns
- **VaR 95%**: Historical Value at Risk
- **Sharpe Ratio**: Risk-adjusted return
- **Max Drawdown**: Peak-to-trough decline
- **Beta**: Correlation with SPY
- **Composite Score**: Weighted 0-100

---

## 🚀 Deployment

### Render / Railway / Fly.io

```bash
# Build production images
docker compose -f docker-compose.yml -f docker-compose.prod.yml build

# Push to registry
docker push your-registry/stock-dashboard-backend
docker push your-registry/stock-dashboard-frontend
```

### Environment-specific configs

- `docker-compose.yml` - Development
- `docker-compose.prod.yml` - Production (nginx, gunicorn, etc.)

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

---

## 📝 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- [Polygon.io](https://polygon.io) - Real-time market data
- [Alpha Vantage](https://www.alphavantage.co) - Historical data fallback
- [TimescaleDB](https://www.timescale.com) - Time-series database
- [XGBoost](https://xgboost.ai) - Gradient boosting
- [Lightweight Charts](https://github.com/tradingview/lightweight-charts) - Chart inspiration

---

**Built with ❤️ for financial analytics enthusiasts**
