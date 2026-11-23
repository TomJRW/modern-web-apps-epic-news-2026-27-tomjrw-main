# Epic News — Devlog

A running record of everything built in this session, in the order it
happened, plus a few simple diagrams of how the pieces fit together.

## 1. Getting the starter scaffold actually running

The repo started from the Epic Stack "articles" starter, but two things
meant nothing rendered at all:

- `app/root.tsx` had no `<Outlet />` — it just hard-coded a "Welcome to
  Epic News!" heading, so no route could ever show.
- `app/routes/_index.tsx` was a leftover "Hello from…" placeholder sitting
  at the same `/` path as the real homepage, silently winning the route
  conflict.

Fixed by wiring `root.tsx` up properly (header, `<Outlet />`, footer, toast
notifications) and deleting the placeholder index route.

Also found that `prisma/seed.ts` tried to connect users to `Role` rows that
were never created anywhere in the codebase — `npm run setup` would have
failed on a completely fresh clone. Added the missing permission/role
seeding (see the RBAC diagram below).

## 2. Comments, moderation, and permissions

Added a `Comment` model (`prisma/schema.prisma`) with a moderation `status`
and an optional `parentId` self-relation for replies. Built on top of the
existing role/permission system rather than inventing a new one:

- **Readers** (`user` role): read articles, create/delete their own comments.
- **Admin** (`admin` role): everything, including publishing articles and
  moderating comments.

New routes:

| Route | Who | What |
|---|---|---|
| `/admin/comments` | admin only | approve/reject pending comments |
| `/users/:username/inbox` | that user only | replies to your comments |
| `/users/:username/comments` | that user only | your comment history + status |
| `/users/:username/articles/new`, `.../edit` | admin only | publish/edit articles |

Article creation/editing now requires the `create:article:any` /
`update:article:any` permission instead of just being logged in — this is
the "admin only to make new posts" requirement. Caught and fixed a real bug
here: the two admin-only routes didn't have a 403 error handler, so a
non-admin hitting them crashed to a 500 instead of a clean "not allowed"
page.

## 3. Homepage and visual design

Reworked the homepage into an actual news feed (latest articles, one
headline + a grid) and gave the header a bold wordmark, matching the dark
navy/blue aesthetic of the reference image. Full reasoning in
[`docs/design.md`](./design.md); mockups of the three key screens, annotated
with which design principle applies where, are published at:
https://claude.ai/code/artifact/8926420a-049e-4b2b-ab30-6760d2817adc

## 4. Re-theming with real Transformers content

All seed content was switched from AI-generated koala images to real,
current (November 2026) Transformers news and press photography:

- Searched for "Transformers news November 2026" and pulled real stories —
  the Fleer × Upper Deck 40th Anniversary trading card set, the Blokees
  Yearly Edition 2027 reveal, the Skybound comics release, the free
  YouTube stream of the original movie, the *Eternal War* mobile game
  launch, and the Studio Series Nautica packaging leak.
- Downloaded the actual press images for those stories from
  `news.tfw2005.com` into `tests/fixtures/images/transformers/` and used
  them as article hero images and reader avatars (each of the 5 seeded
  readers gets a different Autobot character card as their avatar).
- Rewrote every seeded article's title and body around the real story,
  including two personal/op-ed style posts ("My Blokees Build Weekend",
  an Autobots Spotlight opinion piece) to keep the site feeling like a
  real community, not just a press-release mirror.

