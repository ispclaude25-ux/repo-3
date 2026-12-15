# Retro: first pass through the Matt Pocock flow

**Review (ticket 01 vs spec):** the engine matches the spec: three Rules, numbers only from the engine, ValueError on bad input. Review of 02 and 03 found one real bug: the card footer said "This page is advice", the opposite of what compliance needs. Fixed to "not advice" in the ticket, prototype and code.

**What to do differently**
- Add a test that fails if the card ever lacks "not advice".
- Ask the Trader's real thresholds for Revenge Trading before tuning them. Overtrading currently warns on the last allowed trade only (a shortcut).
- Update `docs/compliance.md` with the advice-line answers from the grilling.
- Pick the verdict-card layout (A is the default).
- Roast Room: first ask 20 named traders for ₹299 by 2026-12-25.
