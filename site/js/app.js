// Page logic: views, the sandbox, the example run, the team page and the QR code.
import { check, DEFAULT_RULES, LEVELS } from "./engine.js";
import qrcode from "../vendor/qrcode.mjs";
import { startScene } from "./scene.js";
import { currentUser, saveRules, loadRules } from "./auth.js";

const C = window.TRADEGUARD_CONFIG || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DEMO_NOW = new Date("2026-12-15T11:00:00+05:30");

// ---- Static content --------------------------------------------------------
const DOES = [
  ["Checks every order", "Market hours, price band, margin, lot size, expiry and your own limits."],
  ["Explains in rupees", "Charges, the break-even move and the loss if your stop is hit."],
  ["Watches behaviour", "Flags revenge trades and trading inside your cool-down after a loss."],
  ["Suggests a safe size", "The largest quantity within your limits and free margin."],
  ["Reviews the week", "A weekly review reads your last five sessions and names the costliest habit."],
  ["You stay in charge", "It only warns. No tips, and no orders placed for you."],
];
const WORDS = [
  ["F&O", "Futures and options: contracts that let you bet on a price with borrowed size. Small moves can mean big losses."],
  ["Stop-loss", "The price at which you promise to get out if the trade goes against you. It caps the loss."],
  ["Risk per trade", "How much you lose if the stop-loss is hit. TradeGuard shows it in rupees and as % of your capital."],
  ["Revenge trade", "Jumping back in right after losses to win the money back. It usually makes the day worse."],
];
const LIMITS = [
  ["Futures and option buying only", "No option selling, no shares, no commodities yet."],
  ["It only knows what you tell it", "It doesn't read your broker account, so a trade you forget to log isn't counted."],
  ["The agent doesn't check margin or charges yet", "Margin, brokerage, STT, price bands and the F&O ban list are in the browser prototype, on sample data, but not yet in the tested agent."],
  ["Simple behaviour rules", "Revenge trading is spotted from losses in a row and time only. It can miss other bad habits, or flag a planned trade as revenge."],
  ["Not checked by a SEBI expert", "Rules and wording still need a review by someone who knows SEBI's rules before real use."],
];
const CONTROLS = [
  ["Never places orders", "It has no tool to place, change or cancel an order. You trade in your own broker app."],
  ["Never gives tips", "It refuses to suggest what to buy or sell, a strike, a quantity or a price."],
  ["Warns, never blocks", "You always have the last word. It shows the risk; it doesn't take the choice away."],
  ["Code does the maths", "Every number comes from the tested rules engine, never from the AI's own arithmetic."],
  ["Everything is logged", "Every check, even a refused one, is saved to a log you can read back."],
  ["Your data stays with you", "Rules and trades are saved on your own computer, not on our servers."],
];

// ---- Views -----------------------------------------------------------------
const VIEWS = ["home", "how", "demo", "trust", "team"];
let scene = null;
function route() {
  const name = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  for (const v of VIEWS) $(`v-${v}`).classList.toggle("on", v === name);
  document.querySelectorAll(".links a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#${name}`));
  if (a11yTitle[name]) document.title = `TradeGuard · ${a11yTitle[name]}`; else document.title = "TradeGuard";
  if (scene) name === "home" ? scene.resume() : scene.pause();
  if (name === "home") paintSky();
  if (name !== "demo") $("walk")?.pause?.();
  const frame = $("proto");
  if (name === "demo" && frame && !frame.src) frame.src = frame.dataset.src;
  scrollTo({ top: 0, behavior: "instant" });
}
const a11yTitle = { how: "How it works", demo: "Try it", trust: "Trust", team: "Team" };

// ---- Starry sky with a green planet rim behind the hero (painted once per size) ----
function paintSky() {
  const c = $("sky"); if (!c) return;
  const g = c.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
  const w = c.clientWidth, h = c.clientHeight;
  c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0, n = Math.round((w * h) / 6000); i < n; i++) {
    g.globalAlpha = 0.15 + rnd() * 0.6; g.fillStyle = "#fff";
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 1 + 0.2, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  const narrow = w < 900, R = narrow ? w * 1.3 : Math.max(w * 0.66, 760), cx = w / 2, cy = (narrow ? 60 : 110) + R;
  const rim = g.createRadialGradient(cx, cy, R * 0.94, cx, cy, R * 1.1);
  [[0, "rgba(0,0,0,0)"], [0.35, "rgba(10,60,26,.28)"], [0.62, "rgba(89,205,95,.5)"], [0.7, "rgba(160,235,168,.55)"], [0.8, "rgba(89,205,95,.22)"], [1, "rgba(0,0,0,0)"]]
    .forEach(([o, k]) => rim.addColorStop(o, k));
  g.fillStyle = "#000"; g.beginPath(); g.arc(cx, cy, R * 0.975, 0, 7); g.fill();
  g.fillStyle = rim; g.beginPath(); g.arc(cx, cy, R * 1.1, 0, 7); g.arc(cx, cy, R * 0.94, 0, 7, true); g.fill();
  const fade = g.createLinearGradient(0, h * 0.55, 0, h);
  fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "#000");
  g.fillStyle = fade; g.fillRect(0, h * 0.55, w, h * 0.45);
}

