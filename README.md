# CandlePulse PWA

Aplicación web progresiva (PWA) modular en HTML5, CSS3 y JavaScript puro para análisis direccional de velas con **Twelve Data**.

## Estructura
- `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `app.js`
- `api/twelvedata.js`
- `engine/indicators.js`, `engine/priceAction.js`, `engine/patterns.js`, `engine/predictor.js`, `engine/stats.js`
- `ui/chart.js`, `ui/components.js`

## Subir a GitHub Pages
1. Sube el contenido de `candlepulse-pwa/` a `https://github.com/Mac95720/candlepulse-pwa`.
2. Ve a **Settings → Pages**, selecciona **Deploy from a branch** (`main` / `/ (root)`).
3. Abre la URL de GitHub Pages en PC o Android y conecta tu API Key de Twelve Data en el módulo inferior.
