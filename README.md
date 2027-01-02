# Binary Options Q-Learning Bot (Twelve Data)

Bot minimalista en Python con arquitectura plana en la raíz para **opciones binarias y digitales** (sin margen ni apalancamiento), usando **Q-learning tabular** y velas de **5 minutos** desde **Twelve Data**.

## Archivos incluidos
- `config.py`: Parámetros del bot (`symbol`, `interval`, `payout`, hiperparámetros Q-learning).
- `twelvedata_client.py`: Cliente HTTP para descargar velas OHLC desde Twelve Data.
- `regimes.py`: Indicadores (ADX, ATR/NATR, RSI) y codificación de 108 estados discretos en vela cerrada (`iloc[-2]`).
- `q_agent.py`: Q-table tabular con acciones `CALL`, `PUT`, `SKIP`, recompensa ajustada a *payout* y autoguardado atómico en JSON.
- `guardrails.py`: Autopausa por límite de pérdidas diarias.
- `main.py`: Punto de entrada (con el bloque para pegar tu API key al final).
- `requirements.txt`: Dependencias de Python.
- `.gitignore`: Protección para no subir `.env` ni *checkpoints* locales.

## Cómo probarlo
1. Instala las dependencias:
   ```bash
   pip install -r requirements.txt
   ```
2. Abre `main.py` y pega tu API key de Twelve Data al final, o defínela como variable de entorno:
   ```bash
   export TWELVEDATA_API_KEY="tu_api_key"
   ```
3. Ejecuta:
   ```bash
   python main.py
   ```
