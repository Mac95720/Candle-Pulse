class Guardrails:
    def __init__(self, max_daily_losses: int = 3):
        self.max_daily_losses = max_daily_losses
        self.daily_losses = 0
        self.paused = False

    def record_outcome(self, outcome: str) -> bool:
        """Devuelve True si se activó la autopausa."""
        if outcome == "LOSS":
            self.daily_losses += 1
            if self.daily_losses >= self.max_daily_losses:
                self.paused = True
                return True
        return False

    def reset_day(self) -> None:
        self.daily_losses = 0
        self.paused = False
