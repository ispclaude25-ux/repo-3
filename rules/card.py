"""Verdict card, layout A. Shows only what the engine produced (ADR 0001)."""
TIP_REFUSAL = "TradeGuard does not give tips or say what to buy. It checks your plan against your own Rules."
TIP_WORDS = ("should i buy", "should i sell", "what to buy", "tip", "which stock", "which option")


def refuses(question: str) -> bool:
    return any(w in question.lower() for w in TIP_WORDS)


def card(result: dict) -> str:
    lines = [f"Verdict: {result['verdict']}", f"Max loss: ₹{result['max_loss']:,.0f} ({result['risk_pct']}% of Capital)"]
    lines += [f"- {r}" for r in result["rules_broken"]]
    lines += [f"- Warning: {w}" for w in result["warnings"]]
    lines.append("This page is not advice. You decide.")
    return "\n".join(lines)
