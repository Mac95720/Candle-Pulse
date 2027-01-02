from dataclasses import dataclass

@dataclass(frozen=True)
class BinaryConfig:
    symbol: str = "EUR/USD"
    interval: str = "5min"
    outputsize: int = 120
    payout: float = 0.80          # 0.80 = 80% de retorno
    epsilon: float = 0.15         # Exploración inicial
    epsilon_min: float = 0.02
    epsilon_decay: float = 0.995
    alpha: float = 0.10           # Tasa de aprendizaje
    gamma: float = 0.90           # Factor de descuento
    max_daily_losses: int = 3     # Autopausa diaria
    checkpoint_path: str = "qtable_checkpoint.json"
    twelvedata_api_key: str = ""
