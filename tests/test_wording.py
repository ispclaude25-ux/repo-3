"""Every message TradeGuard can show is checked against the compliance rules in docs/compliance.md:
it explains the trader's own rule, and never recommends a trade or offers to place one."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta

import pytest

from tradeguard.engine import IST, ClosedTrade, PlannedTrade, RuleSet, check_trade

NOW = datetime(2026, 12, 15, 15, 0, tzinfo=IST)
RULES = RuleSet(capital=100_000, max_exposure_multiple=5)
LOSSES = [ClosedTrade(NOW - timedelta(minutes=m), -3000) for m in (40, 30, 20)]

# Phrases that would turn a check into advice or an offer to trade.
ADVICE = re.compile(
    r"\b(you should|we recommend|recommend(ed)?|consider (buying|selling)|buy now|sell now|"
    r"instead (buy|sell)|better (trade|strike|entry)|target|i will place|placing (the|your) order|"
    r"try (buying|selling))\b",
    re.IGNORECASE,
)

TRADES = [
    PlannedTrade("NIFTY 24000 CE", "option", "buy", 120, 75, 100, expiry=date(2026, 12, 15)),
    PlannedTrade("NIFTY 24000 CE", "option", "buy", 120, 75),
    PlannedTrade("BANKNIFTY 52000 PE", "option", "buy", 300, 35, 200),
    PlannedTrade("NIFTY DEC FUT", "future", "sell", 24000, 75),
    PlannedTrade("NIFTY DEC FUT", "future", "buy", 24000, 75, 23980),
]


def every_message():
    for trade in TRADES:
        for closed in ([], LOSSES):
            for positions in (None, 1, 5):
                yield from (r.message for r in check_trade(RULES, trade, closed, NOW, positions).results)


def test_messages_cover_every_rule():
    rules = {r.rule for t in TRADES for r in check_trade(RULES, t, LOSSES, NOW, 5).results}
    assert rules >= {
        "option_stop_loss", "futures_stop_loss", "max_risk_per_trade", "max_trades_per_day",
        "daily_loss_limit", "revenge_trade", "max_open_positions", "expiry_impulse", "max_exposure",
    }  # fmt: skip


@pytest.mark.parametrize("message", sorted(set(every_message())))
def test_no_message_gives_advice(message):
    assert not ADVICE.search(message), message
