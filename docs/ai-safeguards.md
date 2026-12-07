# AI safeguards: how AI-written code is checked before it ships

Much of this site was written with an AI coding assistant. This page shows
the checks that stand between "the AI wrote it" and "it is safe to run": a
test suite that attacks, misuses, inspects and times the running site, and fails loudly
when a safeguard is missing.

The rule behind it: **AI output is treated as untrusted until a test that a
person can read has proved it.** The suite tests the running site from the
outside, exactly as a visitor or attacker would, so it does not matter who or
what wrote the code underneath.

## Run it

Start the site first (Docker or `npm run dev`), then:

```sh
SAFEGUARDS_BASE_URL=http://localhost:3500 npm run test:safeguards
```

Use `http://localhost:3000` (the default) for `npm run dev`. The first time,
run `npx playwright install chromium`.

It finishes in about half a minute and writes three things to `safeguards-report/`:

| File | What it is |
|---|---|
| `summary.md` | One table per area: every safeguard, pass or fail, and the measured numbers. The page to show people |
| `html/` | Full interactive report (`npx playwright show-report safeguards-report/html`) |
| `results.json` | Machine-readable results for CI |

A real run against the local dev site is saved as
[`ai-safeguards-sample-report.md`](ai-safeguards-sample-report.md).

The suite only reads pages and sends requests the site is supposed to refuse.
It does not create, change or delete any content, so it is safe to point at
any copy of the site that has the demo accounts.

## What it checks (64 checks)

### Security - 25 checks

| Risk | What the test does | File |
|---|---|---|
| Someone reaches admin pages without permission | Opens every admin page signed out, as the reader and as the editor; expects a redirect to login or a refusal each time, and confirms the admin still gets in | `security.access-control.test.ts` |
| An editor edits someone else's article | Editor requests the edit page of an admin's article; expects a refusal | same |
| Unapproved content leaks | Finds the article and a comment waiting for approval, then looks for them as a signed-out visitor; the article must be "not found" and the comment must not be on the page | same |
| Forged form posts (CSRF) | Posts a comment with a valid login but no anti-forgery token; expects a refusal | `security.hardening.test.ts` |
| Script injection (XSS) | Searches for `<script>` and `onerror=` payloads; they must appear as plain text and no script may run | same |
| SQL injection | Searches for `' OR 1=1; DROP TABLE Article; --`; expects 0 results and the articles still there afterwards | same |
| Phishing through the login link | Logs in with `redirectTo=https://evil.example`; must stay on this site | same |
| Stolen sessions | The session cookie must be HttpOnly, SameSite=Lax and invisible to page scripts | same |
| Account discovery | A wrong password and an unknown username must give the identical error | same |
| Leaked secrets | Page HTML and data responses must not contain secret names, password hashes or email addresses | same |
| Missing browser protections | Checks the security headers, the content security policy and that rate limiting is switched on | same |

### Validation - 15 checks

| Risk | What the test does |
|---|---|
| Bad data saved | Empty comment, 2,001-character comment (sent past the browser's own check, so the server has to refuse it), empty article, invalid signup email, illegal username characters |
| Crashes from odd URLs | `?skip=` with letters, negatives, huge numbers, a null byte and SQL; a 4,000-character search |
| Error pages that leak internals | Unknown category, user and article must give a clean 404 with no stack trace |

### Search engines (SEO) - 13 checks

| Risk | What the test does |
|---|---|
| Pages search engines can't describe | Every public page must have a title (65 characters at most), a description (160 at most), a canonical link, exactly one main heading and a language |
| Duplicate listings | Titles and descriptions must be different on every page |
| Poor link previews | An article must carry preview tags (title, description, image, address) and `NewsArticle` structured data matching the page |
| Unreadable images | No image without alt text |
| Private or junk pages indexed | Search results, login and signup must be marked "noindex"; the sitemap must list published articles and no admin, account or placeholder pages; `robots.txt` must block admin and account pages |
| Slow first paint | The homepage's main image must be loaded first, not lazily |

### Performance - 11 checks

| Budget | Limit |
|---|---|
| Server response for `/`, `/toys`, `/about` (median of 5) | 500 ms |
| Largest image painted on the homepage (LCP) | 2.5 s |
| Layout movement while loading (CLS) | 0.1 |
| 20 visitors at once | all served, slowest under 3 s |
| Articles on first load | 13 at most - never the whole database |
| Next page when scrolling | one request under 60 KB |
| Images | AVIF or WebP, resized, largest under 400 KB, 1.5 MB in total |
| Homepage HTML | 150 KB |
| Browser errors on `/`, `/toys`, `/about` | none |

Limits are for a production build. For a slow machine or a dev server, relax
the time limits with `SAFEGUARDS_PERF_MULTIPLIER=4`.

## It has already caught a real bug

The first run failed five checks. The homepage's infinite-scroll code (written
by the AI assistant) passed the `skip` value from the URL straight to the
database. `/?skip=abc`, `/?skip=-5` and similar all crashed the page with a
500 error - something any visitor could trigger by editing the address bar.

The fix (in `app/routes/_marketing+/index.tsx`) turns anything that is not a
sensible whole number into 0. The checks that failed now pass and will fail
again if that guard is ever removed.

## Other safeguards in this project

- **Type checking and linting** - `npm run typecheck` and `npm run lint` run
  on all code, AI-written or not.
- **Destructive commands need a person** - Prisma refuses to let an AI agent
  reset a database without explicit human consent. That block was hit during
  this project and was respected, not worked around.
- **Roles enforced on the server** - every admin and editor action checks
  permissions in the route itself (`app/utils/permissions.server.ts`), so
  hiding a button is never the only protection.
- **No real secrets in the repo** - Docker runs with mock values, and real
  keys go in a git-ignored `.env`.
- **Human review** - every change was looked at in the browser and committed
  with a message saying what it does.

## What this suite does not prove

- It is not a penetration test or a load test. It covers the common, known
  ways sites like this fail.
- Rate limiting is only checked for being switched on, not for its limits.
  Development mode sets them very high on purpose.
- The content security policy currently runs in report-only mode, so it
  reports violations without blocking them. The test accepts either mode.
- It needs the demo accounts from the seed. To use other accounts, set
  `SAFEGUARDS_ADMIN_USER` / `SAFEGUARDS_ADMIN_PASSWORD` (and the `EDITOR` and
  `READER` equivalents).
