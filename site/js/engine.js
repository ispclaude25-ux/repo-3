// The TradeGuard rules engine, ported line for line from tradeguard/engine.py and the
// verdict view in tradeguard/service.py, so the website sandbox gives the same answers.
// tests/test_site_engine.py runs both on every sample trade and fails if they differ.

export const LEVELS = ["OK", "Warning", "Breaks a rule"];
export const DEFAULT_CAPITAL = 100000;
export const DEFAULT_RULES = {
  capital: DEFAULT_CAPITAL,
  max_risk_per_trade_pct: 2.0,
  max_trades_per_day: 3,
  daily_loss_limit_pct: 5.0,
  revenge_losses: 2,
  revenge_window_minutes: 30,
};
export const REMINDER =
  "This is a check against your own rules, not advice. " +
  "TradeGuard never recommends trades or places orders: you decide.";

const IST_MS = 330 * 60 * 1000;
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isWhole = (v) => isNum(v) && Number.isInteger(v);

// Python's round() on floats is close enough to toFixed for paise; parity is checked by the tests.
const paise = (x) => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100;
// Print a number the way Python prints a float (2.0, 3.5) so messages match word for word.
const pyFloat = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

export function rupees(amount) {
  amount = paise(amount);
  const sign = amount < 0 ? "-" : "";
  let [whole, p] = Math.abs(amount).toFixed(2).split(".");
  let head = whole.slice(0, -3);
  const tail = whole.slice(-3);
  const groups = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  const text = groups.length ? [...groups, tail].join(",") : tail;
  return `${sign}₹${text}` + (p === "00" ? "" : `.${p}`);
}

const pct = (amount, capital) => paise((amount / capital) * 100);

function validateRules(r) {
  if (!isNum(r.capital) || r.capital <= 0) throw new Error("Capital must be a number more than zero.");
  for (const k of ["max_risk_per_trade_pct", "daily_loss_limit_pct"])
    if (!isNum(r[k]) || !(r[k] > 0 && r[k] <= 100))
      throw new Error(`${k} must be more than 0 and at most 100 (a percentage).`);
  for (const k of ["max_trades_per_day", "revenge_losses"])
    if (!isWhole(r[k]) || r[k] < 1) throw new Error(`${k} must be a whole number, at least 1.`);
  if (!isWhole(r.revenge_window_minutes) || r.revenge_window_minutes < 0)
    throw new Error("revenge_window_minutes must be a whole number of minutes, 0 or more.");
}

function validate(t) {
  if (!["option", "future"].includes(t.kind))
    throw new Error(`Kind must be one of option, future (got '${t.kind}'). Stocks aren't supported in v1.`);
  if (!["buy", "sell"].includes(t.side)) throw new Error(`Side must be buy or sell (got '${t.side}').`);
  if (t.kind === "option" && t.side === "sell") throw new Error("Option selling is not supported in TradeGuard v1.");
  if (!isWhole(t.quantity) || t.quantity <= 0)
    throw new Error(`Quantity must be a whole number of units above zero (got ${t.quantity}).`);
  if (!isNum(t.entry) || t.entry <= 0) throw new Error(`Entry price must be above zero (got ${t.entry}).`);
  if (t.stop_loss == null) return;
  if (!isNum(t.stop_loss) || t.stop_loss < 0) throw new Error(`The stop-loss can't be negative (got ${t.stop_loss}).`);
  if (t.side === "buy" && t.stop_loss >= t.entry)
    throw new Error(`For a buy, the stop-loss (${t.stop_loss}) must be below the entry (${t.entry}).`);
  if (t.side === "sell" && t.stop_loss <= t.entry)
    throw new Error(`For a sell, the stop-loss (${t.stop_loss}) must be above the entry (${t.entry}).`);
}

