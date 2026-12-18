// Login with Supabase Auth (email and password). Works once supabaseUrl and supabaseAnonKey are set
// in config.js. Until then every page still works; only the login page says it isn't connected.
const C = window.TRADEGUARD_CONFIG || {};
export const authReady = Boolean(C.supabaseUrl && C.supabaseAnonKey);

let clientPromise = null;
function client() {
  if (!authReady) return Promise.resolve(null);
  clientPromise ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = new URL("../vendor/supabase.js", import.meta.url).href;
    s.onload = () => resolve(window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey));
    s.onerror = () => resolve(null);
    document.head.append(s);
  });
  return clientPromise;
}

export async function currentUser() {
  const sb = await client();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data.session?.user ?? null;
  } catch {
    return null;
  }
}

// Sandbox rules are kept in the user's own account metadata, so no database table is needed.
export async function saveRules(rules) {
  const sb = await client();
  if (!sb) return false;
  try {
    const { error } = await sb.auth.updateUser({ data: { sandbox_rules: rules } });
    return !error;
  } catch {
    return false;
  }
}

export async function loadRules() {
  const user = await currentUser();
  return user?.user_metadata?.sandbox_rules ?? null;
}

async function paintAccount() {
  const a = document.getElementById("account");
  if (!a) return;
  const user = await currentUser();
  if (user) {
    a.textContent = "Account";
    a.title = `Signed in as ${user.email}`;
  }
}
paintAccount();

// ---- The login page ---------------------------------------------------------
const MESSAGES = {
  "Invalid login credentials": "That email and password don't match an account. Check them, or create an account.",
  "User already registered": "There's already an account with this email. Sign in instead.",
  "Email not confirmed": "Please confirm your email first: we sent you a link.",
};
const friendly = (err) =>
  MESSAGES[err?.message] ||
  (err instanceof TypeError || /fetch/i.test(err?.message || "")
    ? "Couldn't reach the login service. Check your internet connection. (Login doesn't work inside the Claude preview; open the live site.)"
    : err?.message || "Something went wrong. Please try again.");

export async function initLoginPage() {
  const $ = (id) => document.getElementById(id);
  const msg = (text, kind = "info") => { const m = $("msg"); m.textContent = text; m.className = `msg show ${kind}`; };
  let mode = "in";
  const setMode = (m) => {
    mode = m;
    $("tab-in").setAttribute("aria-selected", m === "in");
    $("tab-up").setAttribute("aria-selected", m === "up");
    $("go").textContent = m === "in" ? "Sign in" : "Create account";
    $("password").autocomplete = m === "in" ? "current-password" : "new-password";
    $("forgot").hidden = m !== "in";
    $("msg").className = "msg";
  };
  $("tab-in").addEventListener("click", () => setMode("in"));
  $("tab-up").addEventListener("click", () => setMode("up"));

  const showSignedIn = (user) => {
    $("form").hidden = true; $("tabs").hidden = true;
    $("signed").hidden = false;
    $("who").textContent = user.email;
  };

  if (!authReady) {
    msg("Login isn't connected yet. The team needs to add the Supabase project URL and key in site/config.js.", "info");
    $("go").disabled = true;
    return;
  }
  const sb = await client();
  if (!sb) { msg("Couldn't load the login library. Refresh the page to try again.", "badm"); return; }

  const user = await currentUser();
  if (user) showSignedIn(user);
  sb.auth.onAuthStateChange((_e, session) => { if (session?.user) showSignedIn(session.user); });

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("email").value.trim(), password = $("password").value;
    if (password.length < 8) { msg("Use a password of at least 8 characters.", "badm"); return; }
    $("go").disabled = true;
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        msg("Signed in.", "good");
      } else {
        const { data, error } = await sb.auth.signUp({
          email, password, options: { emailRedirectTo: location.href.split("#")[0] },
        });
        if (error) throw error;
        if (data.session) msg("Account created. You're signed in.", "good");
        else msg("Account created. Check your email for a confirmation link, then sign in.", "good");
      }
    } catch (err) {
      msg(friendly(err), "badm");
    } finally {
      $("go").disabled = false;
    }
  });

  $("forgot").addEventListener("click", async () => {
    const email = $("email").value.trim();
    if (!email) { msg("Type your email above first, then press this again.", "info"); return; }
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
      if (error) throw error;
      msg("If that email has an account, a reset link is on its way.", "good");
    } catch (err) {
      msg(friendly(err), "badm");
    }
  });

  $("signout").addEventListener("click", async () => {
    await sb.auth.signOut();
    $("signed").hidden = true; $("form").hidden = false; $("tabs").hidden = false;
    msg("Signed out.", "good");
  });
}
