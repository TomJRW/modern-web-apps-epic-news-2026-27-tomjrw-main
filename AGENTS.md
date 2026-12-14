# AGENTS.md

Guidance for AI coding agents working in this repo.

## What this is

Epic News — a Transformers-news community site built on the
[Epic Stack](https://github.com/epicweb-dev/epic-stack): React Router v7
(framework mode, formerly Remix), Prisma + SQLite, Tailwind CSS v4. Routes
live in `app/routes` using Epic Stack's flat-routes convention (`_auth+`,
`_marketing+`, `settings+`, `admin+`, `users+`, `resources+` — the `+`
suffix marks a folder as a route group, not URL-visible).

Read `docs/devlog.md` and `docs/design.md` for the history/rationale behind
the current homepage, comments/moderation, and RBAC implementation before
assuming something is a bug — a lot of non-obvious decisions are explained
there.

## Running it

Two ways to run the app; both use the same SQLite-backed dev server with
`MOCKS=true` (GitHub OAuth, email sending, and S3 image storage are all
mocked — no real external accounts needed).

**Local (fastest for iterating):**
```sh
npm i
npm run setup      # build + migrate + seed + install playwright browsers
npm run dev        # http://localhost:3000
```

**Docker (matches the containerized dev environment):**
```sh
docker compose up -d --build
```
Serves on **http://localhost:3500** (mapped to the container's port 3000;
see `docker-compose.yml` if that port is taken). The container's
`docker/entrypoint.sh` runs `prisma generate`, `prisma migrate deploy`, and
seeds the DB automatically on first boot (it checks `User` row count, so
re-running `docker compose up` is safe and won't re-seed). The SQLite file
lives in the named volume `db-data`, not on the host — `docker compose down
-v` wipes it.

- `docker compose logs -f web` to follow the dev server.
- `docker compose exec web sh` for a shell in the running container.
- Vite's HMR websocket is not exposed through the compose port mapping, so
  expect `WebSocket closed without opened` console noise in the browser
  when using the Docker URL — harmless, hot reload still works via Vite's
  fallback; everything else functions normally.

## Auth

Login is at `/login` (session cookie + optional WebAuthn passkey + mocked
GitHub OAuth). After `npm run setup` / the Docker entrypoint seeds the DB,
these accounts exist and work against either the local or Docker server:

- **Admin**: `kody` / `kodylovesyou` (email `kody@kcd.dev`) — full
  permissions (the `admin` role), used for moderation/admin+ routes.
  Signing in redirects to `/` and the header's user-menu link
  (`/users/kody`) replaces the "Log In" button — that's the surest signal
  auth actually worked end-to-end, more reliable than checking for a
  redirect alone.
- **Editor**: username `editor` — the `editor` role: writes articles that
  stay "Awaiting approval" until an admin approves them at `/admin/articles`.
- **User**: username `reader` — the plain `user` role: reads and comments.
  Passwords for both are fixed in `prisma/seed.ts`.
- Five other seeded reader accounts exist with random faker-generated
  usernames/passwords (see `prisma/seed.ts` — `createUser`/`createPassword`
  in `tests/db-utils.ts`); `kody` is the only account with a fixed,
  memorable password, so use it for manual/agent testing.

Three access levels: `admin` (IT — everything, plus `/admin/users` to change
anyone's level and `/admin/articles` to approve/reject articles), `editor`
(own articles only, never auto-published) and `user` (comment only). Public
queries must filter `status: 'APPROVED'` (`app/utils/article-status.ts`).
Single sign-on: GitHub, Google and Microsoft (`app/utils/connections.tsx`,
`app/utils/providers/`); all three are mocked when their `*_CLIENT_ID` starts
with `MOCK_`. `docs/roles-and-sso-proof.md` is the screenshot proof, produced
by `node docs/proof/run-proof.mjs <base-url>`.

Auth internals: `app/utils/auth.server.ts` (session creation/verification),
`app/utils/session.server.ts` (cookie storage), `app/routes/_auth+/` (login,
signup, OAuth callback, WebAuthn), `app/utils/permissions.server.ts` (RBAC
checks used in route loaders/actions). Roles and permissions are rebuilt
from scratch every seed run — see `prisma/seed.ts`.

## Testing

```sh
npm run test             # vitest unit/component tests (watch mode)
npm run test -- --run    # single run, non-interactive — prefer this one
npm run typecheck        # react-router typegen + tsc --noEmit
npm run lint
npm run test:e2e:run     # playwright e2e, headless (builds first)
npm run validate         # typecheck + lint + unit + e2e, all together
npm run test:safeguards  # security/validation/performance checks against a RUNNING site
                         # (SAFEGUARDS_BASE_URL=http://localhost:3500 for Docker) - see docs/ai-safeguards.md
```
Current state: unit tests 27/27, e2e 20/20, `test:safeguards` 64/64. Keep them green.

- **Unit tests** need the isolated test database `tests/prisma/base.db`. The
  Vitest setup builds it with `prisma migrate reset`, which Prisma blocks for
  AI agents without the user's explicit consent. Don't bypass that. A
  non-destructive way to create the file is
  `DATABASE_URL="file:$PWD/tests/prisma/base.db" npx prisma migrate deploy`.
  Delete `tests/prisma/` afterwards; never leave an empty `base.db`.
- **E2E** (`tests/e2e`, mocks in `tests/mocks`) runs against `npm run dev`
  (`playwright.config.ts`, one worker on purpose: tests share the database and
  the GitHub mock file). To protect the real dev data, run it on a copy:
  `cp prisma/data.db tests/prisma/e2e.db` then
  `PORT=3601 DATABASE_URL="file:$PWD/tests/prisma/e2e.db?connection_limit=1" DATABASE_PATH="$PWD/tests/prisma/e2e.db" npx playwright test`.
  Use `openUserMenu(page, /logout/i)` from `tests/playwright-utils.ts` to open
  the account menu; a plain click is flaky. `login({ role: 'admin' })` creates
  a signed-in admin (only admins can create articles).
- Running tests regenerates image-cache files under `tests/fixtures/`; don't
  commit the test-run junk (random names, `downloaded-file`, `cute-koala`).
- When you change UI text, roles or permissions, update the tests that name
  them: the profile unit test and the e2e login/menu selectors broke exactly
  this way.

## Conventions

- Path aliases: `#app/*` → `app/*`, `#tests/*` → `tests/*` (see
  `package.json` `imports` and `vite.config.ts`). Use these, not deep
  relative imports, for anything outside the current directory.
- Components follow a loose atomic-design split under `app/components`:
  `ui/` (shadcn-derived primitives — `Button`, `Icon`, etc.), `atoms/`,
  `molecules/`, `organisms/` (e.g. `HeaderWithSearch`, `Footer`,
  `TrendingTicker`). Shared components cascade site-wide styling — check
  `app/components/ui/button.tsx` and `app/styles/tailwind.css` before
  adding one-off styles, since most visual changes belong in the shared
  component or the Tailwind `@theme`/`@layer base` tokens, not per-page CSS.
- Icons come from a generated sprite (`app/components/ui/icons/sprite.svg`,
  built by `vite-plugin-icons-spritesheet`). `IconName` is typed as a plain
  `string` fallback with no compile-time validation — grep the sprite or
  the source `.svg` filename before trusting an icon name exists.
- Formatting/linting: `@epic-web/config` presets for both Prettier and
  ESLint (`eslint.config.js`, the `prettier` key in `package.json`) — run
  `npm run format` / `npm run lint` rather than hand-tuning style.
- Server-only code is suffixed `.server.ts`/`.server.tsx` (enforced by
  `vite-env-only`) — don't import it from client-rendered code paths.

## Gotchas

- `prisma/data.db` (local) and the Docker `db-data` volume are independent
  databases — seeding one doesn't affect the other, and the two servers
  (`localhost:3000` local vs `localhost:3500` Docker) can have different
  users/content if you've seeded/migrated one but not the other.
- The CSP in `app/entry.server.tsx` is `reportOnly: true` — violations show
  as console warnings, not hard failures. Don't assume a missing CSP error
  in dev means a new external resource (fonts, scripts) is actually
  permitted; check the directive was added before shipping.
- `types/icon-name.d.ts` makes `IconName` a bare `string` — see Conventions
  above.
- Tailwind: `cn()` (tailwind-merge) drops the custom `text-body-*` size
  classes when a text colour class is in the same call. Use an arbitrary size
  such as `text-[12px] leading-4` instead.
- Don't touch `other/cache.db`: it's a git-ignored runtime cache recreated on
  start. Port 3000 on the maintainer's Mac is often taken by another project;
  this app's own preview runs on 3600 (`.claude/launch.json`).

## Single sign-on (real providers)

- Mock providers are used when `*_CLIENT_ID` starts with `MOCK_`. Real GitHub
  needs `GITHUB_CLIENT_ID/_SECRET/_REDIRECT_URI` and, for usernames on the
  Connections page, `GITHUB_TOKEN`. The GitHub strategy must request the
  `user:email` scope (the mock hides a missing one). GitHub's callback URL must
  match host and port exactly; the OAuth app has both `:3000` and `:3600`.
- Accounts are linked to an existing user by email **only** if the provider
  confirms the email (`emailVerified` on `ProviderUser`). Microsoft sends no
  such claim, so it never auto-links. Don't loosen this: it prevents account
  takeover. Tests: `app/routes/_auth+/auth.$provider.callback.test.ts`.
- Status and steps left (Google, Microsoft, production): `TODO.md`.

## Repository and secrets (the repo is public)

- Public repo: `TomJRW/modern-web-apps-epic-news-2026-27-tomjrw-main` (remote
  `tomjrw`; local `main` tracks it). `origin` is a private mirror on the
  DpzLuna account with older history; `starter` is the course repo. Pushing to
  `tomjrw` needs the TomJRW login: `gh auth switch --user TomJRW`, push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential'`,
  then switch back to DpzLuna.
- Never commit `.env`, client secrets, tokens or real personal data. Commit
  author emails are public: use the no-reply address for the DpzLuna account.
- End commits with the Co-Authored-By trailer for the model used.

## Where things are documented

`docs/ai-safeguards.md` (the safeguard suite and why it exists),
`docs/roles-and-sso-proof.md`, `docs/docker-setup.md`, `docs/design.md`,
`docs/devlog.md`, `TODO.md` (open work: real SSO, enforcing the CSP, running
the safeguards against a production build).

## Comments, spam and article images

- Comment and reply forms submit through `useFetcher` (`articles.$articleId.tsx`)
  so a sent reply shows at once, greyed out and marked "Awaiting approval", and
  the reply box closes. Clear only the textarea after sending: `form.reset()`
  also wipes the hidden CSRF and honeypot fields and the next send gets a 403.
- Spam protection on comments: CSRF token, honeypot fields (`HoneypotInputs` +
  `checkHoneypot`), a limit of 5 comments a minute and 20 waiting for approval
  per user, and a check that a reply targets a published top-level comment on
  the same article. Account creation: `/signup` sends an email verification
  code first, with CSRF, honeypot and a 10-per-minute rate limit.
- Search can be narrowed with `?category=toys|media|games` (unknown values are
  ignored). The header search has a category dropdown.
- Article images can be uploaded or given as a link. Links are downloaded by
  the server and stored as its own copy (`app/utils/remote-image.server.ts`),
  with SSRF protection (no private addresses, redirects re-checked, type and
  3 MB limits). Don't label new editor fields with the word "image": the e2e
  tests find the file inputs with `getByLabel('image')`.