Sources: [Transformers News of the Week](https://tformers.com/57902),
[Upper Deck 40th Anniversary cards](https://news.tfw2005.com/2026/11/20/upper-deck-the-transformers-the-movie-40th-anniversary-trading-card-set-new-images-578950),
[Blokees Yearly Edition 2027](https://news.tfw2005.com/2026/11/20/blokees-yearly-edition-2027-revealed-579004).

## 5. Docker

Added a local-dev Docker setup (separate from `other/Dockerfile`, which is
a production/Fly.io/LiteFS build that needs a FUSE mount and isn't
practical for plain `docker compose`):

- `Dockerfile.dev` — a plain Node image that runs the normal dev server.
- `docker/entrypoint.sh` — generates the Prisma client, applies migrations,
  and seeds the database on first boot (checked via an actual `SELECT
  count(*) FROM User`, not file size — a migrated SQLite file is never
  0 bytes, so that was the first thing that looked right and wasn't).
- `docker-compose.yml` — one `web` service, with the SQLite database
  living in a named volume so it survives `docker compose down` /
  `up` cycles.

```sh
docker compose up --build
# site is then at http://localhost:3500 (3000 was already taken locally)
```

## System diagrams

**Request flow** — who talks to whom for a normal page view and for a
form submission (e.g. posting a comment):

```mermaid
flowchart LR
    Browser -->|GET /users/x/articles/y| Loader["Route loader\n(React Router v7)"]
    Browser -->|POST form| Action["Route action\n(React Router v7)"]
    Loader --> Prisma["Prisma Client"]
    Action --> Prisma
    Prisma --> SQLite[("SQLite\ndata.db")]
    Loader -->|HTML + data| Browser
    Action -->|redirect + toast| Browser
```

**Role-based permissions** — how a request gets allowed or blocked:

```mermaid
flowchart TD
    U[User makes a request] --> S{Logged in?}
    S -- no --> R404["Public pages only\n(approved comments, articles)"]
    S -- yes --> P[Look up their Roles]
    P --> Perm[Each Role has a set\nof Permissions]
    Perm --> C{"Permission matches?\ne.g. create:comment:own"}
    C -- yes --> Allow[Request proceeds]
    C -- no --> Deny["403 Forbidden\n(own ErrorBoundary per route)"]
```

**Comment moderation lifecycle:**

```mermaid
stateDiagram-v2
    [*] --> PENDING: reader submits a comment
    PENDING --> APPROVED: admin clicks Approve
    PENDING --> REJECTED: admin clicks Reject
    APPROVED --> [*]: visible on the article + reader's inbox (if a reply)
    REJECTED --> [*]: visible only in the author's own comment history
```

**Docker Compose layout:**

```mermaid
flowchart TB
    subgraph Host machine
        Vol[("Named volume\ndb-data")]
    end
    subgraph "Docker Compose: web service"
        App["Node + React Router dev server\n(port 3000 in container)"]
        App -->|reads/writes| Vol
    end
    Vol -.persists across restarts.-> App
    Host3500["localhost:3500"] -->|port mapped| App
```

## 6. A quiet but important `.gitignore` fix

While adding the Transformers images, found that `.gitignore` blanket-excluded
the entire `tests/fixtures` folder - not just the runtime-generated mock
storage it was meant for, but every static seed image (the original koalas,
user avatars, and now the Transformers press photos too). None of it had
ever actually been committed. Left as-is, pushing this repo to GitHub and
cloning it fresh would have shipped a site with every image broken - a
direct problem for "the URL of your GitHub repository that hosts the
working version." Narrowed the rule to only the genuinely dynamic paths
(`tests/fixtures/uploaded`, the generated GitHub mock user JSON) so the real
seed images commit normally. **This needs an actual `git add` + commit** to
take effect - nothing in this session commits on your behalf.

## Known gaps / follow-ups

- **Figma:** actual Figma access needs a one-time browser OAuth step that
  wasn't completed during this session, so the "Figma web designs"
  deliverable is the published mockup artifact linked above, not a `.fig`
  file. See `docs/design.md` for the full note.
- **`tests/e2e/article-images.test.ts`** logs in as a plain user and tries
  to create an article — now that only admins can publish, this test needs
  updating to log in as an admin (or the login helper needs an `isAdmin`
  option) before it'll pass again.
- **`npm audit`** reports a number of vulnerabilities in transitive
  dependencies, inherited from the starter template; not addressed in this
  session since none are in code paths this feature touched.
- The production `other/Dockerfile` (Fly.io/LiteFS) was left as-is;
  `Dockerfile.dev` is a separate, local-only setup.
