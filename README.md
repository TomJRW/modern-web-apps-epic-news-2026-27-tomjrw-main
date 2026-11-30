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

- Logging in (passwords, passkeys, and GitHub login — the last two safely mocked for development)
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

**About page** — team cards and a short site manifesto.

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
    B -- "GitHub login - mocked" --> C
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
| Auth | Cookies, WebAuthn passkeys, GitHub OAuth (mocked) | Covers the real ways people log in |
| Images | [openimg](https://github.com/andrelandgraf/openimg) + mocked S3 | Resizes/optimises images without a real cloud bucket |
| Testing | Vitest (unit) + Playwright (end-to-end) | Confidence the app actually works |
| Dev environment | Vite, optional Docker setup | Run it locally or in a container — same result |

## Getting started

1. Duplicate the file `.env.example`, and rename the copy to `.env`
2. Open a new terminal from the Webstorm sidebar.
   ![Open Webstorm Terminal](/readme/webp/webstorm-terminal.webp)
3. In your new terminal, type the following and hit return:

   ```sh
   npm i
   ```

   This process will take a while, so be patient 😴⏰

4. Once you see the message that everything has been installed, type the
   following into the terminal and hit return:

   ```sh
   npm run setup
   ```

   Again, this will take a while, so be patient 😴⏰

5. Finally, from the terminal again, type:

   ```sh
   npm run dev
   ```

The site will be running at **http://localhost:3000**.

### Seeing `Filename too long` errors on Windows?

Some test image files have very long paths, and Git on Windows refuses to
handle them unless long paths are turned on. To fix it, choose **Enable Git
long paths** from the run configurations menu at the top of Webstorm and press
the green ▶ Run button. You can also type this into the terminal instead:

```sh
npm run fix:long-paths
```

You only need to do this once on each Windows account.

## Docs

- 📘 [Code Monster guide](https://gedsargent.github.io/code-monster/guides/epic-news/root-tsx/) — turn this starter into a fully featured news site, step by step.
- 🗺️ [`docs/design.md`](docs/design.md) — the design decisions behind the look and layout.
- 📓 [`docs/devlog.md`](docs/devlog.md) — a running log of what was built and why, with more diagrams.

## Credits

This starter code is built on top of the excellent
[Epic Stack](https://github.com/epicweb-dev/epic-stack), developed by
Kent C. Dodds. If you want to dive deeper into its inner workings,
[read the docs](https://github.com/epicweb-dev/epic-stack/blob/main/docs)
(please 🙏).
