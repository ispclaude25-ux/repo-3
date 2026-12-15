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

    def __post_init__(self) -> None:
        if self.capital <= 0:
            raise ValueError("Capital must be more than zero.")
        for name in ("max_risk_per_trade_pct", "daily_loss_limit_pct"):
            if not 0 < getattr(self, name) <= 100:
                raise ValueError(f"{name} must be more than 0 and at most 100 (a percentage).")
        for name in ("max_trades_per_day", "revenge_losses"):
            if getattr(self, name) < 1:
                raise ValueError(f"{name} must be at least 1.")
        if self.revenge_window_minutes < 0:
            raise ValueError("revenge_window_minutes can't be negative.")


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
    risk: float | None      # None means it can't be sized (futures with no stop-loss)
    risk_pct: float | None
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


def _validate(trade: PlannedTrade) -> None:
    if trade.kind == "option" and trade.side == "sell":
        raise ValueError("Option selling is not supported in TradeGuard v1.")
    if trade.stop_loss is None:
        return
    if trade.side == "buy" and trade.stop_loss >= trade.entry:
        raise ValueError(f"For a buy, the stop-loss ({trade.stop_loss}) must be below the entry ({trade.entry}).")
    if trade.side == "sell" and trade.stop_loss <= trade.entry:
        raise ValueError(f"For a sell, the stop-loss ({trade.stop_loss}) must be above the entry ({trade.entry}).")


def _stop_loss_check(trade: PlannedTrade) -> tuple[float | None, float | None, list[RuleResult]]:
    """Work out risk and maximum loss, and judge a missing stop-loss. None means no limit."""
    if trade.stop_loss is not None:
        risk = abs(trade.entry - trade.stop_loss) * trade.quantity
        max_loss = trade.entry * trade.quantity if trade.kind == "option" else risk
        return risk, max_loss, []
    if trade.kind == "option":
        premium = trade.entry * trade.quantity
        return premium, premium, [RuleResult(
            "option_stop_loss", Level.WARNING,
            f"No stop-loss: the whole premium of {rupees(premium)} is at risk.")]
    return None, None, [RuleResult(
        "futures_stop_loss", Level.BREAKS_A_RULE,
        "No stop-loss on a futures trade: the loss has no limit.")]


def _risk_per_trade(rules: RuleSet, risk: float) -> RuleResult:
    limit = rules.capital * rules.max_risk_per_trade_pct / 100
    return RuleResult(
        "max_risk_per_trade", Level.BREAKS_A_RULE if risk > limit else Level.OK,
        f"Risk {rupees(risk)} is {_pct(risk, rules.capital)}% of capital; your limit is "
        f"{rules.max_risk_per_trade_pct}% ({rupees(limit)}).")


def _todays(closed_trades: list[ClosedTrade], now: datetime) -> list[ClosedTrade]:
    """Closed trades from the same calendar day in India as `now`, oldest first."""
    today = now.astimezone(IST).date()
    return sorted((t for t in closed_trades if t.closed_at.astimezone(IST).date() == today),
                  key=lambda t: t.closed_at)


def _daily_trades(rules: RuleSet, today: list[ClosedTrade]) -> RuleResult:
    count = len(today)
    return RuleResult(
        "max_trades_per_day", Level.BREAKS_A_RULE if count >= rules.max_trades_per_day else Level.OK,
        f"You have closed {count} trade(s) today; your limit is {rules.max_trades_per_day} a day.")


def _daily_loss(rules: RuleSet, today: list[ClosedTrade]) -> RuleResult:
    net = sum(t.pnl for t in today)
    limit = rules.capital * rules.daily_loss_limit_pct / 100
    lost = max(-net, 0)
    return RuleResult(
        "daily_loss_limit", Level.BREAKS_A_RULE if lost >= limit else Level.OK,
        f"Net result today is {rupees(net)}; your daily loss limit is "
        f"{rules.daily_loss_limit_pct}% ({rupees(limit)}).")


def _revenge_trade(rules: RuleSet, today: list[ClosedTrade], now: datetime) -> RuleResult:
    run = today[-rules.revenge_losses:]
    if len(run) == rules.revenge_losses and all(t.pnl < 0 for t in run):
        minutes = (now - run[-1].closed_at).total_seconds() / 60
        if minutes <= rules.revenge_window_minutes:
            return RuleResult(
                "revenge_trade", Level.WARNING,
                f"Your last {len(run)} trades today were losses, the latest {int(minutes)} min ago. "
                f"A new trade this soon can be a revenge trade.")
    return RuleResult("revenge_trade", Level.OK, "No losing run just before this trade.")


def _pct(amount: float, capital: float) -> float:
    return round(amount / capital * 100, 2)


def check_trade(rules: RuleSet, trade: PlannedTrade, closed_trades: list[ClosedTrade],
                now: datetime) -> Verdict:
    """Run a planned trade against the rule set and today's closed trades.

    Raises ValueError when the planned trade can't be checked (unsupported or inconsistent).
    """
    _validate(trade)
    risk, max_loss, results = _stop_loss_check(trade)
    if risk is not None:
        results.append(_risk_per_trade(rules, risk))
    today = _todays(closed_trades, now)
    results += [_daily_trades(rules, today), _daily_loss(rules, today),
                _revenge_trade(rules, today, now)]

    overall = max((r.level for r in results), key=lambda lv: lv.severity)
    return Verdict(level=overall, risk=risk,
                   risk_pct=None if risk is None else _pct(risk, rules.capital),
                   max_loss=max_loss, results=results)
