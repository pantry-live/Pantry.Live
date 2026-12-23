# Pantry Live

Pantry Live is a static recipe app with optional Pantry account sync (Supabase) and transitional Google Drive sync. It has no build step. The pinned Supabase SDK is vendored under `vendor/supabase-js/`; the only server-side code in this repo is the small Cloudflare Worker that relays built-in AI requests to Google plus SQL migrations for Supabase. The rest of the app runs in the browser.

The interface is available in **Dutch, English, and German**. On first start, Pantry detects the browser language, suggests it, and asks the user to confirm. The language can be changed later in Settings. Recipe text is never translated automatically.

## Features

- Local mode with recipes stored in the browser; optional Pantry account with Google sign-in and Supabase sync.
- Transitional Google Drive mode with a "Move to a Pantry account" import that keeps the Drive file as a backup.
- Guest recipes, categories, and subcategories merge into your Pantry account (or Drive) on first sign-in without duplicates.
- Profile screen for account status, sign-in, sign-out, and account deletion.
- Recipe list with search by title or ingredient, category filters, and add/edit/delete.
- Bulk select, export, and category/subcategory management.
- Import and export of recipes as text files or ZIP archives.
- Serving scaler: every recipe starts at 2 servings and leading quantities scale live.
- Full-screen cooking mode with tap, keyboard, and optional voice navigation; Screen Wake Lock while a recipe is open.
- Automatic light and dark theme.
- Brainstorm: answer questions, then use built-in AI to generate a recipe or copy a prompt into another AI chat and paste the reply back.
- Built-in AI sends requests through the Pantry Worker to Gemini; testers are limited to 20 requests per day.
- Shopping tab: a translated placeholder for now.

## Requirements

- A modern browser with ES module support: current Chrome, Edge, Safari, or Firefox.
- The app served over HTTP(S). Opening `index.html` directly from disk will not work because ES modules require an origin.
- Optional: a Supabase project (Auth + Postgres) for Pantry account sync, a Google OAuth Client ID for Drive sign-in, or the Pantry Worker deployed plus tester-list access for built-in AI.

Without a Google Client ID, local mode still works. Supabase sign-in shows a configuration message when enabled but misconfigured, Drive sign-in shows a configuration message, and Brainstorm can still use the copy-prompt flow. Supabase sync is off when `supabaseUrl`/`supabaseAnonKey` are empty.

## Run locally

From this folder:

```sh
python3 -m http.server 8002
```

Open <http://localhost:8002>.

## Tests

Run the full suite with Node's test runner:

```sh
npm test
```

CI (`.github/workflows/ci.yml`) runs `npm test` on push and pull request.

## Configuration

Edit `config.js` in the repository root:

```js
window.PANTRY_CONFIG = {
  googleClientId: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
  driveFolderName: "Pantry App",
  driveFileName: "pantry-data.json",
  workerUrl: "https://pantry-live-proxy.pantry-live.workers.dev",
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  supabaseAnonKey: "YOUR_PUBLISHABLE_OR_ANON_KEY"
};
```

If you change `workerUrl` or `supabaseUrl`, update `connect-src` in `index.html` and `privacy.html` to match. Never put a Supabase service-role/secret key in `config.js`; only the public publishable/anon key belongs there.

For Supabase, create a project, apply `supabase/migrations/0001_pantry_data.sql`, enable the Google Auth provider, and add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as the Google OAuth callback. Add the production origin and `http://localhost:8002` to the Google OAuth client redirect allowlist and Supabase redirect URLs.

The Drive OAuth client must be a **Web application** client. Add the Pages origin and `http://localhost:8002` as authorized JavaScript origins. See the comments in `config.js` for the exact setup.

Drive mode requests `openid profile` (account name and locale) and `drive.file`
(only files this app created). Pantry account sign-in uses Google through
Supabase Auth (PKCE); the SDK refreshes the session and persists it in browser
storage until sign-out. Drive mode has no refresh token: its session lasts about
an hour.

## Deploy to GitHub Pages

1. Create a standalone repository for this folder.
2. Commit and push the files, including `.nojekyll`.
3. In the repository, open **Settings → Pages**.
4. Deploy from the `main` branch and the repository root.
5. Add the Pages URL to the OAuth client's authorized JavaScript origins; for built-in AI, also add it to `ALLOWED_ORIGINS` in `worker/src/index.js` and redeploy the Worker.
6. Open the Pages URL.

No build step is needed.

### Cloudflare Pages (recommended for security headers)

GitHub Pages cannot send HTTP response headers, so `frame-ancestors`,
`X-Frame-Options`, and `Strict-Transport-Security` need Cloudflare Pages, which
reads `_headers`. Connect the repository, point the domain at it, and keep the
same OAuth origins; the CSP stays in the `<meta>` tags.

