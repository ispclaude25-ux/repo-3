# Risk-rule catalogue

Every rule TradeGuard checks: what it is called, which settings it takes, its default, and what level it gives.
The trader sets the values (`update_rules`); TradeGuard only reminds. No rule ever blocks a trade
([ADR 0002](adr/0002-verdicts-warn-never-block.md)), and every number comes from the rules engine
([ADR 0003](adr/0003-rules-engine-owns-every-number.md)).

Levels: **OK**, **Warning**, **Breaks a rule**. The verdict is the worst level among the rule results.

## Settings (the Rule set)

| Setting | Meaning | Default | Allowed values |
|---|---|---|---|
| `capital` | Trading capital in rupees; percentages below are of this | none, the trader must set it | a number above 0 |
| `max_risk_per_trade_pct` | Most a single trade may risk, as % of capital | 2 | above 0, at most 100 |
| `max_trades_per_day` | Most trades the trader closes in one IST calendar day | 3 | whole number, at least 1 |
| `daily_loss_limit_pct` | Net loss for the day at which trading should stop, as % of capital | 5 | above 0, at most 100 |
| `revenge_losses` | How many losses in a row count as a losing run | 2 | whole number, at least 1 |
| `revenge_window_minutes` | How long after the last loss a new trade counts as a revenge trade | 30 | whole number, 0 or more |

## Rules in v1 (built and tested)

| Rule name | Checks | Settings used | Level when it fires |
|---|---|---|---|
| `futures_stop_loss` | A futures trade has a stop-loss | none | **Breaks a rule**: without one the loss has no limit |
| `option_stop_loss` | A bought option has a stop-loss | none | **Warning**: the whole premium is at risk |
| `max_risk_per_trade` | Risk = \|entry − stop-loss\| × quantity (or the premium) is within the limit | `capital`, `max_risk_per_trade_pct` | **Breaks a rule** if over |
| `max_trades_per_day` | Trades closed today are below the daily limit | `max_trades_per_day` | **Breaks a rule** at or over the limit |
| `daily_loss_limit` | Today's net loss has not reached the limit | `capital`, `daily_loss_limit_pct` | **Breaks a rule** at or over the limit |
| `revenge_trade` | The last N closed trades today were all losses, the latest within the window | `revenge_losses`, `revenge_window_minutes` | **Warning** (cool-off after N losses) |

"Max loss per trade" from the issue is `max_risk_per_trade`. "Cool-off after N consecutive losses" is `revenge_trade`.

## Planned rules (not built yet)

| Rule name | Checks | New setting | Proposed default | Level | Tracked in |
|---|---|---|---|---|---|
| `max_open_positions` | Open F&O positions, including this one, stay within the limit | `max_open_positions` | 3 | **Breaks a rule** if over | #14 |
| `expiry_impulse` | The trade is not opened in the last minutes before the contract expires (15:30 IST on expiry day) | `expiry_cutoff_minutes` | 60 | **Warning** | #14 |
| `max_position_size` | Lots in this trade stay within a cap, separate from rupee risk | `max_lots_per_trade` | none (off until set) | **Warning** | later |

Why `max_position_size` is off by default: `max_risk_per_trade` already limits size in rupees, and a fixed lot cap
only helps traders who want one. It stays in the backlog until a pilot trader asks for it.

## What no rule will ever do

- Suggest buying or selling anything, or a price to trade at.
- Place, change or cancel an order.
- Stop the trader from placing a trade. The trader always makes the final call.
