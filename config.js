/*
 * Pantry configuration.
 *
 * Fill in `googleClientId` with the OAuth 2.0 Web Client ID from Google Cloud.
 * The Client ID is public information and is safe to commit; never put a
 * Client Secret in this static app.
 *
 * Setup steps are in README.md.
 */
window.PANTRY_CONFIG = {
  googleClientId: "931539024578-ff9n1a77fceu5vgg7agesbpsr2bfeits.apps.googleusercontent.com",
  driveFolderName: "Pantry App",
  driveFileName: "pantry-data.json",
  // Built-in AI relay. If you change this, update connect-src in index.html.
  workerUrl: "https://pantry-live-proxy.pantry-live.workers.dev",
  // Supabase backend. Leave empty to keep the existing local/Drive modes only.
  // The publishable/anon key is public and safe to commit; never put a
  // service-role or secret key here.
  supabaseUrl: "https://mpqasknhpcmpbehpegnu.supabase.co",
  supabaseAnonKey: "sb_publishable_W2Y51yVXZ8fj05MbevtV3g_OBN-KG4T"
};