## How data is stored

Pantry has local mode (browser storage), an optional Pantry account (one
Supabase `pantry_data` row per user protected by RLS, plus a local cache), and
transitional Drive mode (a file the app owns in Google Drive plus a local
cache). Signing in to a Pantry account merges local recipes without overwriting
account recipes and keeps a local mirror; the working copy stays usable offline
and saves retry when online. Signing out returns to local mode without deleting
the Supabase row. Drive mode can move its recipes into a Pantry account with
"Move to a Pantry account"; the Drive file is read only and stays as a backup.
Keys, token lifetimes, the data shape, and the schema are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#storage-and-token-inventory).

## How the app works

- **Start:** tapping the splash screen opens local mode or an existing unexpired session. It never forces a Google login.
- **Profile:** the chef-hat button opens Profile. In local mode it explains local storage and offers Pantry account sign-in (and Drive sign-in while Drive mode is transitional). In a Pantry account it shows the account and offers sign-out and account deletion. In Drive mode it shows the Drive account, "Move to a Pantry account", and sign-out.
- **Servings:** `baseServings` is always 2. The ingredient scaler changes a quantity only when it appears at the start of an ingredient line. It supports whole numbers, decimals, fractions, mixed fractions, unicode fractions, and simple ranges.
- **Cooking mode:** shows ingredients first, then steps. Tap the stage or use the Next button. Arrow keys work too. Voice recognition starts only when the microphone button is tapped. English commands: "next", "continue", "forward", "done". Dutch commands: "volgende", "verder", "ga door", "klaar".
- **Brainstorm with built-in AI:** answer the questions, sign in with Google if needed, and the recipe is generated for you. Review the result before saving.
- **Brainstorm with your own AI chat:** answer the questions, copy the generated prompt into the AI chat of your choice, paste the reply back, review the preview, and save it.

## Plain-text recipe format

Pasted replies use the same layout as import and export:

```text
Title: ...
Category: ...
Subcategory: ...
Tags:

Ingredients:
...

Steps:
...
```

One ingredient or step per line. A recipe without a title cannot be saved.

## File overview
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#module-map) for the file and module map.

## Privacy and security

- No analytics, ads, or tracking by Pantry.
- Local mode keeps recipes, categories, and settings in the browser.
- Pantry account sync stores account identifiers (Supabase/Google id, email, name, locale) and one app-data row in Supabase (EU-hosted project). Account deletion in Profile removes the Supabase user and data.
- Drive mode stores the same data in a file the app owns in the user's Google Drive.
- The app can only access Drive files it created with the `drive.file` scope.
- The vendored Supabase SDK is pinned with a recorded checksum; there are no CDN-loaded libraries.
- Built-in AI sends the sign-in token and your Brainstorm prompt to the Pantry Worker. The Worker checks the tester list, counts daily requests per account email, and forwards the prompt to Google. Recipes are not sent.
- The copy-prompt flow does not contact Google from Pantry. The AI chat you choose handles that request under its own terms.

## Limitations

- Shopping is a placeholder; it is not implemented yet.
- Brainstorm recipes come from Google or the AI chat you use. Check ingredients and steps before cooking.
- No recipe images, sharing, or multi-user collaboration.
- No automatic language translation of recipe content.
- Local data is tied to the browser and device. Clearing browser storage removes it.
- Pantry account sync and Drive sync are last-write-wins per account/file; there is no real-time collaboration.
- Google is currently the only Pantry account sign-in provider; Apple and email/password are planned for later.
- Voice and Wake Lock depend on browser support.

## Troubleshooting

- **Sign-in does nothing:** check that the Supabase URL/publishable key or Drive OAuth Client ID is set, the current origin is authorized (including the Supabase callback URL in Google Cloud), and third-party cookies or storage are not blocked.
- **Recipes missing after sign-in:** existing account/Drive data wins. Local recipes are added, but a recipe with the same title is kept.
- **Changes not saving:** the app keeps a local cache and retries. Check the connection and the session. For a Pantry account, a session expired prompt lets you sign in again.
- **Drive import fails:** make sure you are still in Drive mode with the same Google account, then tap "Move to a Pantry account" again. The Drive file is never changed.
- **Brainstorm built-in AI fails:** sign in again if the message says your sign-in has expired. If you see a daily-limit message, try again tomorrow. If you see a tester-access message, your account is not on the tester list yet.
- **Brainstorm save does nothing:** the pasted reply must include a `Title:` line and the `Ingredients:` and `Steps:` sections. Check the preview before saving.
- **No microphone:** voice recognition is not supported in this browser or microphone access was denied.
- **Screen turns off:** Wake Lock is not supported in this browser, or the page is not visible.