// ---- 3D tilt on cards ------------------------------------------------------
function tilt(el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.classList.add("tilt");
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(800px) rotateX(${-y * 4}deg) rotateY(${x * 5}deg)`;
  });
  el.addEventListener("pointerleave", () => (el.style.transform = ""));
}

// ---- Sandbox ---------------------------------------------------------------
const RULE_FIELDS = [
  ["capital", "Capital (₹)", 1000],
  ["max_risk_per_trade_pct", "Max risk per trade (%)", 0.1],
  ["daily_loss_limit_pct", "Daily loss limit (%)", 0.1],
  ["max_trades_per_day", "Max trades a day", 1],
  ["revenge_losses", "Losses in a row = revenge", 1],
  ["revenge_window_minutes", "Revenge window (min)", 1],
];
const state = { kind: "option", side: "buy", closed: [], rules: { ...DEFAULT_RULES }, decisions: [] };
let samples = [];

function seg(id, key) {
  const box = $(id);
  const paint = () => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === state[key]));
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    state[key] = b.dataset.v; paint(); render();
  });
  return paint;
}
let paintKind, paintSide;

function loadSample(s) {
  const t = s.planned_trade;
  $("f-inst").value = t.instrument; $("f-entry").value = t.entry; $("f-qty").value = t.quantity;
  $("f-sl").value = t.stop_loss ?? "";
  state.kind = t.kind; state.side = t.side; paintKind(); paintSide();
  state.closed = s.closed_today.map((c) => ({ ...c }));
  $("story").textContent = s.story;
  document.querySelectorAll("#scen button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.n === s.name));
  drawClosed(); render();
}

function drawClosed() {
  $("closed").innerHTML = state.closed.map((c, i) => `
    <div class="crow">
      <label>Closed (min ago)<input type="number" id="c-min-${i}" min="0" step="1" value="${esc(c.minutes_ago)}"></label>
      <label>Profit / loss (₹)<input type="number" id="c-pnl-${i}" step="1" value="${esc(c.pnl)}"></label>
      <button type="button" data-del="${i}" aria-label="Remove this closed trade" style="align-self:end">✕</button>
    </div>`).join("") || `<p class="clock" style="margin:0 0 8px">None yet today.</p>`;
}

function drawRules() {
  $("rules").innerHTML = RULE_FIELDS.map(([k, label, step]) =>
    `<label>${label}<input type="number" id="r-${k}" step="${step}" value="${esc(state.rules[k])}"></label>`).join("");
}

const num = (v) => (v === "" || v == null ? null : Number(v));
const svg = (d) => `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON = { OK: svg("m3 7.5 2.6 2.5L11 4"), Warning: svg("M7 3v5M7 11v.01"), "Breaks a rule": svg("m4 4 6 6M10 4l-6 6") };
const TITLE = { option_stop_loss: "Stop-loss", futures_stop_loss: "Stop-loss", max_risk_per_trade: "Risk per trade",
  max_trades_per_day: "Trades today", daily_loss_limit: "Daily loss limit", revenge_trade: "Revenge-trade pattern" };

function card(result, { live }) {
  if (result.error) {
    return `<div class="vhead"><span class="badge">Can't check</span></div><p style="margin-top:14px">${esc(result.error)}</p>`;
  }
  const t = result.planned_trade, lv = LEVELS.indexOf(result.verdict);
  const sl = t.stop_loss == null ? "no stop-loss" : `stop-loss ₹${esc(t.stop_loss)}`;
  const rows = [...result.rule_results].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))
    .map((r) => `<div class="rrow"><span class="d l${LEVELS.indexOf(r.level)}" aria-label="${esc(r.level)}">${ICON[r.level]}</span><div><b>${esc(TITLE[r.rule] || r.rule)}</b><span>${esc(r.message)}</span></div></div>`).join("");
  return `
    <div class="vhead"><span class="badge">${esc(result.verdict)}</span><span class="tline">${esc(t.side.toUpperCase())} ${esc(t.quantity)} × ${esc(t.instrument)} @ ₹${esc(t.entry)}, ${sl}</span></div>
    <div class="nums">
      <div><small>Risk</small><b>${esc(result.risk)}</b></div>
      <div><small>% of capital</small><b>${result.risk_pct_of_capital == null ? "–" : esc(result.risk_pct_of_capital) + "%"}</b></div>
      <div><small>Max loss</small><b>${esc(result.max_loss)}</b></div>
    </div>
    ${rows}
    ${live ? `<div class="acts"><button class="btn pri" type="button" data-decide="Cancelled">Cancel trade</button><button class="btn" type="button" data-decide="Placed anyway">Place anyway</button></div>
    <p class="remind">${esc(result.reminder)} In real use you'd place the order yourself, in your broker's app.</p>
    <div class="log" id="decisions">${state.decisions.map((d) => `<span>${esc(d)}</span>`).join("")}</div>` : `<p class="remind">${esc(result.reminder)}</p>`}`;
}

