const BASE_URL = 'https://api.twelvedata.com';

export const DEFAULT_ASSETS = [
  { symbol: 'EUR/USD', name: 'Euro / Dólar', market: 'Forex', type: 'forex' },
  { symbol: 'GBP/USD', name: 'Libra / Dólar', market: 'Forex', type: 'forex' },
  { symbol: 'USD/JPY', name: 'Dólar / Yen', market: 'Forex', type: 'forex' },
  { symbol: 'AUD/USD', name: 'Australiano / Dólar', market: 'Forex', type: 'forex' },
  { symbol: 'USD/CAD', name: 'Dólar / Canadiense', market: 'Forex', type: 'forex' },
  { symbol: 'USD/CHF', name: 'Dólar / Franco Suizo', market: 'Forex', type: 'forex' },
  { symbol: 'NZD/USD', name: 'Neozelandés / Dólar', market: 'Forex', type: 'forex' },
  { symbol: 'EUR/GBP', name: 'Euro / Libra', market: 'Forex', type: 'forex' },
  { symbol: 'EUR/JPY', name: 'Euro / Yen', market: 'Forex', type: 'forex' },
  { symbol: 'GBP/JPY', name: 'Libra / Yen', market: 'Forex', type: 'forex' },
  { symbol: 'USD/CLP', name: 'Dólar / Peso Chileno', market: 'Forex', type: 'forex' },
  { symbol: 'XAU/USD', name: 'Oro (Spot)', market: 'Materias primas', type: 'commodity' },
  { symbol: 'XAG/USD', name: 'Plata (Spot)', market: 'Materias primas', type: 'commodity' },
  { symbol: 'WTI/USD', name: 'Petróleo WTI', market: 'Materias primas', type: 'commodity' },
  { symbol: 'NG/USD', name: 'Gas Natural', market: 'Materias primas', type: 'commodity' },
  { symbol: 'SPX', name: 'S&P 500', market: 'Índices', type: 'index' },
  { symbol: 'NDX', name: 'Nasdaq 100', market: 'Índices', type: 'index' },
  { symbol: 'DJI', name: 'Dow Jones', market: 'Índices', type: 'index' }
];

export class TwelveDataClient {
  constructor(apiKey = '') {
    this.apiKey = apiKey.trim();
  }

  setApiKey(apiKey) {
    this.apiKey = (apiKey || '').trim();
  }

  async fetchTimeSeries(symbol, interval = '1min', outputsize = 120) {
    if (!this.apiKey) {
      throw new Error('INVALID_KEY: Ingresa una API Key de Twelve Data.');
    }
    const params = new URLSearchParams({
      symbol,
      interval,
      outputsize: String(outputsize),
      apikey: this.apiKey,
      format: 'JSON'
    });
    let res;
    try {
      res = await fetch(`${BASE_URL}/time_series?${params.toString()}`);
    } catch {
      throw new Error('NETWORK: Error de red al consultar Twelve Data.');
    }
    const data = await res.json();
    if (data.status === 'error' || data.code) {
      const msg = String(data.message || '');
      if (msg.toLowerCase().includes('apikey') || data.code === 401) {
        throw new Error('INVALID_KEY: Clave de Twelve Data inválida o no autorizada.');
      }
      if (msg.toLowerCase().includes('limit') || data.code === 429) {
        throw new Error('RATE_LIMIT: Límite de cuota de Twelve Data excedido.');
      }
      throw new Error(`API_ERROR: ${msg || 'Error de Twelve Data.'}`);
    }
    const values = Array.isArray(data.values) ? data.values : [];
    if (values.length < 30) {
      throw new Error('INSUFFICIENT_DATA: Datos insuficientes para análisis técnico.');
    }
    const candles = values
      .map((v) => ({
        datetime: v.datetime,
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        volume: Number(v.volume || 0)
      }))
      .filter((c) => Number.isFinite(c.close) && Number.isFinite(c.open))
      .reverse();

    return {
      meta: data.meta || {},
      candles
    };
  }

  async searchStocks(query) {
    if (!this.apiKey || !query.trim()) return [];
    const params = new URLSearchParams({
      symbol: query.trim(),
      outputsize: '8',
      apikey: this.apiKey
    });
    const res = await fetch(`${BASE_URL}/symbol_search?${params.toString()}`);
    const data = await res.json();
    return Array.isArray(data.data) ? data.data : [];
  }
}

export function evaluateMarketSession(asset, now = new Date()) {
  const tz = 'America/Santiago';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
  const isWeekend = weekday === 'Sat' || weekday === 'Sun';

  let status = 'Abierto';
  let otcLabel = 'Mercado regular';
  let nextOpen = 'Sesión activa';

  if (asset.type === 'forex' || asset.type === 'commodity') {
    if (isWeekend) {
      status = 'Cerrado';
      otcLabel = 'Mercado cerrado';
      nextOpen = 'Domingo 19:00 (America/Santiago, sujeto a DST)';
    }
  } else if (asset.type === 'index' || asset.type === 'stock') {
    const hour = Number(parts.find((p) => p.type === 'hour')?.value || 0);
    const min = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    const totalMin = hour * 60 + min;
    const openMin = 11 * 60 + 30;
    const closeMin = 18 * 60;
    if (isWeekend || totalMin < openMin || totalMin >= closeMin) {
      status = 'Cerrado';
      otcLabel = 'Mercado cerrado';
      nextOpen = 'Próxima apertura bursátil (America/Santiago, DST)';
    }
  }

  return {
    status,
    otcLabel,
    nextOpen,
    source: 'Twelve Data'
  };
}
