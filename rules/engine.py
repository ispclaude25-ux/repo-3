"""Rules engine: the only place TradeGuard calculates numbers (ADR 0001)."""
from dataclasses import dataclass


@dataclass
class RiskProfile:
    max_risk_pct: float = 2.0      # per Planned Trade, % of Capital
    max_trades_per_day: int = 3
    daily_loss_limit_pct: float = 5.0


@dataclass
class PlannedTrade:
    max_loss: float        # rupees at risk if the trade goes wrong
    capital: float         # Trader's own funds at check time
    trades_today: int      # Planned Trades already made today
    loss_today: float = 0  # rupees lost so far today


def check(trade: PlannedTrade, profile: RiskProfile = RiskProfile()) -> dict:
    if trade.capital <= 0 or trade.max_loss < 0:
        raise ValueError("capital must be positive and max_loss not negative")
    risk_pct = round(trade.max_loss / trade.capital * 100, 2)
    loss_pct = round((trade.loss_today + trade.max_loss) / trade.capital * 100, 2)
    broken = []
    if risk_pct > profile.max_risk_pct:
        broken.append(f"Max risk per trade: {risk_pct}% of Capital is over your {profile.max_risk_pct}% Rule")
    if trade.trades_today + 1 > profile.max_trades_per_day:
        broken.append(f"Max trades per day: this is trade {trade.trades_today + 1}, over your limit of {profile.max_trades_per_day}")
    if loss_pct > profile.daily_loss_limit_pct:
        broken.append(f"Daily loss limit: {loss_pct}% of Capital would be over your {profile.daily_loss_limit_pct}% Rule")
    return {
        "verdict": "Breaks a rule" if broken else "OK",
        "max_loss": trade.max_loss,
        "risk_pct": risk_pct,
        "rules_broken": broken,
    }