function currentResult() {
  return check(
    state.rules,
    { instrument: $("f-inst").value.trim() || "Unnamed", kind: state.kind, side: state.side,
      entry: num($("f-entry").value), quantity: num($("f-qty").value), stop_loss: num($("f-sl").value) },
    state.closed.map((c) => ({ closed_at: new Date(DEMO_NOW - (Number(c.minutes_ago) || 0) * 60000), pnl: Number(c.pnl) || 0 })),
    DEMO_NOW,
  );
}

function render() {
  const r = currentResult();
  const box = $("verdict");
  box.className = `verdict ${r.error ? "err" : "lv" + LEVELS.indexOf(r.verdict)}`;
  box.innerHTML = card(r, { live: true });
  return r;
}

function wireSandbox() {
  paintKind = seg("f-kind", "kind"); paintSide = seg("f-side", "side");
  $("scen").innerHTML = samples.map((s) => `<button type="button" data-n="${esc(s.name)}" aria-pressed="false">${esc(s.name.replaceAll("-", " "))}</button>`).join("");
  $("scen").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (b) loadSample(samples.find((s) => s.name === b.dataset.n));
  });
  $("trade").addEventListener("input", render);
  $("trade").addEventListener("submit", (e) => e.preventDefault());
  $("closed").addEventListener("input", (e) => {
    const m = e.target.id.match(/^c-(min|pnl)-(\d+)$/); if (!m) return;
    state.closed[+m[2]][m[1] === "min" ? "minutes_ago" : "pnl"] = Number(e.target.value);
    render();
  });
  $("closed").addEventListener("click", (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    state.closed.splice(+b.dataset.del, 1); drawClosed(); render();
  });
  $("add-closed").addEventListener("click", () => { state.closed.push({ minutes_ago: 15, pnl: -500 }); drawClosed(); render(); });
  $("rules").addEventListener("input", async (e) => {
    const k = e.target.id.replace(/^r-/, "");
    state.rules[k] = Number(e.target.value);
    const r = render();
    if (!r.error && (await currentUser())) {
      clearTimeout(wireSandbox.t);
      wireSandbox.t = setTimeout(async () => {
        $("saved-rules").textContent = (await saveRules(state.rules)) ? "Saved to your account." : "";
      }, 800);
    }
  });
  $("verdict").addEventListener("click", (e) => {
    const b = e.target.closest("[data-decide]"); if (!b) return;
    const r = currentResult();
    state.decisions.unshift(`You chose: ${b.dataset.decide} (${r.verdict || "can't check"}) · ${new Date().toLocaleTimeString()}`);
    state.decisions = state.decisions.slice(0, 4);
    render();
  });
  drawRules();
  loadSample(samples.find((s) => s.name === "revenge-trade") || samples[0]);
}

