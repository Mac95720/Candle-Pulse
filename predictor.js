import { computeIndicators } from './indicators.js';
import { analyzePriceAction } from './priceAction.js';
import { detectPatterns } from './patterns.js';

export function runPredictionEngine({ candles, mode = 'combined', htfCandles = null, statsBias = 0 }) {
  const ind = computeIndicators(candles);
  const pa = analyzePriceAction(candles);
  const pat = detectPatterns(candles);

  let htfBias = 0;
  if (htfCandles && htfCandles.length >= 30) {
    htfBias = computeIndicators(htfCandles).bias;
  }

  const modeWeights = {
    conservative: { ind: 0.35, pa: 0.30, pat: 0.15, htf: 0.15, stat: 0.05 },
    combined: { ind: 0.30, pa: 0.28, pat: 0.20, htf: 0.14, stat: 0.08 },
    early: { ind: 0.24, pa: 0.32, pat: 0.26, htf: 0.10, stat: 0.08 }
  }[mode] || { ind: 0.30, pa: 0.28, pat: 0.20, htf: 0.14, stat: 0.08 };

  const composite =
    ind.bias * modeWeights.ind +
    pa.bias * modeWeights.pa +
    pat.bias * modeWeights.pat +
    htfBias * modeWeights.htf +
    statsBias * modeWeights.stat;

  const absScore = Math.min(100, Math.round(Math.abs(composite) * 100));
  let decision = 'ESPERAR';
  if (composite >= 0.22) decision = 'COMPRAR';
  else if (composite <= -0.22) decision = 'VENDER';

  const contradictions = [];
  if (ind.bias > 0.2 && pa.bias < -0.2) contradictions.push('Indicadores alcistas vs Price Action bajista');
  if (ind.bias < -0.2 && pa.bias > 0.2) contradictions.push('Indicadores bajistas vs Price Action alcista');

  return {
    decision,
    score: absScore,
    composite,
    regime: ind.regime,
    indicators: ind,
    priceAction: pa,
    patterns: pat,
    htfBias,
    contradictions,
    summary:
      decision === 'ESPERAR'
        ? `Sin ventaja direccional clara (${absScore}/100) en ${ind.regime}.`
        : `${decision} con puntaje técnico ${absScore}/100 (${pa.structure}).`
  };
}
