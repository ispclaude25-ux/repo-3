"""The website sandbox runs a JavaScript copy of the rules engine. These tests run the Python engine
and the JavaScript copy on the same trades and fail if any verdict, number or message differs."""

from __future__ import annotations

import json
import shutil
import subprocess
from datetime import timedelta
from pathlib import Path

import pytest

from tradeguard.demo import DEMO_NOW, SAMPLES, run_sample
from tradeguard.service import TradeGuard

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")

EXTRA_CASES = [
    {
        "planned_trade": {
            "instrument": "NIFTY 24000 CE",
            "kind": "Option",
            "side": "BUY",
            "entry": 128.3,
            "quantity": 75,
            "stop_loss": 108.3,
        },
        "closed_today": [],
    },
    {
        "planned_trade": {"instrument": "X", "kind": "option", "side": "sell", "entry": 100, "quantity": 75},
        "closed_today": [],
    },
    {
        "planned_trade": {
            "instrument": "X",
            "kind": "future",
            "side": "buy",
            "entry": 100,
            "quantity": 75,
            "stop_loss": 120,
        },
        "closed_today": [],
    },
    {
        "planned_trade": {"instrument": "X", "kind": "stock", "side": "buy", "entry": 100, "quantity": 1},
        "closed_today": [],
    },
    {
        "planned_trade": {
            "instrument": "X",
            "kind": "future",
            "side": "sell",
            "entry": 24000,
            "quantity": 75,
            "stop_loss": 24040,
        },
        "closed_today": [{"minutes_ago": 5, "pnl": -100}],
    },
    {
        "rules": {
            "capital": 250000,
            "max_risk_per_trade_pct": 1.5,
            "revenge_losses": 1,
            "revenge_window_minutes": 45,
        },
        "planned_trade": {
            "instrument": "BANKNIFTY 52000 PE",
            "kind": "option",
            "side": "buy",
            "entry": 310.55,
            "quantity": 35,
            "stop_loss": 250.05,
        },
        "closed_today": [{"minutes_ago": 40, "pnl": -1234.5}],
    },
]


def run_python(case: dict, tmp: Path) -> dict:
    if "rules" not in case:
        return run_sample(case, tmp)
    tg = TradeGuard(data_dir=tmp, clock=lambda: DEMO_NOW)
    tg.update_rules(**case["rules"])
    for t in case["closed_today"]:
        closed_at = DEMO_NOW - timedelta(minutes=t["minutes_ago"])
        tg.log_closed_trade(pnl=t["pnl"], closed_at=closed_at.isoformat())
    return tg.check(**case["planned_trade"])


def run_js(cases: list[dict]) -> list[dict]:
    payload = json.dumps({"now": DEMO_NOW.isoformat(), "cases": cases})
    done = subprocess.run(
        [NODE, str(ROOT / "tests" / "site_engine_runner.mjs")],
        input=payload,
        capture_output=True,
        text=True,
        check=True,
        cwd=ROOT,
    )
    return json.loads(done.stdout)


def test_site_samples_are_the_package_samples():
    site = json.loads((ROOT / "site" / "data" / "samples.json").read_text("utf-8"))
    assert site == SAMPLES


@pytest.mark.skipif(NODE is None, reason="Node.js is not installed")
def test_js_engine_matches_python_engine(tmp_path):
    cases = SAMPLES + EXTRA_CASES
    js = run_js(cases)
    for i, (case, got) in enumerate(zip(cases, js, strict=True)):
        expected = run_python(case, tmp_path / str(i))
        assert got == expected, case.get("name", case["planned_trade"])


def test_example_run_on_the_site_is_a_real_engine_run(tmp_path):
    example = json.loads((ROOT / "site" / "data" / "example-run.json").read_text("utf-8"))
    sample = next(s for s in SAMPLES if s["name"] == example["name"])
    assert example["tool_call"]["arguments"] == sample["planned_trade"]
    assert example["closed_today"] == sample["closed_today"]
    assert example["tool_result"] == run_sample(sample, tmp_path)
