export function detectPatterns(candles) {
  if (candles.length < 3) return { bias: 0, patterns: [] };
  const c1 = candles[candles.length - 3];
  const c2 = candles[candles.length - 2];
  const c3 = candles[candles.length - 1];

  const body2 = Math.abs(c2.close - c2.open);
  const body3 = Math.abs(c3.close - c3.open);
  const range3 = Math.max(c3.high - c3.low, 1e-9);
  const patterns = [];
  let bias = 0;

  if (body3 / range3 < 0.12) {
    patterns.push('Doji');
  }
  if (c2.close < c2.open && c3.close > c3.open && c3.close >= c2.open && c3.open <= c2.close) {
    patterns.push('Engulfing Alcista');
    bias += 0.45;
  }
  if (c2.close > c2.open && c3.close < c3.open && c3.close <= c2.open && c3.open >= c2.close) {
    patterns.push('Engulfing Bajista');
    bias -= 0.45;
  }
  const lowerShadow3 = Math.min(c3.open, c3.close) - c3.low;
  if (lowerShadow3 > body3 * 2 && c3.close >= c3.open) {
    patterns.push('Hammer / Pin Bar');
    bias += 0.3;
  }
  const upperShadow3 = c3.high - Math.max(c3.open, c3.close);
  if (upperShadow3 > body3 * 2 && c3.close <= c3.open) {
    patterns.push('Shooting Star');
    bias -= 0.3;
  }
  if (c1.close < c1.open && body2 < body1 * 0.4 && c3.close > c3.open) {
    patterns.push('Morning Star (contexto)');
    bias += 0.35;
  }
  if (c1.close > c1.open && body2 < body1 * 0.4 && c3.close < c3.open) {
    patterns.push('Evening Star (contexto)');
    bias -= 0.35;
  }

  return {
    bias: Math.max(-1, Math.min(1, bias)),
    patterns: patterns.length ? patterns : ['Sin patrón dominante']
  };
}