function stopLossCheck(t) {
  if (t.stop_loss != null) {
    const risk = paise(Math.abs(t.entry - t.stop_loss) * t.quantity);
    const maxLoss = t.kind === "option" ? paise(t.entry * t.quantity) : risk;
    return [risk, maxLoss, []];
  }
  if (t.kind === "option") {
    const premium = paise(t.entry * t.quantity);
    return [premium, premium, [{ rule: "option_stop_loss", level: "Warning",
      message: `No stop-loss: the whole premium of ${rupees(premium)} is at risk.` }]];
  }
  return [null, null, [{ rule: "futures_stop_loss", level: "Breaks a rule",
    message: "No stop-loss on a futures trade: the loss has no limit." }]];
}

const istDay = (ms) => new Date(ms + IST_MS).toISOString().slice(0, 10);

export function checkTrade(rules, trade, closedTrades, now) {
  validateRules(rules);
  validate(trade);
  const [risk, maxLoss, results] = stopLossCheck(trade);
  if (risk != null) {
    const limit = paise((rules.capital * rules.max_risk_per_trade_pct) / 100);
    const over = risk > limit;
    results.push({ rule: "max_risk_per_trade", level: over ? "Breaks a rule" : "OK",
      message: `Risk ${rupees(risk)} (${pyFloat(pct(risk, rules.capital))}% of capital) is ` +
        `${over ? "over" : "within"} your limit of ${rupees(limit)} (${pyFloat(rules.max_risk_per_trade_pct)}%).` });
  }
  const nowMs = now.getTime();
  const today = closedTrades
    .filter((c) => istDay(c.closed_at.getTime()) === istDay(nowMs) && c.closed_at.getTime() <= nowMs)
    .sort((a, b) => a.closed_at - b.closed_at);

  const count = today.length;
  results.push({ rule: "max_trades_per_day", level: count >= rules.max_trades_per_day ? "Breaks a rule" : "OK",
    message: `You have closed ${count} trade(s) today; your limit is ${rules.max_trades_per_day} a day.` });

  const net = paise(today.reduce((s, c) => s + c.pnl, 0));
  const lossLimit = paise((rules.capital * rules.daily_loss_limit_pct) / 100);
  results.push({ rule: "daily_loss_limit", level: -net >= lossLimit ? "Breaks a rule" : "OK",
    message: `Net result today is ${rupees(net)}; your daily loss limit is ` +
      `${rupees(lossLimit)} (${pyFloat(rules.daily_loss_limit_pct)}%).` });

  const run = today.slice(-rules.revenge_losses);
  let revenge = { rule: "revenge_trade", level: "OK", message: "No losing run just before this trade." };
  if (run.length === rules.revenge_losses && run.every((c) => c.pnl < 0)) {
    const minutes = (nowMs - run[run.length - 1].closed_at.getTime()) / 60000;
    if (minutes <= rules.revenge_window_minutes)
      revenge = { rule: "revenge_trade", level: "Warning",
        message: `Your last ${run.length} trades today were losses, the latest ${Math.trunc(minutes)} min ago. ` +
          "A new trade this soon can be a revenge trade." };
  }
  results.push(revenge);

  const level = results.reduce((w, r) => (LEVELS.indexOf(r.level) > LEVELS.indexOf(w) ? r.level : w), "OK");
  return { level, risk, risk_pct: risk == null ? null : pct(risk, rules.capital), max_loss: maxLoss, results };
}

// The same shape as TradeGuard.check() returns to Claude.
export function check(rules, trade, closedTrades, now) {
  const t = { ...trade, kind: String(trade.kind).trim().toLowerCase(), side: String(trade.side).trim().toLowerCase(),
    stop_loss: trade.stop_loss ?? null };
  const planned = { instrument: t.instrument, kind: t.kind, side: t.side, entry: t.entry, quantity: t.quantity, stop_loss: t.stop_loss };
  try {
    const v = checkTrade(rules, t, closedTrades, now);
    return { planned_trade: planned, verdict: v.level,
      risk: v.risk == null ? "unknown (no stop-loss)" : rupees(v.risk),
      risk_pct_of_capital: v.risk_pct,
      max_loss: v.max_loss == null ? "unlimited" : rupees(v.max_loss),
      rule_results: v.results, reminder: REMINDER };
  } catch (err) {
    return { planned_trade: planned, error: err.message };
  }
}
