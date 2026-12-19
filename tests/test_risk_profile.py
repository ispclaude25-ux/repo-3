"""The documented risk profile (#7) matches what the engine accepts."""

import json
from dataclasses import fields
from pathlib import Path

from tradeguard.engine import RuleSet
from tradeguard.service import TradeGuard

DOCS = Path(__file__).resolve().parent.parent / "docs"
SCHEMA = json.loads((DOCS / "risk-profile.schema.json").read_text("utf-8"))
EXAMPLE = json.loads((DOCS / "examples" / "rules.example.json").read_text("utf-8"))


def test_schema_lists_exactly_the_engine_settings():
    assert set(SCHEMA["properties"]) == {f.name for f in fields(RuleSet)}


def test_schema_defaults_match_the_engine_defaults():
    defaults = RuleSet(capital=1)
    for name, spec in SCHEMA["properties"].items():
        if "default" in spec:
            assert getattr(defaults, name) == spec["default"], name


def test_the_example_profile_is_valid_and_loads(tmp_path):
    assert set(EXAMPLE) <= set(SCHEMA["properties"])
    RuleSet(**EXAMPLE)
    (tmp_path / "rules.json").write_text(json.dumps(EXAMPLE), encoding="utf-8")
    assert TradeGuard(data_dir=tmp_path).get_rules()["capital"] == EXAMPLE["capital"]
