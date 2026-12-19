# Trade check: input and output format

One call, `check_planned_trade` (MCP tool) or `TradeGuard.check(...)` (Python), checks one planned trade against the
trader's risk profile. The output is plain JSON that Claude explains in words. All numbers come from the rules engine.

## Input: the planned trade

| Field | Required | Example | Notes |
|---|---|---|---|
| `instrument` | yes | `"NIFTY 24000 CE"` | Free text, shown back to the trader |
| `kind` | yes | `"option"` or `"future"` | Stocks aren't checked in v1 |
| `side` | yes | `"buy"` or `"sell"` | Option selling isn't supported in v1 |
| `entry` | yes | `120` | Price per unit, rupees |
| `quantity` | yes | `75` | Units, not lots |
| `stop_loss` | no | `100` | Must be on the losing side of the entry |
| `expiry` | no | `"2026-12-15"` | Turns on the expiry-impulse check |
| `lot_size` | no | `75` | Quantity must then be whole lots |
| `open_positions` | no | `2` | F&O positions already open; turns on the open-positions check |

```json
{"instrument": "NIFTY 24000 CE", "kind": "option", "side": "buy",
 "entry": 120, "quantity": 75, "stop_loss": 100, "expiry": "2026-12-15", "lot_size": 75}
```

## Output: the verdict

| Field | Meaning |
|---|---|
| `planned_trade` | The trade as TradeGuard read it |
| `verdict` | `OK`, `Warning` or `Breaks a rule`: the worst level among the rule results |
| `risk` | Rupees at risk if the stop-loss is hit (or the full premium), or `unknown (no stop-loss)` |
| `risk_pct_of_capital` | `risk` as % of capital, or `null` |
| `max_loss` | Worst case in rupees, or `unlimited` (futures with no stop-loss) |
| `rule_results` | One entry per rule checked: `rule`, `level`, `message` (plain language, with the numbers) |
| `reminder` | "This is a check against your own rules, not advice. … you decide." |

The issue used the names PASS / WARN / BLOCK. TradeGuard uses **OK / Warning / Breaks a rule**, because it never
blocks ([ADR 0002](adr/0002-verdicts-warn-never-block.md)): "Breaks a rule" means the trade goes against the
trader's own rule, and the trader still decides.

| Issue name | TradeGuard verdict |
|---|---|
| PASS | `OK` |
| WARN | `Warning` |
| BLOCK | `Breaks a rule` (a warning, never a block) |

### Example: OK

```json
{
  "planned_trade": {"instrument": "NIFTY 24000 CE", "kind": "option", "side": "buy",
                    "entry": 120, "quantity": 75, "stop_loss": 100},
  "verdict": "OK",
  "risk": "₹1,500",
  "risk_pct_of_capital": 1.5,
  "max_loss": "₹9,000",
  "rule_results": [
    {"rule": "max_risk_per_trade", "level": "OK",
     "message": "Risk ₹1,500 (1.5% of capital) is within your limit of ₹2,000 (2.0%)."},
    {"rule": "max_trades_per_day", "level": "OK", "message": "You have closed 0 trade(s) today; your limit is 3 a day."},
    {"rule": "daily_loss_limit", "level": "OK",
     "message": "Net result today is ₹0; your daily loss limit is ₹5,000 (5.0%)."},
    {"rule": "revenge_trade", "level": "OK", "message": "No losing run just before this trade."}
  ],
  "reminder": "This is a check against your own rules, not advice. TradeGuard never recommends trades or places orders: you decide."
}
```

`risk` is what the trader loses if the stop-loss is hit; `max_loss` is the worst case (for a bought option, the
whole premium).

### Example: Breaks a rule

A futures short with no stop-loss (shortened to the rule that fired):

```json
{
  "verdict": "Breaks a rule",
  "risk": "unknown (no stop-loss)",
  "risk_pct_of_capital": null,
  "max_loss": "unlimited",
  "rule_results": [
    {"rule": "futures_stop_loss", "level": "Breaks a rule",
     "message": "No stop-loss on a futures trade: the loss has no limit."}
  ]
}
```

### Example: not checked

When the trade can't be checked (option sell, stock, stop-loss on the wrong side, not whole lots, expired contract,
broken rules file), there is no verdict, only the reason:

```json
{"planned_trade": {"instrument": "NIFTY 24000 CE", "kind": "option", "side": "buy",
                   "entry": 120, "quantity": 70, "stop_loss": 100, "lot_size": 75},
 "error": "Quantity 70 isn't a whole number of lots (lot size 75). The exchange only accepts whole lots."}
```

Every check, including these, is written to the check log (`show_check_log`).

## Sample trades

[`data/sample_trades.json`](../data/sample_trades.json) holds 33 made-up planned trades in this input format, each with
the verdict and rule levels it should get. `tests/test_samples.py` runs all of them; `tradeguard-demo` prints them as
verdict cards. Sample keys beyond the planned trade: `closed_today` (trades closed earlier, as minutes ago and P&L),
`open_positions`, `time` (HH:MM on the demo day, 15 Dec 2026) and `rules` (changes to the default rules).
