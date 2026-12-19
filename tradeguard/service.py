"""The trader-facing operations. Loads and saves data, then asks the engine for every number."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from dataclasses import asdict, fields, replace
from datetime import date, datetime
from pathlib import Path

from .engine import IST, ClosedTrade, PlannedTrade, RuleSet, Verdict, check_trade, rupees

DEFAULT_CAPITAL = 100_000
RULE_NAMES = {f.name for f in fields(RuleSet)}
REMINDER = (
    "This is a check against your own rules, not advice. "
    "TradeGuard never recommends trades or places orders: you decide."
)


class TradeGuard:
    def __init__(self, data_dir: Path, clock: Callable[[], datetime] = lambda: datetime.now(IST)):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.clock = clock
        with self._db() as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS closed_trades (closed_at TEXT NOT NULL, pnl REAL NOT NULL)"
            )
            db.execute(
                "CREATE TABLE IF NOT EXISTS check_log (checked_at TEXT NOT NULL, result TEXT NOT NULL)"
            )

    def _db(self) -> sqlite3.Connection:
        return sqlite3.connect(self.data_dir / "tradeguard.db")

    # --- Rule set ----------------------------------------------------------

    @property
    def _rules_file(self) -> Path:
        return self.data_dir / "rules.json"

    def rules(self) -> RuleSet:
        """Load the rule set from rules.json. Raises ValueError with a plain reason if it's broken."""
        if not self._rules_file.exists():
            return RuleSet(capital=DEFAULT_CAPITAL)
        try:
            saved = json.loads(self._rules_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError as err:
            raise ValueError(
                f"Your rules file {self._rules_file} isn't valid JSON (line {err.lineno}). "
                "Fix it, or delete it and set your rules again."
            ) from None
        if not isinstance(saved, dict):
            raise ValueError(f"Your rules file {self._rules_file} must hold one JSON object of rule names.")
        try:
            return RuleSet(**{k: v for k, v in saved.items() if k in RULE_NAMES})
        except (TypeError, ValueError) as err:
            raise ValueError(f"Your rules file {self._rules_file} has a problem: {err}") from None

    def get_rules(self) -> dict:
        try:
            view = asdict(self.rules())
        except ValueError as err:
            return {"error": str(err)}
        if not self._rules_file.exists():
            view["note"] = (
                f"These are the default rules. Capital {rupees(DEFAULT_CAPITAL)} is a "
                "placeholder: set your own capital before relying on any check."
            )
        return view

    def update_rules(self, **changes) -> dict:
        unknown = sorted(set(changes) - RULE_NAMES)
        if unknown:
            return {
                "error": f"Unknown rule(s): {', '.join(unknown)}. Rules are: {', '.join(sorted(RULE_NAMES))}."
            }
        try:
            current = self.rules()
        except ValueError:
            current = RuleSet(capital=DEFAULT_CAPITAL)  # a broken file is replaced by the new rules
        try:
            rules = replace(current, **changes)
        except ValueError as err:
            return {"error": str(err)}
        self._rules_file.write_text(json.dumps(asdict(rules), indent=2), encoding="utf-8")
        return self.get_rules()

    # --- Closed trades -----------------------------------------------------

    def closed_trades(self) -> list[ClosedTrade]:
        with self._db() as db:
            rows = db.execute("SELECT closed_at, pnl FROM closed_trades").fetchall()
        return [ClosedTrade(closed_at=datetime.fromisoformat(at), pnl=pnl) for at, pnl in rows]

    def log_closed_trade(self, pnl: float, closed_at: str | None = None) -> dict:
        now = self.clock()
        if closed_at is None:
            when = now
        else:
            try:
                when = datetime.fromisoformat(closed_at)
            except ValueError:
                return {
                    "error": f"Couldn't read the time {closed_at!r}. Use a form like 2026-12-15T10:30:00."
                }
            if when.tzinfo is None:
                when = when.replace(tzinfo=IST)
            if when > now:
                return {"error": f"{when.isoformat()} is in the future. Log a trade once it has closed."}
        with self._db() as db:
            db.execute("INSERT INTO closed_trades VALUES (?, ?)", (when.isoformat(), pnl))
        return {"closed_at": when.isoformat(), "pnl": rupees(pnl)}

    # --- Trade checks and the check log ------------------------------------

    def check(
        self,
        instrument: str,
        kind: str,
        side: str,
        entry: float,
        quantity: int,
        stop_loss: float | None = None,
        expiry: str | None = None,
        lot_size: int | None = None,
        open_positions: int | None = None,
    ) -> dict:
        now = self.clock()
        try:
            expiry_date = None if expiry is None else date.fromisoformat(expiry)
        except ValueError:
            expiry_date = None
            bad_expiry = f"Couldn't read the expiry date {expiry!r}. Use a form like 2026-12-15."
        else:
            bad_expiry = None
        trade = PlannedTrade(
            instrument=instrument,
            kind=kind.strip().lower(),
            side=side.strip().lower(),
            entry=entry,
            quantity=quantity,
            stop_loss=stop_loss,
            expiry=expiry_date,
            lot_size=lot_size,
        )
        try:
            if bad_expiry:
                raise ValueError(bad_expiry)
            verdict = check_trade(
                self.rules(), trade, self.closed_trades(), now, open_positions=open_positions
            )
            view = _verdict_view(trade, verdict)
        except ValueError as err:
            view = {"planned_trade": _trade_view(trade), "error": str(err)}
        with self._db() as db:
            db.execute(
                "INSERT INTO check_log VALUES (?, ?)", (now.isoformat(), json.dumps(view, ensure_ascii=False))
            )
        return view

    def check_log(self, limit: int = 10) -> list[dict]:
        with self._db() as db:
            rows = db.execute(
                "SELECT checked_at, result FROM check_log ORDER BY rowid DESC LIMIT ?", (limit,)
            ).fetchall()
        return [{"checked_at": at, **json.loads(result)} for at, result in rows]


def _trade_view(trade: PlannedTrade) -> dict:
    """The planned trade as plain JSON. Optional fields the trader didn't give are left out."""
    view = asdict(trade)
    if trade.expiry is not None:
        view["expiry"] = trade.expiry.isoformat()
    return {k: v for k, v in view.items() if v is not None or k == "stop_loss"}


def _verdict_view(trade: PlannedTrade, verdict: Verdict) -> dict:
    return {
        "planned_trade": _trade_view(trade),
        "verdict": verdict.level.value,
        "risk": "unknown (no stop-loss)" if verdict.risk is None else rupees(verdict.risk),
        "risk_pct_of_capital": verdict.risk_pct,
        "max_loss": "unlimited" if verdict.max_loss is None else rupees(verdict.max_loss),
        "rule_results": [
            {"rule": r.rule, "level": r.level.value, "message": r.message} for r in verdict.results
        ],
        "reminder": REMINDER,
    }