// ---- Example run -----------------------------------------------------------
function drawRun(ex) {
  const closed = ex.closed_today.map((c) => `<li>${esc(c.minutes_ago)} min ago: <b class="${c.pnl < 0 ? "bad" : "ok"}">${c.pnl < 0 ? "-" : ""}₹${esc(Math.abs(c.pnl))}</b></li>`).join("");
  const res = ex.tool_result;
  $("run").innerHTML = `
    <div class="panel"><h3><span>1</span>Input</h3>
      <div class="say">${esc(ex.trader_says)}</div>
      <p class="mute" style="font-size:15px">Trades already closed today (logged earlier with <code>log_closed_trade</code>):</p>
      <ul style="margin:6px 0 0;padding-left:20px">${closed}</ul>
      <p class="clock">Clock fixed at 15 Dec 2026, 11:00 IST. Default rules, capital ₹1,00,000. Synthetic data.</p>
    </div>
    <div class="panel"><h3><span>2</span>Agent steps</h3>
      <div class="step"><b>Claude picks the tool</b>It turns the message into a structured trade and calls <code>${esc(ex.tool_call.tool)}</code>:</div>
      <pre class="code">${esc(JSON.stringify(ex.tool_call.arguments, null, 2))}</pre>
      <div class="step"><b>The rules engine runs ${res.rule_results.length} checks</b>Risk ₹1,500 = (120 − 100) × 75. Then trades today, daily loss and the revenge pattern.</div>
      <div class="step"><b>The tool returns the result</b></div>
      <pre class="code">${esc(JSON.stringify(res, null, 2))}</pre>
    </div>
    <div class="panel"><h3><span>3</span>Output</h3>
      <div class="verdict lv${LEVELS.indexOf(res.verdict)}" style="position:static;padding:16px">${card(res, { live: false })}</div>
      <div class="step" style="margin-top:14px"><b>Then the trader decides</b>Claude explains these numbers in plain words and reminds the trader that the choice is theirs.</div>
    </div>`;
}

// ---- Team ------------------------------------------------------------------
function drawTeam() {
  const team = C.team || [];
  $("members").innerHTML = team.map((n) => `<div class="card mem"><div class="av">${esc(n.split(" ").map((w) => w[0]).join(""))}</div><h3>${esc(n)}</h3></div>`).join("");
  const links = [
    [C.repoUrl, "Code on GitHub", "The agent, tests, specs and design decisions"],
    [C.slidesUrl, "Slides", "Our presentation deck"],
    [C.repoUrl && `${C.repoUrl}/tree/main/docs`, "Docs and poster material", "Research, rule catalogue, Roast Room notes"],
  ].filter(([u]) => u).map(([u, t, s]) => `<li><span class="i">↗</span><div><b><a href="${esc(u)}">${esc(t)}</a></b><span>${esc(s)}</span></div></li>`);
  links.push(C.contactEmail
    ? `<li><span class="i">@</span><div><b><a href="mailto:${esc(C.contactEmail)}">${esc(C.contactEmail)}</a></b><span>Contact the team</span></div></li>`
    : `<li><span class="i">@</span><div><b>Contact</b><span>Come and talk to us at the booth.</span></div></li>`);
  $("links").innerHTML = links.join("");
  const url = C.siteUrl || location.href.split("#")[0];
  $("qr-url").textContent = url;
  const q = qrcode(0, "M"); q.addData(url); q.make();
  const cv = $("qr"), g = cv.getContext("2d"), n = q.getModuleCount(), size = cv.width, cell = size / n;
  g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.fillStyle = "#05080b";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(Math.floor(c * cell), Math.floor(r * cell), Math.ceil(cell), Math.ceil(cell));
}

// ---- Start -----------------------------------------------------------------
function listItems(rows, mark) {
  return rows.map(([b, s]) => `<li><span class="i ${mark === "✓" ? "h" : ""}">${mark}</span><div><b>${esc(b)}</b><span>${esc(s)}</span></div></li>`).join("");
}

async function start() {
  document.querySelectorAll(".team-name").forEach((e) => (e.textContent = C.teamName || "BigBulls"));
  $("booth").textContent = C.boothNumber ? ` · Booth ${C.boothNumber}` : " · Booth number to be added";
  $("does").innerHTML = DOES.map(([t, p]) => `<div class="tile"><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join("");
  paintSky();
  addEventListener("resize", paintSky);
  $("words").innerHTML = WORDS.map(([t, p]) => `<div class="card"><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join("");
  $("limits").innerHTML = listItems(LIMITS, "!");
  $("controls").innerHTML = listItems(CONTROLS, "✓");
  drawTeam();
  document.querySelectorAll(".card, .tile").forEach(tilt);

  addEventListener("hashchange", route);
  try { scene = startScene($("scene"), { mode: "hero" }); } catch { document.documentElement.classList.add("no-webgl"); }
  route();

  const [s, ex] = await Promise.all([fetch("data/samples.json").then((r) => r.json()), fetch("data/example-run.json").then((r) => r.json())]);
  samples = s;
  const saved = await loadRules();
  if (saved) { Object.assign(state.rules, saved); $("saved-rules").textContent = "Loaded your saved rules."; }
  wireSandbox();
  drawRun(ex);
}
start();
