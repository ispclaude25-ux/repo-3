"""The trader-facing operations. Loads and saves data, then asks the engine for every number."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import asdict, fields, replace
from datetime import datetime
from pathlib import Path
from typing import Callable

from .engine import IST, ClosedTrade, PlannedTrade, RuleSet, Verdict, check_trade, rupees

DEFAULT_CAPITAL = 100_000
REMINDER = ("This is a check against your own rules, not advice. "
            "TradeGuard never recommends trades or places orders: you decide.")


class TradeGuard:
    def __init__(self, data_dir: Path, clock: Callable[[], datetime] = lambda: datetime.now(IST)):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.clock = clock
        with self._db() as db:
            db.execute("CREATE TABLE IF NOT EXISTS closed_trades (closed_at TEXT NOT NULL, pnl REAL NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS check_log (checked_at TEXT NOT NULL, result TEXT NOT NULL)")

    def _db(self) -> sqlite3.Connection:
        return sqlite3.connect(self.data_dir / "tradeguard.db")

    def closed_trades(self) -> list[ClosedTrade]:
        with self._db() as db:
            rows = db.execute("SELECT closed_at, pnl FROM closed_trades").fetchall()
        return [ClosedTrade(closed_at=datetime.fromisoformat(at), pnl=pnl) for at, pnl in rows]

    def log_closed_trade(self, pnl: float, closed_at: str | None = None) -> dict:
        if closed_at is None:
            when = self.clock()
        else:
            try:
                when = datetime.fromisoformat(closed_at)
            except ValueError:
                return {"error": f"Couldn't read the time {closed_at!r}. Use a form like 2026-12-15T10:30:00."}
            if when.tzinfo is None:
                when = when.replace(tzinfo=IST)
        with self._db() as db:
            db.execute("INSERT INTO closed_trades VALUES (?, ?)", (when.isoformat(), pnl))
        return {"closed_at": when.isoformat(), "pnl": rupees(pnl)}

    @property
    def _rules_file(self) -> Path:
        return self.data_dir / "rules.json"

    def rules(self) -> RuleSet:
        if not self._rules_file.exists():
            return RuleSet(capital=DEFAULT_CAPITAL)
        return RuleSet(**json.loads(self._rules_file.read_text(encoding="utf-8")))

    def get_rules(self) -> dict:
        view = asdict(self.rules())
        if not self._rules_file.exists():
            view["note"] = (f"These are the default rules. Capital {rupees(DEFAULT_CAPITAL)} is a "
                            "placeholder: set your own capital before relying on any check.")
        return view

    def update_rules(self, **changes) -> dict:
        known = {f.name for f in fields(RuleSet)}
        unknown = sorted(set(changes) - known)
        if unknown:
            return {"error": f"Unknown rule(s): {', '.join(unknown)}. Rules are: {', '.join(sorted(known))}."}
        try:
            rules = replace(self.rules(), **changes)
        except (ValueError, TypeError) as err:
            return {"error": str(err)}
        self._rules_file.write_text(json.dumps(asdict(rules), indent=2), encoding="utf-8")
        return self.get_rules()

    def check(self, instrument: str, kind: str, side: str, entry: float, quantity: int,
              stop_loss: float | None = None) -> dict:
        trade = PlannedTrade(instrument=instrument, kind=kind, side=side, entry=entry,
                             quantity=quantity, stop_loss=stop_loss)
        try:
            verdict = check_trade(self.rules(), trade, self.closed_trades(), self.clock())
        except ValueError as err:
            return {"error": str(err)}
        view = _verdict_view(trade, verdict)
        with self._db() as db:
            db.execute("INSERT INTO check_log VALUES (?, ?)",
                       (self.clock().isoformat(), json.dumps(view, ensure_ascii=False)))
        return view

    def check_log(self, limit: int = 10) -> list[dict]:
        with self._db() as db:
            rows = db.execute("SELECT checked_at, result FROM check_log ORDER BY rowid DESC LIMIT ?",
                              (limit,)).fetchall()
        return [{"checked_at": at, **json.loads(result)} for at, result in rows]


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
