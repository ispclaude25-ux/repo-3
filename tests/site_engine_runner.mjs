// Runs the website's JavaScript rules engine on cases read from stdin and prints the results.
// Used by tests/test_site_engine.py to check that the sandbox matches the Python engine.
import { check, DEFAULT_RULES } from "../site/js/engine.js";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const { now, cases } = JSON.parse(input);
const nowDate = new Date(now);
const out = cases.map((c) =>
  check(
    { ...DEFAULT_RULES, ...(c.rules || {}) },
    c.planned_trade,
    c.closed_today.map((t) => ({ closed_at: new Date(nowDate - t.minutes_ago * 60000), pnl: t.pnl })),
    nowDate,
  ),
);
process.stdout.write(JSON.stringify(out));
