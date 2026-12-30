import { DEFAULT_ASSETS, TwelveDataClient, evaluateMarketSession } from './api/twelvedata.js';
import { runPredictionEngine } from './engine/predictor.js';
import { appendPredictionRecord, computeStatsSummary, loadStats, resetStats, settlePredictionRecord } from './engine/stats.js';
import { drawCandles } from './ui/chart.js';
import { renderExplainability, renderHistory, renderPrediction, renderScanner, renderStats } from './ui/components.js';

const APP_VERSION = 'v1.0.0';
const API_KEY_STORAGE = 'candlepulse_td_key_v1';

const state = {
  apiKey: localStorage.getItem(API_KEY_STORAGE) || '',
  client: new TwelveDataClient(localStorage.getItem(API_KEY_STORAGE) || ''),
  asset: DEFAULT_ASSETS[0].symbol,
  tf: '1min',
  mode: 'combined',
  latencyMs: 0,
  auto: false,
  pendingWait: false,
  lockedPrediction: null,
  candlesByKey: {},
  stats: loadStats(),
  scannerResults: [],
  pendingSuggestion: null,
  deferredInstallPrompt: null,
  scannerCountdown: 60
};

function getContextKey(asset = state.asset, tf = state.tf) {
  return `${asset}__${tf}`;
}

function tfToSeconds(tf) {
  const map = {
    '1min': 60, '2min': 120, '5min': 300, '15min': 900,
    '30min': 1800, '1h': 3600, '4h': 14400, '1day': 86400, '1week': 604800
  };
  return map[tf] || 60;
}

function resetContextForAssetSwitch() {
  state.pendingWait = false;
  state.lockedPrediction = null;
  state.pendingSuggestion = null;
  document.getElementById('suggestionBanner').classList.add('hidden');
  document.getElementById('syncBanner').classList.add('hidden');
  document.getElementById('lockStateOutput').textContent = 'Libre';
  document.getElementById('signalOutput').textContent = 'ESPERAR';
  document.getElementById('signalOutput').className = 'signal-pill signal-wait';
  document.getElementById('signalSummary').textContent = 'Contexto reiniciado para el nuevo activo.';
}

function showError(msg) {
  const box = document.getElementById('apiErrorBox');
  box.textContent = msg;
  box.classList.remove('hidden');
}

function clearError() {
  document.getElementById('apiErrorBox').classList.add('hidden');
}

function updateCountdown() {
  const period = tfToSeconds(state.tf);
  const nowSec = Math.floor(Date.now() / 1000);
  const elapsed = nowSec % period;
  const remaining = period - elapsed;
  const pct = Math.round((elapsed / period) * 100);

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  document.getElementById('countdownClock').textContent = `${mm}:${ss}`;
  document.getElementById('countdownPct').textContent = `${pct}% transcurrido`;
  document.getElementById('countdownBar').style.width = `${pct}%`;

  const assetObj = DEFAULT_ASSETS.find((a) => a.symbol === state.asset) || { symbol: state.asset, type: 'forex' };
  const session = evaluateMarketSession(assetObj);
  const badge = document.getElementById('marketStatusBadge');
  badge.textContent = `${session.status} · ${session.otcLabel}`;
  badge.className = `badge ${session.status === 'Abierto' ? 'badge-open' : 'badge-closed'}`;

  if (state.pendingWait && remaining <= 1) {
    state.pendingWait = false;
    document.getElementById('syncBanner').classList.add('hidden');
    setTimeout(() => executeAnalysisCycle(), state.latencyMs);
  }
}

