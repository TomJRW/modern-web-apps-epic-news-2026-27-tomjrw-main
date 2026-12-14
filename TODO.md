# To do

## Set up live single sign-on (GitHub, Google, Microsoft)

The three sign-in buttons currently use built-in fake providers. To make them
real - no code changes needed, only credentials:

- [ ] **GitHub** - create an OAuth App (GitHub > Settings > Developer settings
      > OAuth Apps). Callback URL: `<site address>/auth/github/callback`
- [ ] **Google** - create an OAuth client ID of type "Web application" (Google
      Cloud Console > APIs & Services > Credentials). Redirect URI:
      `<site address>/auth/google/callback`
- [ ] **Microsoft** - register an app (Microsoft Entra admin centre > App
      registrations). Redirect URI: `<site address>/auth/microsoft/callback`
- [ ] **GitHub only:** also set `GITHUB_TOKEN` to a personal access token with no
      scopes. The Connections page uses it to look up GitHub usernames; without
      it that page shows "Unknown".
- [ ] Put the values in a `.env` file next to `docker-compose.yml` (it is
      git-ignored - never commit it):
      - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI`
      - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
      - `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI`
- [ ] Restart (`docker compose up`) and sign in with each provider once. A
      provider goes live as soon as its client ID no longer starts with `MOCK_`.
- [ ] Update `docs/roles-and-sso-proof.md` with screenshots of the real flow.

Site address is `http://localhost:3500` for Docker, `http://localhost:3000`
for `npm run dev`, or the real domain once deployed. The real flow has never
been tested - only the mocked one.

## Before going live

- [ ] Switch the content security policy from report-only to enforcing
      (`app/entry.server.tsx`) once the reports are clean.
- [ ] Set `ALLOW_INDEXING=true` and submit `/sitemap.xml` to search engines.
- [ ] Run `npm run test:safeguards` against the production build.
- [x] `ParallaxBackground` installed and used on the homepage hero; type check and lint are now clean.

## Single sign-on: status (14 Dec 2026)

- [x] **GitHub works for real** (local). An OAuth app "Transformers.Games (local)"
      was registered; callbacks `http://localhost:3000/...` and
      `http://localhost:3600/...`. A real sign-in reached the onboarding form with
      the real GitHub name, avatar and verified email. Real sign-in needs the
      `user:email` scope (fixed in `github.server.ts`; the mock hid this).
- [x] **Google works for real** (local). The Google Cloud project is owned by a dedicated neutral Google account (not a personal one), so no personal address appears on it. A Google Cloud project, consent screen
      (External, one test user) and web OAuth client were created, with callbacks
      `http://localhost:3000/...` and `http://localhost:3600/...`. A real sign-in
      reached the new-account form with the real Google name and email. While
      the app is in "Testing", only listed test users can sign in; publish the
      app (or add users) before sharing it.
- [ ] Microsoft: not set up yet.
- [ ] Production: register the same apps again with the real domain's callback URLs.

## Single sign-on: how accounts are linked (done)

- [x] A sign-in is only linked to an existing account with the same email if
      the provider says the email is verified (`emailVerified`). GitHub (primary
      verified email) and Google (`email_verified`) qualify. Microsoft does not
      send the claim, so Microsoft users with an existing account are asked to
      log in with their password and connect Microsoft from Settings >
      Connections. Covered by tests in
      `app/routes/_auth+/auth.$provider.callback.test.ts`.
