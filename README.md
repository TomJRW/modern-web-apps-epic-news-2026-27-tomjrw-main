<div align="center">

<h1><a href="https://www.epicweb.dev/epic-stack">📰 Transformers.Games 📰</a></h1>

A Transformers fan-news site — articles, comments, and moderation — built as a real, working learning project.

![React Router](https://img.shields.io/badge/React_Router-7-CA4245?logo=reactrouter&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)

</div>

---

## What is this?

**Transformers.Games** is a small newspaper-style website: readers browse
articles across Toys, Media, and Games categories, log in, leave comments,
and admins publish stories and moderate the comment queue.

It's **not** a toy demo — it has real user accounts, a real database, image
handling, and permissions, just like a production app would.

## Why it was made

This project is a **teaching tool** for the BSc Web Apps module. Instead of
learning from fake snippets, students get a full codebase to read, run, break,
and extend — covering the things real apps need:

- Logging in (passwords, passkeys, and GitHub, Google and Microsoft sign-in — mocked by default, GitHub also tested for real)
- Storing and relating data (articles, comments, images, users, roles)
- Who's allowed to do what (readers vs. admins)
- Moderating user content before it goes live

It's built on top of the [**Epic Stack**](https://github.com/epicweb-dev/epic-stack),
a battle-tested starter kit by Kent C. Dodds — so the fundamentals follow
current, real-world React Router patterns rather than one-off tutorial code.

## Screenshots

**Homepage** — glassmorphism UI, floating nav, trending-across-categories feed.

<table>
<tr>
<td width="60%"><img src="readme/screenshots/homepage-desktop.png" alt="Homepage on desktop"></td>
<td width="20%"><img src="readme/screenshots/homepage-tablet.png" alt="Homepage on tablet"></td>
<td width="20%"><img src="readme/screenshots/homepage-mobile.png" alt="Homepage on mobile"></td>
</tr>
<tr>
<td align="center">Desktop</td>
<td align="center">Tablet</td>
<td align="center">Mobile</td>
</tr>
</table>

**About page** — "Built by fans, for fans", the team (built from the database) and three values cards.

<img src="readme/screenshots/about-desktop.png" alt="About page on desktop" width="70%">

More pages (category feeds, login, settings, article view, admin moderation)
follow the same dark glass/aurora design language — see `docs/design.md`.

## How it works

The site is **server-rendered**: every page is built on the server, sent to
the browser as HTML, then "hydrated" so it feels instant afterwards. No
separate backend API — one app does both.

```mermaid
flowchart LR
    A[🧑 Browser] -- "clicks a link" --> B[React Router server]
    B -- "loader: fetch data" --> C[Prisma ORM]
    C --> D[(SQLite database)]
    B -- "checks session cookie" --> E[Auth]
    B -- "renders page" --> A
```

**Logging in** supports three methods, all ending the same way — a session
cookie that keeps you logged in:

```mermaid
flowchart LR
    A((Visitor)) --> B{How do they log in?}
    B -- "username + password" --> C[Session created]
    B -- "passkey / WebAuthn" --> C
    B -- "GitHub / Google / Microsoft" --> C
    C --> D[✅ Logged in, redirected home]
```

**Publishing and moderation** keeps readers and admins on separate rails, so
nothing a reader posts appears publicly without a check:

```mermaid
flowchart TD
    A[👤 Admin writes an article] --> B[Saved with its images]
    B --> C[📰 Shown on the homepage]
    D[🙋 Reader posts a comment] --> E{Admin reviews it}
    E -- approve --> F[💬 Visible to everyone]
    E -- reject --> G[🚫 Hidden, reader notified]
```

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Framework | [React Router v7](https://reactrouter.com/) | Modern, server-rendered React, file-based routes |
| Language | TypeScript | Catches mistakes before they ship |
| Styling | Tailwind CSS v4 | Fast, consistent styling with design tokens |
| Database | SQLite + [Prisma](https://www.prisma.io/) | Simple to run locally, type-safe queries |
| Auth | Cookies, WebAuthn passkeys, GitHub/Google/Microsoft sign-in (mocked by default) | Covers the real ways people log in |
| Images | [openimg](https://github.com/andrelandgraf/openimg) + mocked S3 | Resizes/optimises images without a real cloud bucket |
| Testing | Vitest (unit), Playwright (end-to-end) and a safeguard suite (security, validation, SEO, performance) | Confidence the app actually works |
| Dev environment | Vite, optional Docker setup | Run it locally or in a container — same result |

## Run it (Docker - recommended)

Needs only [Docker Desktop](https://www.docker.com/products/docker-desktop/)
and Git. No Node, no `.env` file, no API keys.

```sh
git clone https://github.com/TomJRW/modern-web-apps-epic-news-2026-27-tomjrw-main.git
cd modern-web-apps-epic-news-2026-27-tomjrw-main
docker compose up
```

Wait for `Database ready:` in the output (a few minutes the first time), then
open **<http://localhost:3500>**.

That one command builds the app, creates the database, and fills it with 48
published articles (scroll the homepage to see more load in), 1 article waiting
for approval, 52 comments in reply threads, and these logins:

| Role | Username | Password | Can do |
|---|---|---|---|
| Admin | `kody` | `kodylovesyou` | Everything: approve articles and comments, manage users |
| Editor | `editor` | `editorwritesnews` | Write articles and submit them for approval |
| User | `reader` | `readerlovesnews` | Read and comment |

The GitHub, Google and Microsoft sign-in buttons also work - they use built-in
fake providers, so no real accounts are needed.

| To | Run |
|---|---|
| Stop | `Ctrl + C`, or `docker compose down` |
| Reset to fresh demo data | `docker compose down -v` then `docker compose up` |
| Rebuild after pulling new code | `docker compose up --build` |

More detail and troubleshooting: [docs/docker-setup.md](docs/docker-setup.md).

## Run it (without Docker)

Needs [Node 22](https://nodejs.org/).

```sh
cp .env.example .env
npm install
npm run setup
npm run dev
```

Open **<http://localhost:3000>**. Same articles and logins as above
(`npm run setup` builds the database and fills it).

On Windows, if Git reports `Filename too long`, run `npm run fix:long-paths`
once and clone again.

## Run the tests

| What | Command |
|---|---|
| Unit tests (27) | `npm test -- --run` |
| End-to-end tests (20) | `npm run test:e2e:run` (builds first; one worker on purpose) |
| Security, validation, SEO and performance checks (64) against a running site | `npm run test:safeguards` (`SAFEGUARDS_BASE_URL=http://localhost:3500` for Docker) |
| Lint and types | `npm run lint` and `npm run typecheck` |

The safeguard suite is explained in [`docs/ai-safeguards.md`](docs/ai-safeguards.md).
Known open items (one type error, one lint error, dependency advisories, a
report-only content security policy) are listed in [`TODO.md`](TODO.md).

## Real sign-in (GitHub, Google, Microsoft)

By default the three buttons use fake providers. To use real ones, register an
OAuth app with each provider, set its callback to
`<site address>/auth/<provider>/callback`, and put the client ID, secret and
redirect URI in a git-ignored `.env` (names in `.env.example`; GitHub also
wants `GITHUB_TOKEN`). A client ID starting with `MOCK_` keeps the fake
provider. GitHub and Google have been tested for real; Microsoft has not. A
sign-in is only linked to an existing account by email when the provider says
the email is verified. Step by step: [`TODO.md`](TODO.md).

## Docs

- 📘 [Code Monster guide](https://gedsargent.github.io/code-monster/guides/epic-news/root-tsx/) — turn this starter into a fully featured news site, step by step.
- 🗺️ [`docs/design.md`](docs/design.md) — the design decisions behind the look and layout.
- 🐳 [`docs/docker-setup.md`](docs/docker-setup.md) — run the site with Docker, with all articles and logins ready.
- 🔐 [`docs/roles-and-sso-proof.md`](docs/roles-and-sso-proof.md) — proof of the admin / editor / user roles and single sign-on working.
- 🛡️ [`docs/ai-safeguards.md`](docs/ai-safeguards.md) — the security, validation, SEO and performance test suite that checks AI-written code (`npm run test:safeguards`).
- ⭐ [`docs/extra-credit.md`](docs/extra-credit.md) — the extra-credit items (single sign-on, advanced grid, light/dark mode, parallax hero) and where each one lives.
- 🤖 [`AGENTS.md`](AGENTS.md) — notes for AI coding tools working in this repo (how to run tests, conventions, gotchas).
- ✅ [`TODO.md`](TODO.md) — what is left before going live (real single sign-on, etc.).
- 📓 [`docs/devlog.md`](docs/devlog.md) — a running log of what was built and why, with more diagrams.

## Credits

This starter code is built on top of the excellent
[Epic Stack](https://github.com/epicweb-dev/epic-stack), developed by
Kent C. Dodds. If you want to dive deeper into its inner workings,
[read the docs](https://github.com/epicweb-dev/epic-stack/blob/main/docs)
(please 🙏).
