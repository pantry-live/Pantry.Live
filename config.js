/*
 * Pantry configuration.
 *
 * The Google Client ID and Worker URL are public values used for built-in AI.
 * The Supabase publishable key is public and safe to commit; never put a
 * service-role or secret key here.
 */
window.PANTRY_CONFIG = {
  googleClientId: "931539024578-ff9n1a77fceu5vgg7agesbpsr2bfeits.apps.googleusercontent.com",
  // Built-in AI relay. If you change this, update connect-src in index.html.
  workerUrl: "https://pantry-live-proxy.pantry-live.workers.dev",
  // Pantry account backend. Leave empty to keep local mode only.
  supabaseUrl: "https://mpqasknhpcmpbehpegnu.supabase.co",
  supabaseAnonKey: "sb_publishable_W2Y51yVXZ8fj05MbevtV3g_OBN-KG4T"
};
