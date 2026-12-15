# TradeGuard

An AI trading copilot that checks a retail trader's planned trade against the trader's own risk rules, before they place it. It warns; the trader decides.

## Trades

**Trader**:
The one person who uses TradeGuard, sets the **Rule set** and makes every decision.
_Avoid_: User, client, customer

**Planned trade**:
A trade the **Trader** is thinking of placing and asks TradeGuard to check. It has not been placed.
_Avoid_: Order, signal, idea

**Closed trade**:
A trade the **Trader** has already exited, logged with its time and profit or loss.
_Avoid_: Past order, fill

**Stop-loss**:
The price at which the **Trader** says they will exit a **Planned trade** to cap the loss.
_Avoid_: SL (in docs), exit

## Rules and checks

**Rule set**:
The **Trader**'s own limits (capital, risk per trade, trades per day, daily loss limit, revenge window).
_Avoid_: Config, settings, profile

**Capital**:
The amount the **Trader** says they trade with; every percentage in a **Verdict** is a share of it.
_Avoid_: Balance, funds, margin

**Risk**:
What the **Trader** loses on a **Planned trade** if it hits its **Stop-loss**, or the whole premium for an option bought without one.
_Avoid_: Exposure, downside

**Maximum loss**:
The most the **Trader** can lose on a **Planned trade** in the worst case.
_Avoid_: Worst case, max drawdown

**Trade check**:
One run of a **Planned trade** against the **Rule set** and today's **Closed trades**, giving a **Verdict**.
_Avoid_: Analysis, evaluation, recommendation

**Rule result**:
The outcome of one rule inside a **Trade check**: which rule, its level, and the numbers behind it.
_Avoid_: Flag, alert (except in "revenge-trade alert")

**Verdict**:
The overall result of a **Trade check**: **OK**, **Warning** or **Breaks a rule**, the worst of its **Rule results**. It never blocks the trade.
_Avoid_: Recommendation, decision, signal, approval

**Revenge trade**:
A **Planned trade** made soon after a run of losing **Closed trades**, which the **Trader**'s **Rule set** treats as a warning sign.
_Avoid_: Tilt, emotional trade

**Check log**:
The record of every **Trade check**: the **Planned trade**, the **Verdict** and the time.
_Avoid_: Audit trail, history, journal
