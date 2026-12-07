# Run Epic News with Docker

One command gives you the whole site: the app, the database, every demo
article and comment, and ready-made login accounts. You do **not** need
Node, a `.env` file or any API keys.

## What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (open it
  and wait until it says it is running)
- [Git](https://git-scm.com/downloads)

## Steps

1. Get the code:

   ```sh
   git clone https://github.com/DpzLuna/modern-web-apps-epic-news-2026-27-tomjrw-main.git
   cd modern-web-apps-epic-news-2026-27-tomjrw-main
   ```

2. Start it:

   ```sh
   docker compose up
   ```

   The first run takes a few minutes while it installs everything. It is
   ready when you see `Database ready:` followed by the counts of users,
   articles and comments.

3. Open <http://localhost:3500> and log in with one of the accounts below.

To stop it, press `Ctrl + C` (or run `docker compose down`). Your data is
kept for next time.

## Logins

These accounts are created automatically the first time the site starts.
They are demo accounts for local use only.

| Role | Username | Password | What they can do |
|---|---|---|---|
| **Admin** (IT / overall admin) | `kody` | `kodylovesyou` | Everything: approve or reject articles and comments, manage users and roles, write articles |
| **Editor** | `editor` | `editorwritesnews` | Write articles and submit them for admin approval |
| **User** (reader) | `reader` | `readerlovesnews` | Read articles and post comments (comments wait for admin approval) |

Log in at <http://localhost:3500/login>.

### Single sign-on (GitHub, Google, Microsoft)

The three sign-in buttons on the login page work without any real accounts:
inside Docker they are connected to built-in fake providers, and nothing is
sent to GitHub, Google or Microsoft.

- **GitHub** signs you straight in as the admin, `kody` (that account has a
  GitHub connection already)
- **Google** and **Microsoft** take you to a short "Welcome aboard" form
  that creates a new **User** account for that provider's demo person

## What is in the database

The database is filled from `prisma/seed.ts` on first start:

- **Articles** - 48 published articles (12 Transformers news stories plus
  36 archive guides and opinion pieces, across toys, media and games) with
  their images, plus 1 article from the editor that is still **waiting for
  approval**. The homepage shows 13 to start and loads 10 more each time you scroll down
- **Comments** - 52 comments in 18 threads across the articles: replies
  between the admin, editor, reader and community members, plus a few still
  **waiting for approval** and one rejected. Each login has something in
  **My comments** and its **Inbox** (replies to its comments)
- **Accounts** - the three logins above, plus 5 community members that
  appear on the About page
- **Roles and permissions** - `admin`, `editor` and `user`

Good places to look once you are logged in as `kody`:

| Page | Address |
|---|---|
| Approve / reject articles | <http://localhost:3500/admin/articles> |
| Approve / reject comments | <http://localhost:3500/admin/comments> |
| Users and roles | <http://localhost:3500/admin/users> |

## Reset to a clean copy

To throw away your changes and get the original demo content back:

```sh
docker compose down -v
docker compose up
```

(`-v` deletes the saved database, so it is rebuilt and refilled on the next
start.)

## If something goes wrong

| Problem | Fix |
|---|---|
| `port is already allocated` | Something else is using port 3500. In `docker-compose.yml` change `'3500:3000'` to e.g. `'3501:3000'`, then use <http://localhost:3501> |
| `Cannot connect to the Docker daemon` | Docker Desktop is not running - open it and try again |
| The page looks out of date after pulling new code | `docker compose up --build` |
| Logins stopped working / data looks odd | Use the reset steps above |

## How it works (short version)

- `docker-compose.yml` - starts one container and holds all the settings
  the app needs (development-only values, with every outside service mocked)
- `Dockerfile.dev` - Node 22 image with the project's packages installed
- `docker/entrypoint.sh` - on every start: builds the database tables
  (`prisma migrate deploy`), fills them from `prisma/seed.ts` if the
  database is empty, then starts the site
- The database lives in a Docker volume called `db-data`, so it survives
  restarts until you run `docker compose down -v`
