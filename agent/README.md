# agent/

Agent prompts and tool wiring: the Claude system prompt, the read-only Kite MCP connection, and the code that passes trade checks to the rules engine.

The agent must never be given a tool that places, modifies or cancels orders. See [docs/compliance.md](../docs/compliance.md).
