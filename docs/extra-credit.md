# Extra credit — what was done and where

All five extra-credit items from the guide's "Wrapping up" section are in the site. Each section says what it is, where the code is, and how to see it working.

| Extra credit | Status | Where |
|---|---|---|
| Single sign-on | Done. GitHub and Google work with real apps; Microsoft is built and tested with a mock provider | `app/utils/providers/`, `app/routes/_auth+/`, `docs/roles-and-sso-proof.md` |
| Advanced grid layout | Done | `app/routes/_marketing+/index.tsx`, `app/components/article-card.tsx` |
| Light and dark mode setup | Done | `app/components/shared-layout/Document.tsx`, `app/styles/tailwind.css` |
| Light and dark mode, server to client | Done | `app/__root.server.tsx`, `app/root.tsx`, `app/routes/resources+/theme-switch.tsx` |
| `ParallaxBackground` hero | Done | `app/components/organisms/Hero/ParallaxBackground.tsx`, `app/root.tsx`, `app/routes/_marketing+/index.tsx` |

## 1. Single sign-on

**What it is.** Single sign-on (SSO) lets people log in with an account they already have (GitHub, Google, Microsoft) instead of making a new password. It is quicker for users, there is one less password to leak, and the site never sees the provider password. **OAuth** is the protocol behind it: the site sends the user to the provider, the user agrees to share their name and email, and the provider sends the site back with a one-time code that the site swaps for that information.

**What was built.** GitHub, Google and Microsoft sign-in (`app/utils/providers/github.server.ts`, `oidc.server.ts`; callback in `app/routes/_auth+/auth.$provider.callback.ts`). They run against built-in fake providers by default so the project works with no accounts; a client ID that does not start with `MOCK_` switches a provider to the real one.

**Real GitHub app (done and tested).** A GitHub OAuth app was registered (Settings → Developer settings → OAuth Apps) with homepage `http://localhost:3000` and callback `http://localhost:3000/auth/github/callback` (the port-3600 callback is also registered). The client ID and secret are in the git-ignored `.env` as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, and the server was restarted. A real sign-in reached the "Welcome aboard" form with the real GitHub name, avatar and verified email. That test found one bug the fake provider hid: the app must ask GitHub for the `user:email` scope.

**Safety rule.** A sign-in is only linked to an existing account with the same email if the provider says the email is verified (a test proves this).

**How to try it.** Log out, go to `/signup`, click the GitHub button, approve, and finish the form (name, accept terms, "Create an account"). The account menu then gives profile, email and password changes, connections (Settings → Connections), data download, sessions and account deletion.

**Google (real, done).** A Google Cloud project (owned by a dedicated neutral Google account) with an OAuth consent screen (External, in testing mode, one test user) and a web client with the callback `http://localhost:3000/auth/google/callback` was set up; the client ID and secret are in `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. A real sign-in reached the account form with the real Google name and email.

**Not done.** Microsoft has not been run against a real app (steps are in `TODO.md`).

## 2. Advanced grid layout

The homepage uses a "bento" grid instead of a plain grid (`app/routes/_marketing+/index.tsx`):
- a full-width featured-story hero with a frosted-glass text panel;
- below it a grid that is 1 column on phones, 2 on small screens and **5 columns from `lg` up**, with rows fixed at 240 px (`lg:auto-rows-[240px]`);
- feature cards that span **2 columns and 2 rows** (`lg:col-span-2 lg:row-span-2`) so the grid has a mix of large and small tiles;
- infinite scroll: 13 articles first, then 10 more each time the page end is reached.

The same card components (`ArticleFeatureCard` and `ArticleGridCard`, in `app/components/article-card.tsx`) are used on the category pages (4 columns) and search results, so the grid looks consistent across the site. The article page also has a "More from" sidebar that fills the height of the article and its comments.

## 3. Light and dark mode — setup

`Document` (`app/components/shared-layout/Document.tsx`) takes a `theme` prop and puts it on the `<html>` element as a class (`light` or `dark`). The colours are CSS variables in `app/styles/tailwind.css`: `:root` holds the light values and `.dark` overrides them, so every component changes together. Changing the default to `light` in `Document` shows the whole site in light mode. Colour choices were checked in both modes (for example, category labels and the active menu button use darker shades in light mode so they stay readable).

## 4. Light and dark mode — from server to client

How the choice travels:
1. The user's choice is saved in a cookie (`app/utils/theme.server.ts`). If there is no cookie, the browser's own preference is read through client hints (`app/utils/client-hints.tsx`).
2. The root loader (`app/__root.server.tsx`) returns both in `requestInfo`, so the server can render the right theme on the first paint with no flash.
3. `App` in `app/root.tsx` reads the loader data with `useLoaderData` and passes `Document` the saved choice, or else the browser's preference, or else `dark`.
4. `ThemeSwitch` (`app/routes/resources+/theme-switch.tsx`, shown in the footer) cycles light, dark and system. Clicking it submits a form to `/resources/theme-switch`, which saves the cookie; an optimistic update changes the page immediately.

## 5. `ParallaxBackground` hero

- Installed `react-scroll-parallax` (`npm install react-scroll-parallax`, v3.5.0). That removed the long-standing type error in `ParallaxBackground.tsx`.
- Rewrote `ParallaxBackground` for this site: it takes an image, alt text, size, an "above the fold" flag, a speed and `children` to draw on top (the old version carried text and colours from another project). The image layer is 10 % taller than the frame so it can move without gaps.
- `app/root.tsx` wraps the app in `ParallaxProvider`.
- The homepage featured-story hero (`app/routes/_marketing+/index.tsx`) now uses `ParallaxBackground`, with the glass panel and gradient as its content. The hero image still loads first (eager, high priority), so page speed is unchanged.
- The parallax only runs on large screens and when the visitor has not asked for reduced motion. On phones and tablets, and with "reduce motion" on, the image stays still. Checked: the layer's offset grows from about 10 px to 140 px as the page scrolls on a 1440 px screen, and stays at none on mobile.
- The guide asks you to choose between `HeroCallToAction` and `ParallaxBackground`. `ParallaxBackground` was kept and the unused `HeroCallToAction` was deleted, which also cleared a lint warning.

## Checks after these changes
Safeguard suite 64/64, unit tests 27/27, end-to-end tests 20/20, type check 0 errors, lint 0 errors.
