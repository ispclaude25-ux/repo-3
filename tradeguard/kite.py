"""Read-only adapter from Zerodha Kite position data to TradeGuard's inputs (#17).

It only *reads* a positions payload the trader already has (from Kite MCP's positions tool or a
saved Kite Connect `/portfolio/positions` response). There is no order code here, and there must
never be: see tests/test_no_order_path.py.
"""

from __future__ import annotations

import json
from importlib.resources import files
from pathlib import Path

FNO_EXCHANGES = {"NFO", "BFO"}


def load_positions(path: Path | None = None) -> dict:
    """Load a positions payload. With no path, the made-up sample (for offline demos)."""
    if path is None:
        return json.loads(files("tradeguard").joinpath("sample_positions.json").read_text("utf-8"))
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _net(payload: dict) -> list[dict]:
    data = payload.get("data", payload)
    net = data.get("net") if isinstance(data, dict) else None
    if not isinstance(net, list):
        raise ValueError("This doesn't look like Kite position data: no 'net' list of positions.")
    return net


def count_open_fno_positions(payload: dict) -> int:
    """How many F&O positions are open (non-zero quantity on NFO or BFO)."""
    return sum(1 for p in _net(payload) if p.get("exchange") in FNO_EXCHANGES and p.get("quantity", 0) != 0)


def realised_fno_pnl(payload: dict) -> float:
    """Today's realised F&O profit or loss in rupees, from the positions' `realised` field."""
    return round(sum(p.get("realised", 0) for p in _net(payload) if p.get("exchange") in FNO_EXCHANGES), 2)
