"""No code in TradeGuard can place, modify or cancel an order (#20).

The MCP tool list is checked in test_server.py; this scans the package source itself, so an order
call can't slip in through a helper, an import or the Kite adapter.
"""

import re
from pathlib import Path

import tradeguard

PACKAGE = Path(tradeguard.__file__).parent
FORBIDDEN = re.compile(
    r"place_order|modify_order|cancel_order|exit_order|place_gtt|modify_gtt|"
    r"/orders|kiteconnect|KiteConnect|order_variety|transaction_type",
)


def test_no_module_contains_an_order_call():
    hits = [
        f"{path.name}:{n}: {line.strip()}"
        for path in PACKAGE.glob("*.py")
        for n, line in enumerate(path.read_text("utf-8").splitlines(), 1)
        if FORBIDDEN.search(line)
    ]
    assert hits == []


def test_the_scan_would_catch_one():
    assert FORBIDDEN.search("kite.place_order(variety='regular')")
