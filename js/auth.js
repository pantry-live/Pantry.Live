/*
 * Pantry — public app configuration helpers.
 *
 * The Google Client ID and Worker URL are public configuration values. Never
 * put a Client Secret or Supabase service-role key in the static app.
 */

export function getConfig() {
  const config = globalThis.window?.PANTRY_CONFIG || {};
  return {
    googleClientId: String(config.googleClientId || "").trim(),
    workerUrl: String(config.workerUrl || "https://pantry-live-proxy.pantry-live.workers.dev").trim()
      || "https://pantry-live-proxy.pantry-live.workers.dev"
  };
}

export function hasValidConfig() {
  const clientId = getConfig().googleClientId;
  return Boolean(clientId) && !/YOUR_GOOGLE_CLIENT_ID/i.test(clientId);
}
