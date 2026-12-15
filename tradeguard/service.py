"""The trader-facing operations. Loads and saves data, then asks the engine for every number."""
from __future__ import annotations

from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from typing import Callable

from .engine import IST, PlannedTrade, RuleSet, Verdict, check_trade, rupees

DEFAULT_CAPITAL = 100_000
REMINDER = ("This is a check against your own rules, not advice. "
            "TradeGuard never recommends trades or places orders: you decide.")


class TradeGuard:
    def __init__(self, data_dir: Path, clock: Callable[[], datetime] = lambda: datetime.now(IST)):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.clock = clock

    def rules(self) -> RuleSet:
        return RuleSet(capital=DEFAULT_CAPITAL)

    def check(self, instrument: str, kind: str, side: str, entry: float, quantity: int,
              stop_loss: float | None = None) -> dict:
        trade = PlannedTrade(instrument=instrument, kind=kind, side=side, entry=entry,
                             quantity=quantity, stop_loss=stop_loss)
        try:
            verdict = check_trade(self.rules(), trade, [], self.clock())
        except ValueError as err:
            return {"error": str(err)}
        return _verdict_view(trade, verdict)


def _verdict_view(trade: PlannedTrade, verdict: Verdict) -> dict:
    return {
        "planned_trade": asdict(trade),
        "verdict": verdict.level.value,
        "risk": "unknown (no stop-loss)" if verdict.risk is None else rupees(verdict.risk),
        "risk_pct_of_capital": verdict.risk_pct,
        "max_loss": "unlimited" if verdict.max_loss is None else rupees(verdict.max_loss),
        "rule_results": [{"rule": r.rule, "level": r.level.value, "message": r.message}
                         for r in verdict.results],
        "reminder": REMINDER,
    }
