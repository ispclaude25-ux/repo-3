"""Seam 2: the TradeGuard operations the MCP server exposes, on a temporary data folder."""
from datetime import datetime

import pytest

from tradeguard.engine import IST
from tradeguard.service import TradeGuard


@pytest.fixture
def clock():
    class Clock:
        now = datetime(2026, 12, 15, 11, 0, tzinfo=IST)
        def __call__(self):
            return self.now
    return Clock()


@pytest.fixture
def tg(tmp_path, clock):
    return TradeGuard(data_dir=tmp_path, clock=clock)


def test_check_uses_default_rules_and_reports_the_verdict_with_numbers(tg):
    result = tg.check(instrument="NIFTY 24000 CE", kind="option", side="buy",
                      entry=120, quantity=75, stop_loss=90)
    assert result["verdict"] == "Breaks a rule"
    assert result["risk"] == "₹2,250"
    assert result["risk_pct_of_capital"] == 2.25
    assert result["max_loss"] == "₹9,000"
    assert [r["rule"] for r in result["rule_results"]] == ["max_risk_per_trade"]


def test_every_check_reminds_the_trader_that_they_decide(tg):
    result = tg.check(instrument="NIFTY 24000 CE", kind="option", side="buy",
                      entry=120, quantity=75, stop_loss=100)
    assert result["verdict"] == "OK"
    assert "you decide" in result["reminder"].lower()


def test_bad_input_comes_back_as_a_clear_error_not_a_verdict(tg):
    result = tg.check(instrument="NIFTY 24000 PE", kind="option", side="sell",
                      entry=100, quantity=75, stop_loss=150)
    assert "verdict" not in result
    assert "Option selling" in result["error"]


def test_futures_without_stop_loss_shows_unlimited_loss(tg):
    result = tg.check(instrument="NIFTY DEC FUT", kind="future", side="sell",
                      entry=24000, quantity=75)
    assert result["verdict"] == "Breaks a rule"
    assert result["max_loss"] == "unlimited"
