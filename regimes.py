import numpy as np
import pandas as pd

def _compute_rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0).ewm(alpha=1 / period, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1 / period, adjust=False).mean()
    rs = gain / loss.replace(0, np.nan)
    return 100 - (100 / (1 + rs))

def _compute_atr(df: pd.DataFrame, period: int = 14) -> pd.Series:
    high_low = df["high"] - df["low"]
    high_close = (df["high"] - df["close"].shift()).abs()
    low_close = (df["low"] - df["close"].shift()).abs()
    tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
    return tr.ewm(alpha=1 / period, adjust=False).mean()

def _compute_adx(df: pd.DataFrame, period: int = 14) -> pd.Series:
    up_move = df["high"].diff()
    down_move = -df["low"].diff()
    plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
    minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)
    atr = _compute_atr(df, period).replace(0, np.nan)
    plus_di = 100 * pd.Series(plus_dm, index=df.index).ewm(alpha=1 / period, adjust=False).mean() / atr
    minus_di = 100 * pd.Series(minus_dm, index=df.index).ewm(alpha=1 / period, adjust=False).mean() / atr
    dx = 100 * (plus_di - minus_di).abs() / (plus_di + minus_di).replace(0, np.nan)
    return dx.ewm(alpha=1 / period, adjust=False).mean()

def get_latest_state(df: pd.DataFrame) -> str:
    """Calcula el estado discreto usando SIEMPRE la última vela cerrada (iloc[-2])."""
    df = df.copy()
    df["rsi"] = _compute_rsi(df["close"], 14)
    df["atr"] = _compute_atr(df, 14)
    df["natr"] = df["atr"] / df["close"]
    df["adx"] = _compute_adx(df, 14)

    row = df.iloc[-2]  # Vela cerrada para evitar repintado

    # 1. Tendencia (ADX)
    if row["adx"] < 20:
        adx_bin = 0
    elif row["adx"] <= 30:
        adx_bin = 1
    else:
        adx_bin = 2

    # 2. Volatilidad relativa (terciles de NATR)
    q1, q2 = df["natr"].iloc[-60:-1].quantile([0.33, 0.66])
    if row["natr"] < q1:
        atr_bin = 0
    elif row["natr"] <= q2:
        atr_bin = 1
    else:
        atr_bin = 2

    # 3. Posición (RSI)
    if row["rsi"] < 30:
        pos_bin = 0
    elif row["rsi"] > 70:
        pos_bin = 2
    else:
        pos_bin = 1

    # 4. Sesión horaria (UTC aproximada)
    hour = row["datetime"].hour
    if 0 <= hour < 7:
        ses_bin = 0  # Asia
    elif 7 <= hour < 12:
        ses_bin = 1  # Londres
    elif 12 <= hour < 17:
        ses_bin = 2  # Solape Londres/NY
    else:
        ses_bin = 3  # NY / cierre

    return f"{adx_bin}_{atr_bin}_{pos_bin}_{ses_bin}"
