"""tradeguard-check: check one planned trade from the terminal, without Claude (#19).

Give the trade as flags, or run with no flags and answer the questions. TradeGuard prints the
verdict, the rules behind it and the numbers, then asks the trader to confirm the decision is theirs.
It never places an order.
"""

from __future__ import annotations

import argparse
import os
import sys
from collections.abc import Callable
from pathlib import Path

from .demo import ICONS
from .kite import count_open_fno_positions, load_positions
from .service import REMINDER, TradeGuard

FIELDS = ("instrument", "kind", "side", "entry", "quantity", "stop_loss", "expiry", "lot_size")


def parse_args(argv: list[str] | None) -> argparse.Namespace:
    p = argparse.ArgumentParser(prog="tradeguard-check", description=__doc__.splitlines()[0])
    p.add_argument("--instrument", help='e.g. "NIFTY 24000 CE"')
    p.add_argument("--kind", choices=["option", "future"])
    p.add_argument("--side", choices=["buy", "sell"])
    p.add_argument("--entry", type=float, help="planned entry price per unit")
    p.add_argument("--quantity", type=int, help="units, not lots")
    p.add_argument("--stop-loss", type=float, dest="stop_loss", help="leave out if you have none")
    p.add_argument("--expiry", help="contract expiry, e.g. 2026-12-15 (optional)")
    p.add_argument("--lot-size", type=int, dest="lot_size", help="units per lot (optional)")
    p.add_argument("--open-positions", type=int, dest="open_positions", help="F&O positions you hold")
    p.add_argument(
        "--positions-file",
        type=Path,
        help="a Kite positions JSON; counts your open F&O positions from it",
    )
    p.add_argument("--data-dir", type=Path, help="where your rules and logs live (default ~/.tradeguard)")
    p.add_argument("--yes", action="store_true", help="skip the final confirmation question")
    return p.parse_args(argv)


def ask_missing(args: argparse.Namespace, ask: Callable[[str], str]) -> dict:
    """Ask for any trade detail not given as a flag. Optional ones can be left blank."""
    questions = {
        "instrument": ("Instrument (e.g. NIFTY 24000 CE): ", str, True),
        "kind": ("Option or future? ", lambda v: v.strip().lower(), True),
        "side": ("Buy or sell? ", lambda v: v.strip().lower(), True),
        "entry": ("Entry price: ", float, True),
        "quantity": ("Quantity in units (not lots): ", int, True),
        "stop_loss": ("Stop-loss price (blank for none): ", float, False),
    }
    trade = {f: getattr(args, f) for f in FIELDS}
    for field, (prompt, convert, required) in questions.items():
        while trade[field] is None:
            answer = ask(prompt).strip()
            if not answer and not required:
                break
            try:
                trade[field] = convert(answer) if answer else None
            except ValueError:
                print("  Please enter a number.")
    return trade


def render(result: dict) -> str:
    if "error" in result:
        return f"🚫 NOT CHECKED: {result['error']}"
    pct = result["risk_pct_of_capital"]
    lines = [
        f"{ICONS[result['verdict']]} {result['verdict'].upper()}",
        f"   Risk {result['risk']}"
        + ("" if pct is None else f" ({pct}% of capital)")
        + f" · max loss {result['max_loss']}",
        "",
    ]
    lines += [f"   {ICONS[r['level']]} {r['message']}" for r in result["rule_results"]]
    return "\n".join(lines)


def main(argv: list[str] | None = None, ask: Callable[[str], str] = input) -> int:
    args = parse_args(argv)
    data_dir = args.data_dir or Path(os.environ.get("TRADEGUARD_DATA_DIR", Path.home() / ".tradeguard"))
    tg = TradeGuard(data_dir=data_dir)
    trade = ask_missing(args, ask)
    open_positions = args.open_positions
    if open_positions is None and args.positions_file is not None:
        open_positions = count_open_fno_positions(load_positions(args.positions_file))
    result = tg.check(**trade, open_positions=open_positions)
    print()
    print(render(result))
    print()
    print(REMINDER)
    if "error" in result:
        return 2
    if not args.yes:
        answer = ask("Type 'I decide' to confirm the decision is yours: ").strip().lower()
        if answer != "i decide":
            print("Not confirmed. Nothing was placed: TradeGuard never places orders.")
            return 1
    print("Noted. TradeGuard has logged this check; it never places orders. Your call.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
