export function drawCandles(canvas, candles, title = '', meta = '') {
  const titleEl = document.getElementById('chartTitle');
  const metaEl = document.getElementById('chartMeta');
  if (titleEl) titleEl.textContent = title;
  if (metaEl) metaEl.textContent = meta;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!candles || candles.length < 2) {
    ctx.fillStyle = '#9fb0d6';
    ctx.font = '16px system-ui';
    ctx.fillText('Sin datos de velas para mostrar', 24, h / 2);
    return;
  }

  const visible = candles.slice(-60);
  const highs = visible.map((c) => c.high);
  const lows = visible.map((c) => c.low);
  const maxP = Math.max(...highs);
  const minP = Math.min(...lows);
  const span = Math.max(maxP - minP, 1e-9);

  const padX = 16;
  const padY = 18;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;
  const step = plotW / visible.length;
  const bodyW = Math.max(2, step * 0.62);

  const yOf = (p) => padY + ((maxP - p) / span) * plotH;

  visible.forEach((c, i) => {
    const x = padX + i * step + step / 2;
    const bullish = c.close >= c.open;
    const color = bullish ? '#22c55e' : '#ef4444';

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, yOf(c.high));
    ctx.lineTo(x, yOf(c.low));
    ctx.stroke();

    const yOpen = yOf(c.open);
    const yClose = yOf(c.close);
    const top = Math.min(yOpen, yClose);
    const height = Math.max(2, Math.abs(yClose - yOpen));
    ctx.fillStyle = color;
    ctx.fillRect(x - bodyW / 2, top, bodyW, height);
  });
}
