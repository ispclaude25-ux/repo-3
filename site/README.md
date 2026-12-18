# TradeGuard expo website

A static website (no build step) for the expo: Home, How it works, Try it (sandbox), Trust, Team and a login page.

The main page design (starry sky with a green planet rim, the headline, the prototype screenshot, Why it matters,
What it does and Pricing) and the full prototype come from the team's other build, `RV-claude/isp-repo-1`.

| Page | File |
|---|---|
| Home, How it works, Try it, Trust, Team | `index.html` (each section opens by its address: `#how`, `#demo`, `#trust`, `#team`) |
| Login (Supabase Auth, email and password) | `login.html` |
| Settings you fill in | `config.js` |
| 3D scene (shield, verdict cards, candles) | `js/scene.js` |
| Sandbox rules engine, a copy of `tradeguard/engine.py` | `js/engine.js` |
| Recorded walkthrough, poster and prototype screenshot | `media/` |
| Full browser prototype (agent team, margin, charges, option chain) and its NSE data | `prototype.html`, `data/nse-data.js` |
| Libraries: Three.js 0.187.0, supabase-js 2.120.0, qrcode-generator 2.0.4 | `vendor/` |

## Run it on your computer

```bash
cd site
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it online (one time)

On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. After that, every push to `main`
that changes `site/` publishes it to https://ispclaude25-ux.github.io/repo-3/ (the QR code on the Team page points there).

## Turn on login (one time, about 5 minutes)

1. Create a free project at supabase.com.
2. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `supabaseUrl` and `supabaseAnonKey` in `config.js`. Both are safe to publish.
3. **Authentication → URL Configuration**: set **Site URL** to `https://ispclaude25-ux.github.io/repo-3/login.html`.
4. Optional, for the expo: **Authentication → Sign In / Providers → Email**: turn off **Confirm email**, so visitors are signed in straight away.

Signed-in visitors keep their sandbox rules in their own account (Supabase user metadata), so no database table is needed.

## Keep the sandbox honest

`tests/test_site_engine.py` runs the Python engine and `js/engine.js` on the same 14 trades and fails if any verdict,
number or message differs. It also checks that the "real example run" on the Try it page is still a real engine run.
If you change a rule in `tradeguard/engine.py`, change `js/engine.js` too and run the tests.
