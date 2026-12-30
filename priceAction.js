export function analyzePriceAction(candles) {
  if (candles.length < 10) {
    return { bias: 0, structure: 'Insuficiente', notes: ['Historial corto'] };
  }
  const recent = candles.slice(-12);
  const highs = recent.map((c) => c.high);
  const lows = recent.map((c) => c.low);
  const last = recent[recent.length - 1];
  const prev = recent[recent.length - 2];

  const maxHigh = Math.max(...highs.slice(0, -1));
  const minLow = Math.min(...lows.slice(0, -1));

  let bias = 0;
  const notes = [];

  if (last.close > maxHigh) {
    bias += 0.45;
    notes.push('Ruptura alcista de máximo reciente');
  } else if (last.close < minLow) {
    bias -= 0.45;
    notes.push('Ruptura bajista de mínimo reciente');
  } else {
    notes.push('Rango / consolidación interna');
  }

  const lowerWick = Math.min(last.open, last.close) - last.low;
  const upperWick = last.high - Math.max(last.open, last.close);
  const body = Math.abs(last.close - last.open) || 1e-9;

  if (lowerWick > body * 1.8) {
    bias += 0.25;
    notes.push('Rechazo inferior / barrido de liquidez');
  }
  if (upperWick > body * 1.8) {
    bias -= 0.25;
    notes.push('Rechazo superior / oferta');
  }

  if (last.close > prev.close && prev.close > recent[recent.length - 3].close) {
    bias += 0.15;
    notes.push('Secuencia impulsiva alcista');
  } else if (last.close < prev.close && prev.close < recent[recent.length - 3].close) {
    bias -= 0.15;
    notes.push('Secuencia impulsiva bajista');
  }

  return {
    bias: Math.max(-1, Math.min(1, bias)),
    structure: bias > 0.2 ? 'BOS Alcista' : bias < -0.2 ? 'BOS Bajista' : 'Rango',
    notes
  };
}
