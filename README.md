# Pantry Live

Pantry Live is a static recipe app with optional Pantry account sync (Supabase). It has no build step. The pinned Supabase SDK is vendored under `vendor/supabase-js/`; the only server-side code in this repo is the small Cloudflare Worker that relays built-in AI requests to Google plus SQL migrations for Supabase. The rest of the app runs in the browser.

The interface is available in **Dutch, English, and German**. On first start, Pantry detects the browser language, suggests it, and asks the user to confirm. The language can be changed later in Settings. Recipe text is never translated automatically.

## Features

- Local mode with recipes stored in the browser; optional Pantry account with Google sign-in and Supabase sync.
- Guest recipes, categories, and subcategories merge into your Pantry account on first sign-in without duplicates.
- Profile screen for account status, sign-in, sign-out, and account/data deletion.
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
- Optional: a Supabase project (Auth + Postgres) and Google OAuth client for Pantry account sync, plus a separate Google OAuth client for built-in AI sign-in and the Pantry Worker deployed with tester-list access.

Without the optional configuration, local mode still works. Supabase sign-in shows a configuration message when enabled but misconfigured, and Brainstorm can still use the copy-prompt flow. Supabase sync is off when `supabaseUrl`/`supabaseAnonKey` are empty.

## Run locally

From this folder:

```sh
npm run serve
```

Open <http://127.0.0.1:5500>. Use `127.0.0.1`, not `localhost`: OAuth
origins and the Worker allowlist match the origin string exactly.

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
  workerUrl: "https://pantry-live-proxy.pantry-live.workers.dev",
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  supabaseAnonKey: "YOUR_PUBLISHABLE_OR_ANON_KEY"
};
```

If you change `workerUrl` or `supabaseUrl`, update `connect-src` in `index.html` and `privacy.html` to match. Never put a Supabase service-role/secret key in `config.js`; only the public publishable/anon key belongs there.

For Supabase, create a project, apply the SQL in `supabase/migrations/`, enable the Google Auth provider, and add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as the Google OAuth callback. Add the production origin and `http://127.0.0.1:5500` to the Supabase redirect URLs.

New Pantry accounts are invite-only during testing. After applying `0003_signup_allowlist.sql`, enable **Authentication → Hooks → Before User Created → Postgres function** `public.before_user_created_hook`, then add approved tester emails in lowercase to `private.signup_allowlist` in the SQL Editor. The table starts empty, so no new account can be created until at least one email is added.

Use two **Web application** Google OAuth clients when Pantry account sign-in and built-in AI are both enabled:

- **Supabase Auth client**: add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as an authorized redirect URI; copy its client ID and secret into Supabase **Auth → Providers → Google**.
- **Built-in AI (GIS) client**: add the Pages origin and `http://127.0.0.1:5500` as authorized JavaScript origins; its client ID is `googleClientId` in `config.js` and `GOOGLE_CLIENT_ID` in `worker/wrangler.toml`.

Both paths use only `openid`, `email`, and `profile`. Do not enable the Google Drive scope. Pantry account sign-in uses Google through Supabase Auth (PKCE); the SDK refreshes the session and persists it in browser storage until sign-out.

## Deploy to GitHub Pages

1. Create a standalone repository for this folder.
2. Commit and push the files, including `.nojekyll`.
3. In the repository, open **Settings → Pages**.
4. Deploy from the `main` branch and the repository root.
5. Add the Pages URL to the built-in AI OAuth client's authorized JavaScript origins and to the Supabase redirect URLs; for built-in AI, also add it to `ALLOWED_ORIGINS` in `worker/src/index.js` and redeploy the Worker.
6. Open the Pages URL.

No build step is needed.

### Cloudflare Pages (recommended for security headers)

GitHub Pages cannot send HTTP response headers, so `frame-ancestors`,
`X-Frame-Options`, and `Strict-Transport-Security` need Cloudflare Pages, which
reads `_headers`. The CSP stays in the `<meta>` tags.

1. In Cloudflare Dashboard, open **Workers & Pages → Create → Pages → Connect to Git** and select this repository.
2. Leave the build command empty and set the output directory to `/` (there is no build step). Set the production branch to `main`; feature branches get preview URLs automatically.
3. Open the `*.pages.dev` URL first and verify the headers and manifest:
   ```sh
   curl -I https://<project>.pages.dev/
   curl -I https://<project>.pages.dev/manifest.webmanifest
   ```
   Expect `X-Frame-Options: DENY`, `Strict-Transport-Security`, and `Content-Security-Policy: frame-ancestors 'none'`.
