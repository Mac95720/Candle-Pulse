import json
import os
import random
from typing import Dict

ACTIONS = ("CALL", "PUT", "SKIP")

def reward_binary(outcome: str, payout: float, hit_guardrail: bool = False) -> float:
    if outcome == "WIN":
        base = payout
    elif outcome == "LOSS":
        base = -1.0
    else:
        base = 0.0
    return base - (0.5 if hit_guardrail else 0.0)

class QAgent:
    def __init__(self, alpha: float = 0.10, gamma: float = 0.90, epsilon: float = 0.15,
                 epsilon_min: float = 0.02, epsilon_decay: float = 0.995,
                 checkpoint_path: str = "qtable_checkpoint.json"):
        self.alpha = alpha
        self.gamma = gamma
        self.epsilon = epsilon
        self.epsilon_min = epsilon_min
        self.epsilon_decay = epsilon_decay
        self.checkpoint_path = checkpoint_path
        self.q_table: Dict[str, Dict[str, float]] = {}
        self.load()

    def _ensure_state(self, state: str) -> None:
        if state not in self.q_table:
            self.q_table[state] = {a: 0.0 for a in ACTIONS}

    def select_action(self, state: str, explore: bool = True) -> str:
        self._ensure_state(state)
        if explore and random.random() < self.epsilon:
            return random.choice(ACTIONS)
        return max(self.q_table[state], key=self.q_table[state].get)

    def update(self, state: str, action: str, reward: float, next_state: str) -> None:
        self._ensure_state(state)
        self._ensure_state(next_state)
        best_next = max(self.q_table[next_state].values())
        old_val = self.q_table[state][action]
        self.q_table[state][action] = old_val + self.alpha * (reward + self.gamma * best_next - old_val)
        self.epsilon = max(self.epsilon_min, self.epsilon * self.epsilon_decay)
        self.save()

    def save(self) -> None:
        tmp_path = f"{self.checkpoint_path}.tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump({"epsilon": self.epsilon, "q_table": self.q_table}, f, indent=2)
        os.replace(tmp_path, self.checkpoint_path)

    def load(self) -> None:
        if not os.path.exists(self.checkpoint_path):
            return
        with open(self.checkpoint_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        self.epsilon = data.get("epsilon", self.epsilon)
        self.q_table = data.get("q_table", {})
