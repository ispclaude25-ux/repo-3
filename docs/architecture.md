# Architecture

TradeGuard sits between the trader and their decision. It reads, checks and explains. **There is no path from
TradeGuard to an order**: no tool places, modifies or cancels an order, and Kite is only ever used read-only.

```mermaid
flowchart LR
    T([Trader]) -- "planned trade, in words" --> C["Claude<br/>(explanation layer)"]
    C -- "check_planned_trade" --> S["TradeGuard MCP server<br/>tradeguard/server.py"]
    S --> E["Rules engine<br/>tradeguard/engine.py<br/>(owns every number)"]
    P[("Risk profile<br/>rules.json")] --> E
    L[("Closed trades +<br/>check log<br/>SQLite")] --> E
    E -- "verdict + rule results" --> S
    S --> C
    C -- "plain-language verdict<br/>+ 'you decide'" --> T
    K["Kite MCP (Zerodha)<br/>READ-ONLY: holdings,<br/>positions, margins"] -. "account data (planned)" .-> C
    T == "places the order<br/>themselves, in their<br/>broker app" ==> B[(Broker / exchange)]

    classDef none fill:#fff,stroke:#c00,stroke-dasharray: 4 4,color:#c00;
    X["No order tool exists<br/>(no place / modify / cancel)"]:::none
    S -.-x X
```

| Part | What it does | What it can't do |
|---|---|---|
| Risk profile (`rules.json`) | Holds the trader's own limits ([risk-profile.md](risk-profile.md)) | — |
| Rules engine (`engine.py`) | Works out risk, % of capital and every rule level | Call out to anything; it's pure functions |
| Service + MCP server | Loads and saves data, exposes 5 tools: `check_planned_trade`, `get_rules`, `update_rules`, `log_closed_trade`, `show_check_log` | Place, modify or cancel orders (no such tool) |
| Claude (explanation layer) | Turns the verdict into plain language; follows the server instructions (no tips, no orders, "you decide") | Change a number: it must use the engine's |
| Kite MCP | Supplies holdings, positions and margins so the trader doesn't type them (#16, #17, planned) | Trade: TradeGuard only uses its read tools |
| Trader | Decides, and places the order in their own broker app | — |

`tests/test_server.py` lists the server's tools and fails if one of them could place an order.
