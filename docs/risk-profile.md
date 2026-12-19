# Risk profile (the trader's rules file)

The risk profile is one small JSON file, `rules.json`, in the trader's data folder
(`~/.tradeguard/` unless `TRADEGUARD_DATA_DIR` says otherwise). It holds the trader's **own** limits.
TradeGuard checks planned trades against it and warns; it never blocks or places a trade.

The trader doesn't have to edit the file by hand: they tell Claude ("my capital is ₹2 lakh, risk at most 1.5% a
trade"), and the `update_rules` tool checks the values and writes the file. Hand edits work too.

- Example: [`examples/rules.example.json`](examples/rules.example.json)
- JSON Schema: [`risk-profile.schema.json`](risk-profile.schema.json)
- What each rule does with these values: [`rules.md`](rules.md)

## Example

```json
{
  "capital": 200000,
  "max_risk_per_trade_pct": 1.5,
  "max_trades_per_day": 3,
  "daily_loss_limit_pct": 4,
  "revenge_losses": 2,
  "revenge_window_minutes": 45,
  "max_open_positions": 2,
  "expiry_cutoff_minutes": 60,
  "max_exposure_multiple": null
}
```

## Fields and validation

| Field | Required | Type | Allowed range | Default |
|---|---|---|---|---|
| `capital` | yes (a ₹1,00,000 placeholder is used until set, and TradeGuard says so) | number, rupees | above 0 | — |
| `max_risk_per_trade_pct` | no | number, % of capital | above 0, at most 100 | 2 |
| `max_trades_per_day` | no | whole number | 1 or more | 3 |
| `daily_loss_limit_pct` | no | number, % of capital | above 0, at most 100 | 5 |
| `revenge_losses` | no | whole number | 1 or more | 2 |
| `revenge_window_minutes` | no | whole number, minutes | 0 or more | 30 |
| `max_open_positions` | no | whole number | 1 or more | 3 |
| `expiry_cutoff_minutes` | no | whole number, minutes | 0 or more | 60 |
| `max_exposure_multiple` | no | number, times capital, or `null` (off) | above 0 | off |

The rules engine (`RuleSet` in `tradeguard/engine.py`) does this validation; the schema documents the same ranges,
and `tests/test_risk_profile.py` checks the two agree.

## When the file is wrong

| Problem | What the trader sees |
|---|---|
| Not valid JSON | "Your rules file … isn't valid JSON (line N). Fix it, or delete it and set your rules again." |
| Not a JSON object | "Your rules file … must hold one JSON object of rule names." |
| A value out of range | "Your rules file … has a problem: max_trades_per_day must be a whole number, at least 1." |
| An unknown rule name sent to `update_rules` | "Unknown rule(s): … Rules are: …" |

While the file is broken, no trade is checked (the check returns the error), so a broken limit is never silently
ignored. Setting any rule through `update_rules` replaces the broken file.
