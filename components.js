export function renderStats(summary) {
  document.getElementById('statWins').textContent = summary.wins;
  document.getElementById('statLosses').textContent = summary.losses;
  document.getElementById('statDojis').textContent = summary.dojis;
  document.getElementById('statWinrate').textContent = `${summary.winrate}%`;
  document.getElementById('statWaits').textContent = summary.waits;
  document.getElementById('statStreak').textContent = summary.streak;
}

export function renderPrediction(pred, lockLabel = 'Libre') {
  const el = document.getElementById('signalOutput');
  el.textContent = pred.decision;
  el.className = 'signal-pill ' + (
    pred.decision === 'COMPRAR' ? 'signal-buy' :
    pred.decision === 'VENDER' ? 'signal-sell' : 'signal-wait'
  );
  document.getElementById('scoreOutput').textContent = `${pred.score}/100`;
  document.getElementById('regimeOutput').textContent = pred.regime;
  document.getElementById('lockStateOutput').textContent = lockLabel;
  document.getElementById('signalSummary').textContent = pred.summary;
}

export function renderExplainability(pred) {
  const container = document.getElementById('explainContent');
  if (!pred) {
    container.innerHTML = '<div class="explain-box">Sin análisis registrado aún.</div>';
    return;
  }
  const ind = pred.indicators;
  container.innerHTML = `
    <div class="explain-box"><strong>Tendencia & Régimen:</strong><br>${pred.regime} · RSI(14): ${ind.rsi14.toFixed(1)} · Momentum: ${ind.momentum.toFixed(2)}%</div>
    <div class="explain-box"><strong>Price Action:</strong><br>${pred.priceAction.structure} — ${pred.priceAction.notes.join(', ')}</div>
    <div class="explain-box"><strong>Patrones:</strong><br>${pred.patterns.patterns.join(', ')}</div>
    <div class="explain-box"><strong>Contradicciones / Riesgo:</strong><br>${pred.contradictions.length ? pred.contradictions.join(' | ') : 'Sin contradicciones mayores'}</div>
  `;
}

export function renderHistory(records, windowSize, currentKey) {
  const list = document.getElementById('historyList');
  const filtered = records.filter((r) => r.contextKey === currentKey).slice(0, windowSize);
  if (!filtered.length) {
    list.innerHTML = '<div class="muted">Sin registros para este par y temporalidad.</div>';
    return;
  }
  list.innerHTML = filtered.map((r) => `
    <div class="history-row">
      <span><strong>${r.decision}</strong> · ${r.asset} (${r.tf})</span>
      <span>Puntaje ${r.score}/100 · <strong>${r.outcome}</strong></span>
    </div>
  `).join('');
}

export function renderScanner(items, activeSymbol, onSelect) {
  const list = document.getElementById('scannerList');
  list.innerHTML = '';
  items.forEach((item) => {
    const div = document.createElement('div');
    div.className = `scanner-item ${item.symbol === activeSymbol ? 'active' : ''}`;
    div.innerHTML = `
      <div><strong>${item.symbol}</strong> · ${item.session.status}</div>
      <div class="muted">${item.decision} · Puntaje ${item.score}/100 · Est. ref. ${item.refPct}%</div>
      <div class="muted">${item.session.otcLabel} · ${item.session.source}</div>
    `;
    div.addEventListener('click', () => onSelect(item.symbol));
    list.appendChild(div);
  });
}
