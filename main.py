import os
from config import BinaryConfig
from twelvedata_client import fetch_candles
from regimes import get_latest_state
from q_agent import QAgent, reward_binary
from guardrails import Guardrails

def run_once(cfg: BinaryConfig) -> None:
    if not cfg.twelvedata_api_key or cfg.twelvedata_api_key == "PEGA_AQUI_TU_API_KEY_DE_TWELVEDATA":
        raise ValueError("Debes ingresar tu API key de Twelve Data al final de main.py o en TWELVEDATA_API_KEY.")

    df = fetch_candles(cfg.symbol, cfg.interval, cfg.twelvedata_api_key, cfg.outputsize)
    state = get_latest_state(df)

    agent = QAgent(
        alpha=cfg.alpha,
        gamma=cfg.gamma,
        epsilon=cfg.epsilon,
        epsilon_min=cfg.epsilon_min,
        epsilon_decay=cfg.epsilon_decay,
        checkpoint_path=cfg.checkpoint_path,
    )
    guards = Guardrails(max_daily_losses=cfg.max_daily_losses)

    breakeven = 1.0 / (1.0 + cfg.payout)
    action = agent.select_action(state, explore=True)

    print(f"Par: {cfg.symbol} | Intervalo: {cfg.interval} | Payout: {cfg.payout:.0%} (BE: {breakeven:.1%})")
    print(f"Estado actual (vela cerrada): {state} | Acción sugerida: {action}")
    print(f"Autopausa activa: {guards.paused} (pérdidas diarias: {guards.daily_losses}/{cfg.max_daily_losses})")

    # Ejemplo de actualización tras conocer el resultado real (WIN / LOSS / SKIP):
    # hit_guard = guards.record_outcome("WIN")
    # r = reward_binary("WIN", cfg.payout, hit_guardrail=hit_guard)
    # agent.update(state, action, r, state)

if __name__ == "__main__":
    # =========================================================================
    # API KEY DE TWELVEDATA (ingrésala aquí o usa variable de entorno)
    # =========================================================================
    TWELVEDATA_API_KEY = os.getenv("TWELVEDATA_API_KEY", "").strip() or "PEGA_AQUI_TU_API_KEY_DE_TWELVEDATA"

    config = BinaryConfig(
        symbol="EUR/USD",
        interval="5min",
        payout=0.80,
        twelvedata_api_key=TWELVEDATA_API_KEY,
    )
    run_once(config)
