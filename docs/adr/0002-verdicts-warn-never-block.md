# Verdicts warn, they never block

Even when a planned trade breaks one of the trader's own rules, TradeGuard only says so and leaves the decision to the trader. A guardrail that blocked trades would be taking the decision away from the human, which goes against our compliance boundaries (human in the loop, no order control) and SEBI's direction on AI. It would also need order access, which we never take.

## Considered Options

- **Hard block** (refuse to "approve" a trade that breaks a rule): rejected for the reasons above, and because TradeGuard never approves anything; it only checks.
