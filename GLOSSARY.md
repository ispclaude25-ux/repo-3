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

**Capital**:
The Trader's own funds in the account at check time, not including borrowed margin. The denominator for "% at risk".
_Avoid_: Balance, portfolio value

**Audit Log**:
The record of every check: the Planned Trade, the Risk Profile in force, the Capital used, the Verdict, every number produced, and the time.
_Avoid_: History, journal (the Journal is the Trader's own notes)

## Behaviour patterns

**Revenge Trading**:
A new Planned Trade made within 30 minutes of the second consecutive loss, or larger than the previous losing trade. Both thresholds are set in the Risk Profile.
_Avoid_: Tilt, chasing

**Overtrading**:
Making more Planned Trades in a day than the Trader's own Rules allow.
_Avoid_: Churning

**Expiry Impulse**:
A Planned Trade buying options close to expiry without a stated reason.
_Avoid_: Lottery trade
