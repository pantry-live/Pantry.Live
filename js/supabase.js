/*
 * Pantry — Supabase authentication and storage.
 *
 * Google sign-in goes through Supabase Auth (PKCE). Each signed-in user has
 * one row in `pantry_data` protected by Row Level Security. The app keeps its
 * local cache; this module only reads and writes the remote copy.
 */

const INTENT_KEY = "pantry.supabase.intent.v1";
const INTENT_TTL_MS = 10 * 60 * 1000;
const INTENTS = new Set(["signin", "import-drive"]);

class SupabaseError extends Error {
  constructor(message, code = "supabase_error", status = 0) {
    super(message);
    this.name = "SupabaseError";
    this.code = code;
    this.status = status;
  }
}

let client = null;
let createClientLoader = null;
let testClient = null;

export function getConfig() {
  const config = globalThis.window?.PANTRY_CONFIG || globalThis.PANTRY_CONFIG || {};
  return {
    url: String(config.supabaseUrl || "").trim(),
    anonKey: String(config.supabaseAnonKey || "").trim()
  };
}

export function isConfigured() {
  const { url, anonKey } = getConfig();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return false;
  return Boolean(anonKey) && !/^YOUR_/i.test(anonKey);
}

/** Test seam: inject a fake Supabase client; pass null to restore the real one. */
export function setClientForTesting(nextClient) {
  testClient = nextClient || null;
  client = null;
}

async function loadCreateClient() {
  if (!createClientLoader) {
    createClientLoader = import("../vendor/supabase-js/supabase-js.bundle.mjs")
      .then((module) => module.createClient);
  }
  return createClientLoader;
}

async function requireClient() {
  if (testClient) return testClient;
  if (!isConfigured()) {
    throw new SupabaseError("Supabase is not configured.", "config_missing");
  }
  if (client) return client;

  const { url, anonKey } = getConfig();
  const createClient = await loadCreateClient();
  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  });
  return client;
}

function profileFromUser(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  const google = (user.identities || []).find((identity) => identity?.provider === "google");
  const email = String(user.email || meta.email || "");
  const name = String(meta.full_name || meta.name || (email ? email.split("@")[0] : ""));

  return {
    sub: String(user.id || ""),
    name,
    email,
    locale: String(meta.locale || ""),
    googleSub: String(google?.id || google?.identity_data?.sub || meta.sub || "")
  };
}

function mapError(error, fallbackCode = "supabase_error") {
  if (error instanceof SupabaseError) return error;

  const message = String(error?.message || error || "Supabase request failed.");
  const status = Number(error?.status || error?.statusCode || 0);
  const code = String(error?.code || "");

  if (error?.name === "AuthSessionMissingError") {
    return new SupabaseError(message, "auth_expired", 401);
  }
  if (code === "access_denied" || /access_denied|user denied/i.test(message)) {
    return new SupabaseError(message, "auth_denied", status || 400);
  }
  if (
    status === 401 ||
    code === "PGRST301" ||
    code === "PGRST303" ||
    /jwt expired|invalid jwt|refresh token/i.test(message)
  ) {
    return new SupabaseError(message, "auth_expired", status || 401);
  }
  if (
    !status &&
    (error instanceof TypeError || /failed to fetch|networkerror|fetch failed|load failed/i.test(message))
  ) {
    return new SupabaseError(message, "network_error");
  }
  if (status === 403 || code === "42501" || /row-level security|permission denied/i.test(message)) {
    return new SupabaseError(message, "permission_denied", status || 403);
  }
  return new SupabaseError(message, fallbackCode, status);
}

async function requireSession(target) {
  const { data, error } = await target.auth.getSession();
  if (error) throw mapError(error);
  const session = data?.session;
  if (!session?.user) throw new SupabaseError("Not signed in.", "auth_expired", 401);
  return session;
}

/* ------------------------------ Intents --------------------------------- */

function readIntent() {
  try {
    const raw = sessionStorage.getItem(INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    if (!INTENTS.has(parsed.intent)) return null;
    if (!Number.isFinite(parsed.at) || Date.now() - parsed.at > INTENT_TTL_MS) return null;
    return parsed.intent;
  } catch {
    return null;
  }
}

function writeIntent(intent) {
  try {
    sessionStorage.setItem(INTENT_KEY, JSON.stringify({ intent, at: Date.now() }));
  } catch {
    /* Storage can be blocked; the sign-in itself still works. */
  }
}

function clearIntent() {
  try {
    sessionStorage.removeItem(INTENT_KEY);
  } catch {
    /* Ignore. */
  }
}

/** Read and remove a pending sign-in intent ("signin" or "import-drive"). */
export function consumeIntent() {
  const intent = readIntent();
  clearIntent();
  return intent || "";
}

/* -------------------------------- Auth ---------------------------------- */

export async function restoreSession() {
  if (!isConfigured()) return null;
  const target = await requireClient();

  try {
    const { data, error } = await target.auth.getSession();
    if (error) throw mapError(error);
    return profileFromUser(data?.session?.user);
  } catch (error) {
    if (error?.code === "config_missing") throw error;
    return null;
  }
}

function redirectUrl() {
  const origin = globalThis.window?.location?.origin || "";
  const pathname = globalThis.window?.location?.pathname || "/";
  if (!origin || origin === "null") return undefined;
  return `${origin}${pathname}`;
}

export async function signInWithGoogle(intent = "signin") {
  const target = await requireClient();
  writeIntent(INTENTS.has(intent) ? intent : "signin");

  try {
    const { error } = await target.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectUrl() }
    });
    if (error) throw mapError(error, "auth_error");
  } catch (error) {
    clearIntent();
    throw error;
  }
}

export async function signOut() {
  const target = await requireClient();
  const { error } = await target.auth.signOut();
  if (error) throw mapError(error);
}

export async function deleteAccount() {
  const target = await requireClient();
  const { error } = await target.rpc("delete_my_account");
  if (error) throw mapError(error);

  try {
    await target.auth.signOut();
  } catch {
    /* The account is already gone; local sign-out is best effort. */
  }
}

/* ------------------------------ Storage --------------------------------- */

export async function loadData() {
  const target = await requireClient();
  const session = await requireSession(target);

  const { data, error } = await target
    .from("pantry_data")
    .select("data")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) throw mapError(error);
  return { data: data?.data ?? null };
}

export async function saveData(data) {
  const target = await requireClient();
  const session = await requireSession(target);

  const { error } = await target
    .from("pantry_data")
    .upsert({ user_id: session.user.id, data }, { onConflict: "user_id" });

  if (error) throw mapError(error);
}
