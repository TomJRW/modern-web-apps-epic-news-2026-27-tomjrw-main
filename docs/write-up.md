# Epic News — Assignment Write-up

**GitHub repository:** https://github.com/DpzLuna/modern-web-apps-epic-news-2026-27-tomjrw-main

## Web designs

**Design spec:** https://claude.ai/code/artifact/8926420a-049e-4b2b-ab30-6760d2817adc

The visual style was taken from a reference screenshot of a dark,
blue-accented news/community hub. Figma itself needs a one-time OAuth
authorization that wasn't completed during this build, so the three key
screens — Homepage, Article & Comments, and Admin Moderation — are instead
presented as high-fidelity mockups at the link above, built with the site's
real copy and exact colour tokens, with a toggleable annotation layer
pinning each design principle to the element it applies to. The underlying
reasoning — visual hierarchy, a single consistent accent colour, contrast,
proximity grouping, responsive layout, and minimal chrome — is written up in
full in `docs/design.md` and is also visible directly in the running site
(`npm run dev`).

## Why Remix (React Router v7) and React

Epic News is built on React Router v7's "framework mode" (what used to be
called Remix) rather than a client-only React app. Every route file —
`app/routes/users+/$username_+/articles.$articleId.tsx` is a good example —
exports a `loader` that runs on the server and a default component that
renders with that data already available, plus an `action` that handles form
submissions (deleting an article, posting a comment, approving a comment)
server-side. React itself supplies the component model: small, composable
pieces like `Comment`, `CommentForm`, and `UserDropdown` that each own one
piece of UI and re-render only when their own data changes.

**Advantages.** The biggest one for a news site is that pages are rendered
on the server and sent as real HTML, so an article is readable and indexable
before any JavaScript runs — important for a site whose whole purpose is to
be read and shared. Having `loader`/`action` colocated with the route also
keeps data-fetching and page logic in one file instead of split across a
separate API layer and a separate frontend, which matters a lot for a
codebase meant to be approachable for a beginner: to understand the comment
feature, you read one file, not four. Nested routing (the `users+/$username_+/`
folder convention) also maps naturally onto the site's structure — a user's
articles, inbox, and comment history all share one profile layout without
duplicating code.

**Disadvantages and how they were handled.** Framework-mode React Router has
a real learning curve — file-based nested routing, the `+` folder
convention, and the loader/action split are not obvious coming from plain
React. This was mitigated by following the existing convention already in
the codebase instead of introducing a new pattern: every new route
(`admin+/comments.tsx`, `users+/$username_+/inbox.tsx`,
`users+/$username_+/comments.tsx`) copies the shape of an existing route in
the project, so there's one pattern to learn, not several. The other real
disadvantage is that because the server renders pages, every page needs a
running Node server rather than being deployable as static files — handled
here by the existing Epic Stack server setup (`server/dev-server.js`,
`other/Dockerfile`), which was already configured before this feature work
began.

## Why Tailwind CSS

All styling is done with Tailwind utility classes directly in JSX, with a
small set of design tokens (colours, radii, type scale) defined once as CSS
custom properties in `app/styles/tailwind.css` and consumed everywhere via
Tailwind's `@theme` block.

**Advantages.** Utility classes mean there's no separate CSS file to keep in
sync with each component — the styling is right next to the markup it
affects, which is far easier for a beginner to trace than hunting through a
stylesheet for the one selector that's overriding a colour. Centralising the
actual colour values as CSS variables (`--background`, `--primary`, etc.)
gave the benefit of a proper design system — change the dark-mode blue once
and every button, link, and highlight on the site updates — without losing
the "styles live with the markup" benefit of utilities.

**Disadvantages and how they were handled.** The most common complaint about
Tailwind is unreadable, extremely long `className` strings. This project
leans on the existing shadcn-style component library in `app/components/ui`
(`Button`, `Textarea`, `DropdownMenu`, etc.) so that common patterns are
written once as a component instead of being re-typed as a long class list
on every usage — the comment form, for example, uses `<Textarea>` and
`<StatusButton>` rather than hand-rolled `<textarea className="...">`
markup. The other disadvantage — that raw hex/RGB values scattered through
markup make a consistent colour scheme hard to maintain — was avoided
entirely by using the token system described above rather than literal
colours anywhere in route code.

## Why Prisma (with SQLite)

All data access goes through Prisma: the schema in `prisma/schema.prisma`
defines `User`, `Article`, `Comment`, `Role`, and `Permission` models and
their relations, and every route imports the generated, typed Prisma client
from `app/utils/db.server.ts` rather than writing raw SQL.

**Advantages.** The main win is type safety end-to-end: when the `Comment`
model was added with `articleId`, `authorId`, and an optional `parentId`
self-relation for replies, Prisma generated TypeScript types for it
immediately, and every query against it (in `articles.$articleId.tsx`,
`admin+/comments.tsx`, `inbox.tsx`) is checked at compile time — a typo in a
field name is a build error, not a runtime bug discovered after deploying.
Prisma's schema-as-single-source-of-truth also makes relations easy to
reason about: the role-based permission system (`Role` ↔ `Permission`,
many-to-many) and comment moderation (`Comment.status`) are both expressed
as a few lines of schema rather than hand-written join logic.

**Disadvantages and how they were handled.** Prisma requires a migration
step (`prisma migrate dev`) every time the schema changes, which is an extra
command a beginner can forget — and during this build it surfaced a real
gotcha: the project's `cleanupDb()` test helper deliberately preserves
`Role`/`Permission` rows across reseeds (so other developers' sessions don't
stomp on each other), which meant the first seed attempt collided with
stale data left over from an earlier version of the schema. This was fixed
by making the seed script delete and rebuild roles/permissions from scratch
on every run instead of assuming a clean database, so re-running `npm run
setup` is always safe. The other common Prisma disadvantage — that an ORM
can hide expensive queries behind convenient-looking code — was managed by
using Prisma's `select` on every query (rather than fetching whole rows) so
only the fields a page actually renders are ever requested, e.g. the article
list query only selects `id`, `title`, `createdAt`, the owner's username,
and one preview image rather than full article bodies.

## Summary

The three technologies work well together specifically because they share
one property: each one pushes type information and structure as close as
possible to where it's used — Prisma's generated types flow into loaders,
loaders' return types flow into components, and Tailwind's design tokens
flow into every class name. For a project meant to be extended by a
beginner, that traceability — one file, one pattern, one source of truth per
concern — mattered more than any single feature of any one tool.
