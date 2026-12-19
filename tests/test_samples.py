"""Every made-up sample trade gets the verdict and rule levels we expect (#9)."""

import pytest

from tradeguard.demo import SAMPLES, run_sample

RULES = {
    "option_stop_loss",
    "futures_stop_loss",
    "max_risk_per_trade",
    "max_trades_per_day",
    "daily_loss_limit",
    "revenge_trade",
    "max_open_positions",
    "expiry_impulse",
    "max_exposure",
}


@pytest.mark.parametrize("sample", SAMPLES, ids=[s["name"] for s in SAMPLES])
def test_sample_gets_its_expected_verdict(sample, tmp_path):
    result = run_sample(sample, tmp_path)
    assert result["verdict"] == sample["expected_verdict"], result
    if result["verdict"] == "Refused":
        assert result["error"]
        return
    levels = {r["rule"]: r["level"] for r in result["rule_results"]}
    for rule, level in sample.get("expect", {}).items():
        assert levels.get(rule) == level, (rule, levels)


def test_there_are_at_least_30_samples_with_unique_names():
    names = [s["name"] for s in SAMPLES]
    assert len(names) >= 30
    assert len(set(names)) == len(names)


def test_samples_cover_every_verdict():
    assert {s["expected_verdict"] for s in SAMPLES} == {"OK", "Warning", "Breaks a rule", "Refused"}


def test_every_rule_has_a_passing_and_a_failing_sample():
    seen = {(rule, level == "OK") for s in SAMPLES for rule, level in s.get("expect", {}).items()}
    no_ok_result = {"option_stop_loss", "futures_stop_loss"}  # only reported when they fire
    for rule in RULES:
        assert (rule, True) in seen or rule in no_ok_result, f"{rule}: no OK case"
        assert (rule, False) in seen, f"{rule}: no failing case"
