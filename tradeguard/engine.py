"""The rules engine. Pure functions, no I/O: every number TradeGuard shows comes from here."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Literal

IST = timezone(timedelta(hours=5, minutes=30), "IST")


class Level(Enum):
    OK = "OK"
    WARNING = "Warning"
    BREAKS_A_RULE = "Breaks a rule"

    @property
    def severity(self) -> int:
        return [Level.OK, Level.WARNING, Level.BREAKS_A_RULE].index(self)


@dataclass(frozen=True)
class RuleSet:
    capital: float
    max_risk_per_trade_pct: float = 2.0
    max_trades_per_day: int = 3
    daily_loss_limit_pct: float = 5.0
    revenge_losses: int = 2
    revenge_window_minutes: int = 30


@dataclass(frozen=True)
class PlannedTrade:
    instrument: str
    kind: Literal["option", "future"]
    side: Literal["buy", "sell"]
    entry: float
    quantity: int
    stop_loss: float | None = None


@dataclass(frozen=True)
class ClosedTrade:
    closed_at: datetime
    pnl: float


@dataclass(frozen=True)
class RuleResult:
    rule: str
    level: Level
    message: str


@dataclass(frozen=True)
class Verdict:
    level: Level
    risk: float
    risk_pct: float
    max_loss: float | None  # None means the loss has no limit
    results: list[RuleResult] = field(default_factory=list)


def rupees(amount: float) -> str:
    """Format an amount the Indian way: ₹1,00,000."""
    sign = "-" if amount < 0 else ""
    whole, _, paise = f"{abs(amount):.2f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    text = ",".join(groups + [tail]) if groups else tail
    return f"{sign}₹{text}" + ("" if paise == "00" else f".{paise}")


def check_trade(rules: RuleSet, trade: PlannedTrade, closed_trades: list[ClosedTrade],
                now: datetime) -> Verdict:
    """Run a planned trade against the rule set and today's closed trades."""
    if trade.kind == "option" and trade.side == "sell":
        raise ValueError("Option selling is not supported in TradeGuard v1.")

    results: list[RuleResult] = []
    max_loss = trade.entry * trade.quantity
    if trade.stop_loss is None:
        risk = max_loss
        results.append(RuleResult(
            "option_stop_loss", Level.WARNING,
            f"No stop-loss: the whole premium of {rupees(max_loss)} is at risk."))
    else:
        risk = (trade.entry - trade.stop_loss) * trade.quantity

    risk_pct = round(risk / rules.capital * 100, 2)
    limit = rules.capital * rules.max_risk_per_trade_pct / 100
    level = Level.BREAKS_A_RULE if risk > limit else Level.OK
    results.append(RuleResult(
        "max_risk_per_trade", level,
        f"Risk {rupees(risk)} is {risk_pct}% of capital; your limit is "
        f"{rules.max_risk_per_trade_pct}% ({rupees(limit)})."))

    overall = max((r.level for r in results), key=lambda lv: lv.severity)
    return Verdict(level=overall, risk=risk, risk_pct=risk_pct, max_loss=max_loss, results=results)
