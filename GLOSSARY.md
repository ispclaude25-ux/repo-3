# TradeGuard

A guardrail that checks a retail trader's planned F&O trade against the trader's own risk rules before they act. It never recommends trades and never places orders.

## Language

**Trader**:
The one person who decides. Only the Trader places an Order.
_Avoid_: User, client, customer

**Planned Trade**:
A trade the Trader describes to TradeGuard before acting on it.
_Avoid_: Trade idea, signal, tip, call

**Order**:
An instruction actually sent to the broker. Only the Trader sends one; TradeGuard never touches it.
_Avoid_: Trade (when you mean the real instruction)

**Risk Profile**:
The Trader's full set of Rules.
_Avoid_: Config, settings, limits

**Rule**:
One limit the Trader set inside their Risk Profile, for example maximum risk per trade.
_Avoid_: Limit, constraint, guideline

**Verdict**:
The outcome of checking a Planned Trade: OK, Warning or Breaks a rule. Decided by code; the AI only explains it.
_Avoid_: Result, recommendation, advice

**Breaks a rule**:
A Verdict meaning the Planned Trade breaches one or more Rules.
_Avoid_: Fail, rejected, blocked

**Warning**:
A Verdict meaning a risky behaviour pattern was detected, with no Rule breached.
_Avoid_: Alert, caution

## Behaviour patterns

**Revenge Trading**:
A new Planned Trade made soon after consecutive losses, or larger than the previous losing trade.
_Avoid_: Tilt, chasing

**Overtrading**:
Making more Planned Trades in a day than the Trader's own Rules allow.
_Avoid_: Churning

**Expiry Impulse**:
A Planned Trade buying options close to expiry without a stated reason.
_Avoid_: Lottery trade