4. Add `pantrycooking.app` under **Custom domains**. Replace any existing DNS records that point the apex at GitHub Pages with the Pages target record Cloudflare shows (apex CNAME flattening or A records). Wait for the certificate to become active.
5. Recheck `curl -I https://pantrycooking.app/`: responses should no longer contain `x-github-request-id` and must include the `_headers` above. Verify in a browser that `manifest.webmanifest` loads under DevTools → Application → Manifest.
6. If the preview hostname is used for sign-in or built-in AI, add that exact origin to Supabase redirect URLs and Google OAuth authorized origins. Production origin stays `https://pantrycooking.app`; local origin is `http://127.0.0.1:5500`.

## How data is stored

Pantry has local mode (browser storage) and an optional Pantry account (one
Supabase `pantry_data` row per user protected by RLS, plus a local per-account
cache). Signing in to a Pantry account merges local guest recipes without
overwriting account recipes; the guest copy is cleared after a successful save.
The per-account cache keeps the working copy usable offline and saves retry
when online. Signing out clears the session and per-account cache and returns
to local mode without deleting the Supabase row. Keys, token lifetimes, the
data shape, and the schema are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#storage-and-token-inventory).

## How the app works

- **Start:** tapping the splash screen opens local mode or an existing unexpired session. It never forces a Google login.
- **Profile:** the chef-hat button opens Profile. In local mode it explains local storage, offers "Continue with Google", and allows deleting local data. In a Pantry account it shows the account and offers sign-out, account deletion, and data deletion.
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
- Local mode keeps recipes, categories, and settings in the browser; the guest copy is cleared after a successful merge into a Pantry account.
- Pantry account sync stores account identifiers (Supabase/Google id, email, name, locale) and one app-data row in Supabase (EU-hosted project). Account deletion in Profile removes the Supabase user and data and clears local data.
- Pantry requests only basic Google profile/email scopes (`openid`, `email`, `profile`); Google Drive access is not requested.
- The vendored Supabase SDK is pinned with a recorded checksum; there are no CDN-loaded libraries.
- Built-in AI sends the sign-in token and your Brainstorm prompt to the Pantry Worker. The Worker checks the tester list, counts daily requests per account email, and forwards the prompt to Google. Recipes are not sent.
- The copy-prompt flow does not contact Google from Pantry. The AI chat you choose handles that request under its own terms.

## Limitations

- Shopping is a placeholder; it is not implemented yet.
- Brainstorm recipes come from Google or the AI chat you use. Check ingredients and steps before cooking.
- No recipe images, sharing, or multi-user collaboration.
- No automatic language translation of recipe content.
- Local data is tied to the browser and device. Clearing browser storage removes it.
- Pantry account sync is last-write-wins per account; there is no real-time collaboration.
- Imported data is bounded: up to 2 MiB per Pantry account, 300 recipes per import, and 5 MiB per ZIP archive.
- Google is currently the only Pantry account sign-in provider; Apple and email/password are planned for later.
- Voice and Wake Lock depend on browser support.

## Troubleshooting

- **Sign-in does nothing:** check that the Supabase URL/publishable key is set, the Google provider is enabled, the current origin is authorized (including the Supabase callback URL in Google Cloud), and third-party cookies or storage are not blocked.
- **Recipes missing after sign-in:** existing account data wins. Local recipes are added, but a recipe with the same title is kept, then the guest copy is cleared.
- **Changes not saving:** the app keeps a local cache and retries. Check the connection and the session. For a Pantry account, a session expired prompt lets you sign in again. Accounts above the 2 MiB data limit show an import-size error and are not uploaded.
- **Old Drive backups:** Google Drive sync has been removed. If you still have a `Drive/Pantry App/pantry-data.json` backup, download it from Google Drive and keep it for your records; use Pantry's text/ZIP export and import for manual transfers.
- **Brainstorm built-in AI fails:** sign in again if the message says your sign-in has expired. If you see a daily-limit message, try again tomorrow. If you see a tester-access message, your account is not on the tester list yet.
- **Brainstorm save does nothing:** the pasted reply must include a `Title:` line and the `Ingredients:` and `Steps:` sections. Check the preview before saving.
- **No microphone:** voice recognition is not supported in this browser or microphone access was denied.
- **Screen turns off:** Wake Lock is not supported in this browser, or the page is not visible.