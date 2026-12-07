"""Feature engineering for stock price prediction."""

import pandas as pd
import numpy as np
from typing import Optional
try:
    import talib
    HAS_TALIB = True
except ImportError:
    HAS_TALIB = False
    print("[features] TA-Lib not available, using pandas fallback")


def compute_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Compute technical indicators and features from OHLCV data.
    
    Args:
        df: DataFrame with columns ['time', 'open', 'high', 'low', 'close', 'volume']
            sorted by time ascending
    
    Returns:
        DataFrame with original columns + feature columns
    """
    df = df.copy().sort_values('time').reset_index(drop=True)
    
    # Ensure we have enough data
    if len(df) < 50:
        print(f"[features] Warning: Only {len(df)} rows, need at least 50 for reliable features")
    
    # === Price Returns ===
    df['ret_1d'] = df['close'].pct_change(1)
    df['ret_5d'] = df['close'].pct_change(5)
    df['ret_21d'] = df['close'].pct_change(21)
    df['ret_63d'] = df['close'].pct_change(63)
    
    # Log returns (better for ML)
    df['log_ret_1d'] = np.log(df['close'] / df['close'].shift(1))
    df['log_ret_5d'] = np.log(df['close'] / df['close'].shift(5))
    
    # === Moving Averages ===
    for window in [5, 10, 20, 50, 100, 200]:
        df[f'sma_{window}'] = df['close'].rolling(window).mean()
        df[f'ema_{window}'] = df['close'].ewm(span=window, adjust=False).mean()
    
    # Price relative to MAs
    df['close_over_sma_20'] = df['close'] / df['sma_20']
    df['close_over_sma_50'] = df['close'] / df['sma_50']
    df['close_over_sma_200'] = df['close'] / df['sma_200']
    df['sma_20_over_sma_50'] = df['sma_20'] / df['sma_50']
    df['sma_50_over_sma_200'] = df['sma_50'] / df['sma_200']
    
    # === Volatility ===
    df['vol_5d'] = df['ret_1d'].rolling(5).std() * np.sqrt(252)  # Annualized
    df['vol_21d'] = df['ret_1d'].rolling(21).std() * np.sqrt(252)
    df['vol_63d'] = df['ret_1d'].rolling(63).std() * np.sqrt(252)
    
    # Parkinson volatility (high-low)
    df['parkinson_vol'] = np.sqrt(
        (1 / (4 * np.log(2))) * (np.log(df['high'] / df['low']) ** 2).rolling(21).mean()
    ) * np.sqrt(252)
    
    # === Technical Indicators ===
    if HAS_TALIB:
        # RSI
        df['rsi_14'] = talib.RSI(df['close'].values, timeperiod=14)
        
        # MACD
        macd, macd_signal, macd_hist = talib.MACD(
            df['close'].values, fastperiod=12, slowperiod=26, signalperiod=9
        )
        df['macd'] = macd
        df['macd_signal'] = macd_signal
        df['macd_hist'] = macd_hist
        
        # Bollinger Bands
        bb_upper, bb_middle, bb_lower = talib.BBANDS(
            df['close'].values, timeperiod=20, nbdevup=2, nbdevdn=2
        )
        df['bb_upper'] = bb_upper
        df['bb_middle'] = bb_middle
        df['bb_lower'] = bb_lower
        df['bb_width'] = (bb_upper - bb_lower) / bb_middle
        df['bb_position'] = (df['close'] - bb_lower) / (bb_upper - bb_lower)
        
        # ATR (Average True Range)
        df['atr_14'] = talib.ATR(df['high'].values, df['low'].values, df['close'].values, timeperiod=14)
        
        # Stochastic
        slowk, slowd = talib.STOCH(
            df['high'].values, df['low'].values, df['close'].values,
            fastk_period=14, slowk_period=3, slowd_period=3
        )
        df['stoch_k'] = slowk
        df['stoch_d'] = slowd
        
        # Williams %R
        df['williams_r'] = talib.WILLR(
            df['high'].values, df['low'].values, df['close'].values, timeperiod=14
        )
        
        # CCI (Commodity Channel Index)
        df['cci_20'] = talib.CCI(
            df['high'].values, df['low'].values, df['close'].values, timeperiod=20
        )
        
        # ADX (Average Directional Index)
        df['adx_14'] = talib.ADX(
            df['high'].values, df['low'].values, df['close'].values, timeperiod=14
        )
        
        # OBV (On Balance Volume)
        df['obv'] = talib.OBV(df['close'].values, df['volume'].values)
        
    else:
        # Pandas fallback for key indicators
        df['rsi_14'] = _compute_rsi(df['close'], 14)
        
        # MACD fallback
        ema_12 = df['close'].ewm(span=12, adjust=False).mean()
        ema_26 = df['close'].ewm(span=26, adjust=False).mean()
        df['macd'] = ema_12 - ema_26
        df['macd_signal'] = df['macd'].ewm(span=9, adjust=False).mean()
        df['macd_hist'] = df['macd'] - df['macd_signal']
        
        # Bollinger Bands fallback
        sma_20 = df['close'].rolling(20).mean()
        std_20 = df['close'].rolling(20).std()
        df['bb_upper'] = sma_20 + 2 * std_20
        df['bb_lower'] = sma_20 - 2 * std_20
        df['bb_middle'] = sma_20
        df['bb_width'] = (df['bb_upper'] - df['bb_lower']) / sma_20
        df['bb_position'] = (df['close'] - df['bb_lower']) / (df['bb_upper'] - df['bb_lower'])
        
        # ATR fallback
        high_low = df['high'] - df['low']
        high_close = np.abs(df['high'] - df['close'].shift())
        low_close = np.abs(df['low'] - df['close'].shift())
        tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
        df['atr_14'] = tr.rolling(14).mean()
    
    # === Volume Features ===
    df['volume_sma_20'] = df['volume'].rolling(20).mean()
    df['volume_ratio'] = df['volume'] / df['volume_sma_20']
    df['volume_change'] = df['volume'].pct_change(1)
    df['volume_change_5d'] = df['volume'].pct_change(5)
    
    # Price-Volume trend
    df['pv_trend'] = df['ret_1d'] * df['volume_ratio']
    
    # === Momentum ===
    df['mom_5d'] = df['close'] / df['close'].shift(5) - 1
    df['mom_21d'] = df['close'] / df['close'].shift(21) - 1
    
    # Rate of Change
    df['roc_10'] = talib.ROC(df['close'].values, timeperiod=10) if HAS_TALIB else df['close'].pct_change(10) * 100
    
    # === Lagged Features (critical for time series) ===
    for lag in [1, 2, 3, 5, 10]:
        df[f'close_lag_{lag}'] = df['close'].shift(lag)
        df[f'ret_1d_lag_{lag}'] = df['ret_1d'].shift(lag)
        df[f'volume_lag_{lag}'] = df['volume'].shift(lag)
    
    # === Target: 5-day forward return ===
    df['target_5d'] = df['close'].shift(-5) / df['close'] - 1
    df['target_direction'] = (df['target_5d'] > 0).astype(int)  # 1 = up, 0 = down
    
    # === Clean up ===
    # Replace inf with NaN
    df = df.replace([np.inf, -np.inf], np.nan)
    
    return df


def _compute_rsi(close: pd.Series, period: int = 14) -> pd.Series:
    """Compute RSI using pandas (fallback when TA-Lib not available)."""
    delta = close.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return rsi


def prepare_training_data(df: pd.DataFrame, feature_cols: list = None) -> tuple:
    """
    Prepare features and target for training.
    
    Returns:
        X: Feature matrix (n_samples, n_features)
        y: Target vector (n_samples,)
        feature_cols: List of feature column names used
    """
    if feature_cols is None:
        # Exclude non-feature columns
        exclude_cols = [
            'time', 'open', 'high', 'low', 'close', 'volume',
            'target_5d', 'target_direction',
            'obv'  # OBV can have very large values
        ]
        feature_cols = [c for c in df.columns if c not in exclude_cols]
    
    # Drop rows with NaN (from rolling windows)
    clean_df = df[feature_cols + ['target_direction']].dropna()
    
    if len(clean_df) == 0:
        raise ValueError("No valid training data after dropping NaN")
    
    X = clean_df[feature_cols].values
    y = clean_df['target_direction'].values
    
    print(f"[features] Training data shape: X={X.shape}, y={y.shape}")
    print(f"[features] Features: {feature_cols}")
    print(f"[features] Target distribution: {np.bincount(y)}")
    
    return X, y, feature_cols


def get_latest_features(df: pd.DataFrame, feature_cols: list) -> np.ndarray:
    """Extract latest feature row for prediction."""
    latest = df[feature_cols].iloc[[-1]].values
    if np.any(np.isnan(latest)):
        raise ValueError("Latest features contain NaN")
    return latest