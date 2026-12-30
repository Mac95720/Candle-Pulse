const STORAGE_KEY = 'candlepulse_stats_v1';

export function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { records: [] };
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.records) ? parsed : { records: [] };
  } catch {
    return { records: [] };
  }
}

export function saveStats(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetStats() {
  const empty = { records: [] };
  saveStats(empty);
  return empty;
}

export function appendPredictionRecord(state, record) {
  if (state.records.some((r) => r.id === record.id)) {
    return state;
  }
  const next = { records: [record, ...state.records].slice(0, 1000) };
  saveStats(next);
  return next;
}

export function settlePredictionRecord(state, id, exitClose, entryClose) {
  const records = state.records.map((r) => {
    if (r.id !== id || r.outcome !== 'PENDING') return r;
    let outcome = 'LOSS';
    if (r.decision === 'ESPERAR') {
      outcome = 'WAIT';
    } else if (exitClose === entryClose) {
      outcome = 'DOJI';
    } else if (
      (r.decision === 'COMPRAR' && exitClose > entryClose) ||
      (r.decision === 'VENDER' && exitClose < entryClose)
    ) {
      outcome = 'WIN';
    }
    return { ...r, outcome, exitClose, settledAt: new Date().toISOString() };
  });
  const next = { records };
  saveStats(next);
  return next;
}

export function computeStatsSummary(records, windowSize = 100) {
  const slice = records.slice(0, windowSize);
  let wins = 0;
  let losses = 0;
  let dojis = 0;
  let waits = 0;
  let streak = 0;

  for (const r of slice) {
    if (r.outcome === 'WIN') wins++;
    else if (r.outcome === 'LOSS') losses++;
    else if (r.outcome === 'DOJI') dojis++;
    else if (r.outcome === 'WAIT') waits++;
  }

  for (const r of slice) {
    if (r.outcome === 'WIN') streak++;
    else if (r.outcome === 'LOSS') break;
  }

  const denom = wins + losses;
  const winrate = denom > 0 ? ((wins / denom) * 100).toFixed(1) : '0.0';
  return { wins, losses, dojis, waits, winrate, streak };
}
