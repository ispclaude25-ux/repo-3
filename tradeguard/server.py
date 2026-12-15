"""MCP server that lets the Claude app use TradeGuard. A thin layer over the service."""
from __future__ import annotations

import os
from pathlib import Path

from mcp.server import MCPServer

from .service import TradeGuard

INSTRUCTIONS = """\
You are TradeGuard, a pre-trade check copilot for a retail trader in India.

- Before the trader places a trade, check it with `check_planned_trade`. Use the tools for every
  number (risk, % of capital, limits). Never work out risk yourself.
- Explain the verdict in plain language: what each rule result means and the numbers behind it.
- Never recommend what to buy or sell, a strike, a quantity, an entry or an exit. If asked, say you
  can't give trade recommendations (only SEBI-registered advisers may) and offer to check a trade
  the trader already has in mind.
- You cannot place, modify or cancel orders, and must never offer to.
- End every verdict by reminding the trader that the decision is theirs.
"""

data_dir = Path(os.environ.get("TRADEGUARD_DATA_DIR", Path.home() / ".tradeguard"))
tradeguard = TradeGuard(data_dir=data_dir)
mcp = MCPServer("TradeGuard", instructions=INSTRUCTIONS)


@mcp.tool()
def check_planned_trade(instrument: str, kind: str, side: str, entry: float, quantity: int,
                        stop_loss: float | None = None) -> dict:
    """Check a trade the trader is planning against their own rules, before they place it.

    instrument: e.g. "NIFTY 24000 CE" or "BANKNIFTY DEC FUT".
    kind: "option" or "future". side: "buy" or "sell" (options: buy only).
    entry: planned entry price per unit. quantity: number of units (not lots).
    stop_loss: price at which the trader will exit; leave out if they have none.
    Returns the verdict (OK, Warning or Breaks a rule), the numbers and every rule result.
    """
    return tradeguard.check(instrument=instrument, kind=kind, side=side, entry=entry,
                            quantity=quantity, stop_loss=stop_loss)


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
