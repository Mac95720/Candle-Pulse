export function sma(values, period) {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

export function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
  }
  return prev;
}

export function rsi(values, period = 14) {
  if (values.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  if (losses === 0) return 100;
  const rs = (gains / period) / (losses / period);
  return 100 - 100 / (1 + rs);
}

export function macd(values) {
  const e12 = ema(values, 12);
  const e26 = ema(values, 26);
  if (e12 === null || e26 === null) return { line: 0, signal: 0, hist: 0 };
  const line = e12 - e26;
  const signal = line * 0.85;
  return { line, signal, hist: line - signal };
}

export function bollinger(values, period = 20, mult = 2) {
  const mid = sma(values, period);
  if (mid === null) return null;
  const slice = values.slice(-period);
  const variance = slice.reduce((acc, v) => acc + (v - mid) ** 2, 0) / period;
  const std = Math.sqrt(variance);
  return { upper: mid + mult * std, mid, lower: mid - mult * std, std };
}

export function atr(candles, period = 14) {
  if (candles.length <= period) return 0;
  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
  }
  return trs.slice(-period).reduce((a, b) => a + b, 0) / period;
}

export function stochastic(candles, period = 14) {
  if (candles.length < period) return 50;
  const slice = candles.slice(-period);
  const high = Math.max(...slice.map((c) => c.high));
  const low = Math.min(...slice.map((c) => c.low));
  if (high === low) return 50;
  const last = slice[slice.length - 1].close;
  return ((last - low) / (high - low)) * 100;
}

export function computeIndicators(candles) {
  const closes = candles.map((c) => c.close);
  const emas = {};
  for (const p of [5, 9, 20, 21, 50, 100, 200]) {
    emas[p] = ema(closes, p);
  }
  const rsi7 = rsi(closes, 7);
  const rsi14 = rsi(closes, 14);
  const rsi21 = rsi(closes, 21);
  const macdVal = macd(closes);
  const bb = bollinger(closes, 20, 2);
  const atr14 = atr(candles, 14);
  const stoch = stochastic(candles, 14);
  const lastClose = closes[closes.length - 1];
  const prevClose = closes[Math.max(0, closes.length - 11)];
  const momentum = prevClose ? ((lastClose - prevClose) / prevClose) * 100 : 0;

  let bias = 0;
  if (emas[20] && emas[50]) bias += emas[20] > emas[50] ? 0.35 : -0.35;
  if (rsi14 > 58) bias += 0.25;
  else if (rsi14 < 42) bias -= 0.25;
  if (macdVal.hist > 0) bias += 0.2;
  else if (macdVal.hist < 0) bias -= 0.2;
  if (stoch > 70) bias -= 0.1;
  else if (stoch < 30) bias += 0.1;

  const regime = atr14 > 0 && bb && bb.std / bb.mid > 0.0025 ? 'Tendencia / Volátil' : 'Consolidación';

  return {
    emas,
    sma20: sma(closes, 20),
    rsi7,
    rsi14,
    rsi21,
    macd: macdVal,
    bb,
    atr14,
    stoch,
    momentum,
    regime,
    bias: Math.max(-1, Math.min(1, bias))
  };
}
