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
