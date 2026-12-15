"""The MCP layer is thin: we only check which tools it exposes to Claude."""
import asyncio

from tradeguard import server


def tool_names():
    return {t.name for t in asyncio.run(server.mcp.list_tools())}


def test_server_exposes_the_check_tool():
    assert "check_planned_trade" in tool_names()


def test_server_exposes_the_rule_set_tools():
    assert {"get_rules", "update_rules"} <= tool_names()


def test_server_exposes_the_closed_trade_tool():
    assert "log_closed_trade" in tool_names()


def test_the_server_exposes_exactly_the_agreed_tools_and_none_can_touch_orders():
    tools = asyncio.run(server.mcp.list_tools())
    assert {t.name for t in tools} == {
        "check_planned_trade", "get_rules", "update_rules", "log_closed_trade", "show_check_log"}
    for t in tools:
        for word in ("place_order", "modify_order", "cancel_order", "order_id"):
            assert word not in t.name
            assert word not in str(t.input_schema)


def test_the_instructions_forbid_recommendations_and_orders():
    text = server.INSTRUCTIONS.lower()
    assert "never recommend" in text
    assert "cannot place, modify or cancel orders" in text
