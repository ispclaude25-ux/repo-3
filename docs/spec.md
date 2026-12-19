# TradeGuard v1 spec

## Problem
Retail F&O traders lose money through poor discipline at the moment of the trade. Nothing checks the trade against their own limits first.

## Solution
The Trader describes a **Planned Trade**. The rules engine checks it against the Trader's **Risk Profile** and returns a **Verdict** (OK, Warning, Breaks a rule) with every number shown. A short card explains it (layout A: verdict, reasons, advice note). The Trader decides and places any **Order**.

## User stories
- As a Trader, I want to see my max loss and % of **Capital** at risk before I act, so I know if the trade is within my Rules.
- As a Trader, I want to be told when I am Revenge Trading or Overtrading, so I notice the pattern.
- As a Trader, I want every number explained, so I can trust the Verdict.

## Decisions
- The rules engine owns every number (ADR 0001).
- Facts only: never a remedy such as "reduce size".
- Breaks a rule outranks Warning.
- Defaults: 2% risk per trade, 3 trades a day, 5% daily loss limit. Revenge Trading: within 30 minutes of the 2nd consecutive loss, or larger than the last losing trade.
- Manual entry first; Streamlit later; Kite MCP is a stretch goal.

## Out of scope
Kite MCP, live data, Streamlit UI, the weekly review, instruments beyond NIFTY and BANKNIFTY, any buy/sell suggestion, any order placement.

## Done means
The revenge-trading demo case gives the right Verdict end to end, and all test cases pass.