async function executeAnalysisCycle() {
  clearError();
  const key = getContextKey();
  try {
    const series = await state.client.fetchTimeSeries(state.asset, state.tf, 120);
    state.candlesByKey[key] = series.candles;
    document.getElementById('apiLastUpdate').textContent = `Última act.: ${new Date().toLocaleTimeString()}`;

    const lastCandle = series.candles[series.candles.length - 1];
    const openPendings = state.stats.records.filter((r) => r.contextKey === key && r.outcome === 'PENDING');
    for (const pend of openPendings) {
      state.stats = settlePredictionRecord(state.stats, pend.id, lastCandle.close, pend.entryClose);
    }

    const pred = runPredictionEngine({ candles: series.candles, mode: state.mode });
    const recordId = `${key}_${lastCandle.datetime}`;
    const record = {
      id: recordId,
      contextKey: key,
      asset: state.asset,
      tf: state.tf,
      decision: pred.decision,
      score: pred.score,
      entryClose: lastCandle.close,
      outcome: 'PENDING',
      createdAt: new Date().toISOString()
    };
    state.stats = appendPredictionRecord(state.stats, record);
    state.lockedPrediction = pred;

    renderPrediction(pred, 'Congelada');
    renderExplainability(pred);
    drawCandles(
      document.getElementById('candleCanvas'),
      series.candles,
      `${state.asset} · ${state.tf}`,
      `Cierre: ${lastCandle.close}`
    );
    refreshStatsUI();
  } catch (err) {
    showError(err.message || 'Error al consultar Twelve Data.');
  }
}

function requestAnalysis(isAuto = false) {
  if (!state.apiKey) {
    showError('INVALID_KEY: Conecta primero tu API Key de Twelve Data al final de la pantalla.');
    return;
  }
  state.pendingWait = true;
  const banner = document.getElementById('syncBanner');
  banner.textContent = isAuto
    ? 'AUTO activo: esperando el cierre real de la vela para sincronizar...'
    : 'Esperando el cierre real de la vela actual para congelar la predicción...';
  banner.classList.remove('hidden');
  document.getElementById('lockStateOutput').textContent = 'Esperando cierre';
}

async function scanOpportunities() {
  if (!state.apiKey) return;
  const sample = DEFAULT_ASSETS.slice(0, 6);
  const results = [];
  for (const asset of sample) {
    const session = evaluateMarketSession(asset);
    try {
      const series = await state.client.fetchTimeSeries(asset.symbol, '1min', 60);
      const pred = runPredictionEngine({ candles: series.candles, mode: state.mode });
      const refPct = Math.min(85, Math.max(45, Math.round(50 + pred.score * 0.35)));
      results.push({ symbol: asset.symbol, decision: pred.decision, score: pred.score, refPct, session });
    } catch {
      results.push({ symbol: asset.symbol, decision: 'ESPERAR', score: 0, refPct: 0, session });
    }
  }
  results.sort((a, b) => b.score - a.score);
  state.scannerResults = results;

  renderScanner(results, state.asset, (symbol) => {
    state.asset = symbol;
    document.getElementById('assetSelect').value = symbol;
    resetContextForAssetSwitch();
    refreshStatsUI();
  });

  const best = results[0];
  if (best && best.symbol !== state.asset && best.score >= 35) {
    state.pendingSuggestion = best;
    document.getElementById('suggestionText').textContent =
      `Sugerencia: cambiar a ${best.symbol} (${best.decision}, puntaje ${best.score}/100, est. ref. ${best.refPct}% — no es probabilidad matemática).`;
    document.getElementById('suggestionBanner').classList.remove('hidden');
  }
}

function refreshStatsUI() {
  const winSize = Number(document.getElementById('windowSelect').value) || 100;
  const summary = computeStatsSummary(state.stats.records, winSize);
  renderStats(summary);
  renderHistory(state.stats.records, winSize, getContextKey());
}

function initSelectors() {
  const assetSelect = document.getElementById('assetSelect');
  assetSelect.innerHTML = DEFAULT_ASSETS.map((a) => `<option value="${a.symbol}">${a.symbol} · ${a.market}</option>`).join('');
  assetSelect.value = state.asset;

  if (state.apiKey) {
    document.getElementById('apiKeyInput').value = state.apiKey;
  }
}

