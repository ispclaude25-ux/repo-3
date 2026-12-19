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
| `max_open_positions` | Most F&O positions open at once, including the new one | 3 | whole number, at least 1 |
| `expiry_cutoff_minutes` | Warn about buying an option this close to its expiry (15:30 IST on expiry day) | 60 | whole number, 0 or more |
| `max_exposure_multiple` | Warn when a futures contract's full value is more than this many times capital | off | a number above 0 |

## Rules (built and tested)

| Rule name | Checks | Settings used | Level when it fires |
|---|---|---|---|
| `futures_stop_loss` | A futures trade has a stop-loss | none | **Breaks a rule**: without one the loss has no limit |
| `option_stop_loss` | A bought option has a stop-loss | none | **Warning**: the whole premium is at risk |
| `max_risk_per_trade` | Risk = \|entry − stop-loss\| × quantity (or the premium) is within the limit | `capital`, `max_risk_per_trade_pct` | **Breaks a rule** if over |
| `max_trades_per_day` | Trades closed today are below the daily limit | `max_trades_per_day` | **Breaks a rule** at or over the limit |
| `daily_loss_limit` | Today's net loss has not reached the limit | `capital`, `daily_loss_limit_pct` | **Breaks a rule** at or over the limit |
| `revenge_trade` | The last N closed trades today were all losses, the latest within the window | `revenge_losses`, `revenge_window_minutes` | **Warning** (cool-off after N losses) |
| `max_open_positions` | F&O positions already open are below the limit. Only when the trader says how many they hold | `max_open_positions` | **Breaks a rule** at or over the limit |
| `expiry_impulse` | A bought option is not opened in the last minutes before it expires. Only when the expiry date is given | `expiry_cutoff_minutes` | **Warning** |
| `max_exposure` | A futures contract's full value against capital. Only once the trader sets a limit | `capital`, `max_exposure_multiple` | **Warning** if over |

"Max loss per trade" is `max_risk_per_trade`. "Cool-off after N consecutive losses" is `revenge_trade`.

Checks that refuse the trade outright, because the exchange would reject it or it can't be measured:
an option sell, a stock, a stop-loss on the wrong side of the entry, a quantity that isn't whole lots
(when `lot_size` is given), and a contract that has already expired.

Why `max_exposure` is off by default: `max_risk_per_trade` already limits each trade in rupees, and the right
leverage limit depends on the trader's broker and margin. It is there for traders who want one.

## Explanation templates

Each rule result explains the trader's own rule in rupees. These are the exact templates
(`tradeguard/engine.py`); `tests/test_wording.py` checks every message against [the compliance rules](compliance.md)
and fails if one reads as advice ("you should", "recommend", "buy now", a target, an offer to place an order).

| Rule | Message |
|---|---|
| `futures_stop_loss` | No stop-loss on a futures trade: the loss has no limit. |
| `option_stop_loss` | No stop-loss: the whole premium of ₹{premium} is at risk. |
| `max_risk_per_trade` | Risk ₹{risk} ({pct}% of capital) is over / within your limit of ₹{limit} ({limit_pct}%). |
| `max_trades_per_day` | You have closed {n} trade(s) today; your limit is {limit} a day. |
| `daily_loss_limit` | Net result today is ₹{net}; your daily loss limit is ₹{limit} ({pct}%). |
| `revenge_trade` | Your last {n} trades today were losses, the latest {m} min ago. A new trade this soon can be a revenge trade. |
| `max_open_positions` | You have {n} open F&O position(s); your limit is {limit}. |
| `expiry_impulse` | This option expires in {m} min. Buying in the last {cutoff} min before expiry goes against your expiry-impulse rule. |
| `max_exposure` | Contract value ₹{value} is {x}× your capital; your limit is {limit}× (₹{limit_rupees}). |

None of them suggests another trade, a strike, a size or a price: the trader decides what to do.

## What no rule will ever do

- Suggest buying or selling anything, or a price to trade at.
- Place, change or cancel an order.
- Stop the trader from placing a trade. The trader always makes the final call.
