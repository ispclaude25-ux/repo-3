# Kite (Zerodha) account data: read-only

TradeGuard can use the trader's own Zerodha positions so they don't have to type how many F&O positions are open.
It only ever **reads**. No TradeGuard code can place, modify or cancel an order (`tests/test_no_order_path.py`).

## What's built (#17)

`tradeguard/kite.py` reads a Kite positions payload (Kite MCP's positions tool, or a saved Kite Connect
`/portfolio/positions` JSON):

- `count_open_fno_positions(payload)`: open NFO/BFO positions, which feeds the `max_open_positions` rule
- `realised_fno_pnl(payload)`: today's realised F&O P&L
- `load_positions()` with no path returns made-up sample data (`tradeguard/sample_positions.json`), for offline demos

From the terminal: `tradeguard-check --positions-file positions.json ...` counts open positions from the file.

## Connecting the real account (#16): needs a team member with a Zerodha account

1. In Claude Desktop, add Zerodha's Kite MCP server (see Zerodha's Kite MCP page) next to TradeGuard.
2. Log in through the link it gives. The login happens in the browser at Zerodha, so no password or API key goes in this
   repo or in chat.
3. Use only its read tools (profile, holdings, positions, margins). In Claude Desktop, switch off any order tool it lists.
4. Ask Claude: "check my planned trade, and use my Kite positions for open positions". Claude reads the positions and
   passes the count to `check_planned_trade`.

Still to do by a human: steps 1–4 with a real account, and a screenshot for the expo. If an API key is ever needed,
keep it in `.env` (git-ignored), never in the repo.