function bindEvents() {
  document.getElementById('assetSelect').addEventListener('change', (e) => {
    state.asset = e.target.value;
    resetContextForAssetSwitch();
    refreshStatsUI();
  });
  document.getElementById('tfSelect').addEventListener('change', (e) => {
    state.tf = e.target.value;
    resetContextForAssetSwitch();
    refreshStatsUI();
  });
  document.getElementById('modeSelect').addEventListener('change', (e) => { state.mode = e.target.value; });
  document.getElementById('latencySelect').addEventListener('change', (e) => { state.latencyMs = Number(e.target.value); });
  document.getElementById('windowSelect').addEventListener('change', refreshStatsUI);

  document.getElementById('btnAnalyze').addEventListener('click', () => {
    if (!state.auto) requestAnalysis(false);
  });

  document.getElementById('btnAuto').addEventListener('click', (e) => {
    state.auto = !state.auto;
    const btn = e.currentTarget;
    btn.textContent = state.auto ? 'AUTO: ON' : 'AUTO: OFF';
    btn.setAttribute('aria-pressed', String(state.auto));
    document.getElementById('btnAnalyze').disabled = state.auto;
    if (state.auto) requestAnalysis(true);
    else {
      state.pendingWait = false;
      document.getElementById('syncBanner').classList.add('hidden');
    }
  });

  document.getElementById('btnAcceptSuggestion').addEventListener('click', () => {
    if (!state.pendingSuggestion) return;
    state.asset = state.pendingSuggestion.symbol;
    document.getElementById('assetSelect').value = state.asset;
    resetContextForAssetSwitch();
    refreshStatsUI();
  });

  document.getElementById('btnDismissSuggestion').addEventListener('click', () => {
    state.pendingSuggestion = null;
    document.getElementById('suggestionBanner').classList.add('hidden');
  });

  document.getElementById('btnScanNow').addEventListener('click', () => {
    state.scannerCountdown = 60;
    scanOpportunities();
  });

  document.getElementById('btnConnectApi').addEventListener('click', () => {
    const val = document.getElementById('apiKeyInput').value.trim();
    state.apiKey = val;
    state.client.setApiKey(val);
    localStorage.setItem(API_KEY_STORAGE, val);
    clearError();
    scanOpportunities();
  });

  document.getElementById('btnClearApiKey').addEventListener('click', () => {
    state.apiKey = '';
    state.client.setApiKey('');
    localStorage.removeItem(API_KEY_STORAGE);
    document.getElementById('apiKeyInput').value = '';
  });

  document.getElementById('btnResetStats').addEventListener('click', () => {
    if (!confirm('¿Resetear todas las estadísticas e historial?')) return;
    state.stats = resetStats();
    refreshStatsUI();
  });

  document.getElementById('btnToggleExplain').addEventListener('click', () => {
    document.getElementById('explainPanel').classList.toggle('hidden');
  });
  document.getElementById('btnCloseExplain').addEventListener('click', () => {
    document.getElementById('explainPanel').classList.add('hidden');
  });
  document.getElementById('btnToggleApi').addEventListener('click', () => {
    document.getElementById('apiSection').scrollIntoView({ behavior: 'smooth' });
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
  });

  document.getElementById('btnInstallPwa').addEventListener('click', async () => {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
    } else {
      document.getElementById('pwaMessage').textContent =
        'En Chrome/Android: abre el menú (⋮) → "Instalar aplicación" o "Agregar a pantalla principal".';
    }
  });

  document.getElementById('btnCheckVersion').addEventListener('click', async () => {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
      document.getElementById('pwaMessage').textContent = `Versión actual ${APP_VERSION}. Actualización verificada.`;
    }
  });

  document.getElementById('btnClearCache').addEventListener('click', async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    document.getElementById('pwaMessage').textContent =
      'Caché de archivos limpiada. Tus estadísticas e historial en localStorage se conservaron.';
  });
}

async function initServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    document.getElementById('swStatusText').textContent = 'SW: no soportado';
    return;
  }
  try {
    await navigator.serviceWorker.register('./sw.js');
    document.getElementById('swStatusText').textContent = 'SW: activo';
  } catch {
    document.getElementById('swStatusText').textContent = 'SW: error';
  }
}

document.getElementById('appVersionBadge').textContent = APP_VERSION;
initSelectors();
bindEvents();
initServiceWorker();
refreshStatsUI();
updateCountdown();
setInterval(updateCountdown, 1000);
setInterval(() => {
  state.scannerCountdown -= 1;
  if (state.scannerCountdown <= 0) {
    state.scannerCountdown = 60;
    scanOpportunities();
  }
  document.getElementById('scannerTimer').textContent = `Refresco: ${state.scannerCountdown}s`;
}, 1000);
