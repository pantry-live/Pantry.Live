/*
 * Pantry — Supabase authentication and storage.
 *
 * Google sign-in goes through Supabase Auth (PKCE). Each signed-in user has
 * one row in `pantry_data` protected by Row Level Security. The app keeps its
 * local cache; this module only reads and writes the remote copy.
 */

export const MAX_DATA_BYTES = 2 * 1024 * 1024;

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

export function dataByteSize(data) {
  const compact = JSON.stringify(data);
  let separators = 0;
  let inString = false;
  let escaped = false;
  for (const char of compact) {
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === ":" || char === ",") {
      separators += 1;
    }
  }
  return new TextEncoder().encode(compact).byteLength + separators;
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
    googleSub: String(google?.identity_data?.sub || google?.provider_id || meta.sub || "")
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
  if (
    code === "23514" ||
    /pantry_data_size|pantry_data_is_object|data is too large/i.test(message)
  ) {
    return new SupabaseError(message, "data_too_large", status || 413);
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

/* -------------------------------- Auth ---------------------------------- */

async function clearLocalSession(target) {
  try {
    await target.auth.signOut({ scope: "local" });
  } catch {
    /* Storage may already be gone; there is nothing else to clear locally. */
  }
}

export async function restoreSession() {
  if (!isConfigured()) return null;
  const target = await requireClient();

  try {
    const { data, error } = await target.auth.getSession();
    if (error) throw mapError(error);
    return profileFromUser(data?.session?.user);
  } catch (error) {
    if (error?.code === "auth_expired") await clearLocalSession(target);
    return null;
  }
}

function redirectUrl() {
  const origin = globalThis.window?.location?.origin || "";
  const pathname = globalThis.window?.location?.pathname || "/";
  if (!origin || origin === "null") return undefined;
  return `${origin}${pathname}`;
}

export async function signInWithGoogle() {
  const target = await requireClient();
  const { error } = await target.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirectUrl() }
  });
  if (error) throw mapError(error, "auth_error");
}

export function consumeAuthRedirectError() {
  const win = globalThis.window;
  const location = win?.location;
  if (!location) return null;

  const query = new URLSearchParams(location.search || "");
  const fragment = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
  const read = (key) => fragment.get(key) || query.get(key) || "";

  const error = read("error");
  const errorCode = read("error_code");
  const description = read("error_description");
  if (!error && !errorCode && !description) return null;

  for (const key of ["error", "error_code", "error_description", "code", "sb"]) {
    query.delete(key);
    fragment.delete(key);
  }

  const search = query.toString();
  const hash = fragment.toString();
  const cleaned = `${location.pathname || "/"}${search ? `?${search}` : ""}${hash ? `#${hash}` : ""}`;
  try {
    win.history?.replaceState?.(win.history?.state ?? null, "", cleaned);
  } catch {
    /* URL cleanup is best-effort; the error still reaches the UI. */
  }

  const text = `${error} ${errorCode} ${description}`.toLowerCase();
  let code = "auth_error";
  if (
    errorCode.toLowerCase() === "signup_disabled"
    || /signup_disabled|tester|allowlist|allow list|not on the .*list|signups? not allowed|not allowed for this instance/.test(text)
  ) {
    code = "not_tester";
  } else if (/access_denied|user denied|popup_closed|cancelled|canceled/.test(text)) {
    code = "auth_denied";
  } else if (/network|fetch|timeout/.test(text)) {
    code = "network_error";
  }

  return { code };
}

export async function signOut() {
  if (!isConfigured()) return;
  const target = await requireClient();
  await clearLocalSession(target);
}

export async function deleteAccount() {
  const target = await requireClient();
  const { error } = await target.rpc("delete_my_account");
  if (error) throw mapError(error);
  await clearLocalSession(target);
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
  if (dataByteSize(data) > MAX_DATA_BYTES) {
    throw new SupabaseError("Data is too large.", "data_too_large", 413);
  }
  const target = await requireClient();
  const session = await requireSession(target);

  const { error } = await target
    .from("pantry_data")
    .upsert({ user_id: session.user.id, data }, { onConflict: "user_id" });

  if (error) throw mapError(error);
}
