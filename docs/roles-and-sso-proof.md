# Accounts, approval and single sign-on — proof of working

Automated run against the live dev site (`http://localhost:3600`) on 2026-12-07.
**55 of 55 checks passed**, 33 screenshots.

Every screenshot below was taken by `docs/proof/run-proof.mjs`, which drives a
real browser through the site as each kind of account and records a pass/fail
for every claim. Re-run it at any time:

```sh
npm run dev                                   # in one terminal
node docs/proof/run-proof.mjs http://localhost:3000
```

Raw results: [`docs/proof/results.json`](proof/results.json).

## What was built

| Access level | Role in DB | Can do | Cannot do |
| --- | --- | --- | --- |
| **Admin (IT)** | `admin` | Everything: approve/reject/unpublish articles, moderate comments, manage accounts and change anyone's access level, write articles (published straight away) | Remove their own admin access (guard against lock-out) |
| **Editor** | `editor` | Write, edit and delete **their own** articles; comment | Publish — every new or edited article is "Awaiting approval" until an admin approves it; open the review queue; edit other authors' articles; open admin pages |
| **User** | `user` | Read, comment (comments go through the existing moderation queue), manage own profile | Write articles; open admin pages |

- **Approval flow:** `Article.status` is `PENDING`, `APPROVED` or `REJECTED`.
  Only `APPROVED` articles appear on the homepage, category pages, search,
  trending ticker and public profiles. Pending/rejected articles return 404 to
  everyone except the author and admins. Admins review at `/admin/articles`;
  the reviewer and time are stored. An editor editing an approved article
  sends it back to pending.
- **Account management:** `/admin/users` lists every account with its sign-in
  methods and lets an admin switch it between admin / editor / user.
- **Single sign-on:** Google and Microsoft sign-in added alongside GitHub
  (`app/utils/providers/oidc.server.ts`). New SSO accounts start at the
  `user` level. They can be linked/unlinked under Settings → Connections.

## Limits of this proof

- Google and Microsoft sign-in were exercised against **mock identity
  providers** (the same approach the project already uses for GitHub in
  development, `MOCKS=true`). The full flow — redirect, callback, token
  exchange, profile fetch, account creation, linking, returning login — runs
  through the real application code, but no real Google/Microsoft account was
  used. To go live, set real `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` /
  `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` values in `.env`
  (see `.env.example`) and register the redirect URLs
  `<site>/auth/google/callback` and `<site>/auth/microsoft/callback`.
- Checked at one desktop size (1280×800), light theme, on the local dev
  database only.

## Summary of checks

| # | Step | Checks | Result |
| --- | --- | --- | --- |
| 1 | USER account (reader): menu has no article or admin tools | 4/4 | PASS |
| 2 | USER account is refused the article editor | 2/2 | PASS |
| 3 | USER account is refused the admin area | 1/1 | PASS |
| 4 | USER account can comment (comment waits for moderation) | 1/1 | PASS |
| 5 | EDITOR account: menu has Articles but no admin tools | 4/4 | PASS |
| 6 | EDITOR writes a new article | 1/1 | PASS |
| 7 | Article is saved as "Awaiting approval", not published | 2/2 | PASS |
| 8 | EDITOR cannot open the approval queue (cannot approve own work) | 1/1 | PASS |
| 9 | EDITOR cannot edit another author's article | 1/1 | PASS |
| 10 | Public visitor: the pending article does not exist yet | 1/1 | PASS |
| 11 | Public search does not list the pending article | 1/1 | PASS |
| 12 | ADMIN account: menu has review, moderation and account tools | 3/3 | PASS |
| 13 | ADMIN review queue shows the editor's article awaiting approval | 1/1 | PASS |
| 14 | ADMIN approves it - it moves to "Recently reviewed" as Published | 2/2 | PASS |
| 15 | ADMIN comment moderation shows the reader's comment | 1/1 | PASS |
| 16 | Public visitor can now read the approved article | 3/3 | PASS |
| 17 | Public search now lists the approved article | 1/1 | PASS |
| 18 | The reader's comment is public once an admin approves it | 1/1 | PASS |
| 19 | ADMIN account management: every account with its access level | 1/1 | PASS |
| 20 | ADMIN promotes the reader to editor | 1/1 | PASS |
| 21 | The promoted account can now open the article editor | 1/1 | PASS |
| 22 | After the admin sets it back to user, the editor is refused again | 1/1 | PASS |
| 23 | ADMIN cannot remove their own admin access | 1/1 | PASS |
| 24 | Login page offers GitHub, Google and Microsoft sign-in | 3/3 | PASS |
| 25 | Google sign-in: first visit lands on onboarding with the profile pre-filled | 2/2 | PASS |
| 26 | Google sign-in: signed in as Gia Google | 1/1 | PASS |
| 27 | Google account is linked under Settings > Connections | 1/1 | PASS |
| 28 | Google sign-in: returning user goes straight in | 3/3 | PASS |
| 29 | Microsoft sign-in: first visit lands on onboarding with the profile pre-filled | 2/2 | PASS |
| 30 | Microsoft sign-in: signed in as Miles Microsoft | 1/1 | PASS |
| 31 | Microsoft account is linked under Settings > Connections | 1/1 | PASS |
| 32 | Microsoft sign-in: returning user goes straight in | 3/3 | PASS |
| 33 | ADMIN account list shows the new single sign-on accounts and how they sign in | 2/2 | PASS |

## 1. User accounts — read and comment only

### 1. USER account (reader): menu has no article or admin tools

Page: `/`

- PASS — Reader is signed in
- PASS — No "Articles" item for a user
- PASS — No "Review articles" item for a user
- PASS — No "Manage accounts" item for a user

![USER account (reader): menu has no article or admin tools](proof/01-reader-menu.png)

### 2. USER account is refused the article editor

Page: `/users/reader/articles/new`

- PASS — New-article page returns 403 for a user
- PASS — Explains only editors and admins can write

![USER account is refused the article editor](proof/02-reader-cannot-write.png)

### 3. USER account is refused the admin area

Page: `/admin/users`

- PASS — Manage-accounts page returns 403 for a user

![USER account is refused the admin area](proof/03-reader-cannot-admin.png)

### 4. USER account can comment (comment waits for moderation)

Page: `/users/kody/articles/f7dc4a35`

- PASS — Reader sees their own new comment

![USER account can comment (comment waits for moderation)](proof/04-reader-comments.png)


## 2. Editor accounts — write articles, cannot publish them

### 5. EDITOR account: menu has Articles but no admin tools

Page: `/`

- PASS — Editor is signed in
- PASS — "Articles" item is available to an editor
- PASS — No "Review articles" item for an editor
- PASS — No "Manage accounts" item for an editor

![EDITOR account: menu has Articles but no admin tools](proof/05-editor-menu.png)

### 6. EDITOR writes a new article

Page: `/users/editor/articles/new`

- PASS — Editor can open the article editor

![EDITOR writes a new article](proof/06-editor-writes.png)

### 7. Article is saved as "Awaiting approval", not published

Page: `/users/editor/articles/wasqfkve30vwmjdzc05t3r3m`

- PASS — Editor sees the article they wrote
- PASS — Article is marked "Awaiting approval"

![Article is saved as "Awaiting approval", not published](proof/07-editor-submitted.png)

### 8. EDITOR cannot open the approval queue (cannot approve own work)

Page: `/admin/articles`

- PASS — Review page returns 403 for an editor

![EDITOR cannot open the approval queue (cannot approve own work)](proof/08-editor-cannot-approve.png)

### 9. EDITOR cannot edit another author's article

Page: `/users/kody/articles/f7dc4a35/edit`

- PASS — Editing someone else's article is refused for an editor

![EDITOR cannot edit another author's article](proof/09-editor-cannot-edit-others.png)


## 3. Unapproved articles are hidden from the public

### 10. Public visitor: the pending article does not exist yet

Page: `/users/editor/articles/wasqfkve30vwmjdzc05t3r3m`

- PASS — Pending article returns 404 to the public

![Public visitor: the pending article does not exist yet](proof/10-public-before-approval.png)

### 11. Public search does not list the pending article

Page: `/?search=Hot%20Rod%20Restock`

- PASS — Pending article is not in public search results

![Public search does not list the pending article](proof/11-public-search-before.png)


## 4. Admin approves articles and comments

### 12. ADMIN account: menu has review, moderation and account tools

Page: `/`

- PASS — "Review articles" item for admin
- PASS — "Manage accounts" item for admin
- PASS — "Moderate comments" item for admin

![ADMIN account: menu has review, moderation and account tools](proof/12-admin-menu.png)

### 13. ADMIN review queue shows the editor's article awaiting approval

Page: `/admin/articles`

- PASS — Editor's article is in the queue

![ADMIN review queue shows the editor's article awaiting approval](proof/13-admin-review-queue.png)

### 14. ADMIN approves it - it moves to "Recently reviewed" as Published

Page: `/admin/articles`

- PASS — Article shows as Published after approval
- PASS — Review is attributed to the admin

![ADMIN approves it - it moves to "Recently reviewed" as Published](proof/14-admin-approved.png)

### 15. ADMIN comment moderation shows the reader's comment

Page: `/admin/comments`

- PASS — Reader's comment is waiting for moderation

![ADMIN comment moderation shows the reader's comment](proof/15-admin-comment-queue.png)

### 16. Public visitor can now read the approved article

Page: `/users/editor/articles/wasqfkve30vwmjdzc05t3r3m`

- PASS — Approved article returns 200 to the public
- PASS — Article title is shown
- PASS — No "awaiting approval" banner once approved

![Public visitor can now read the approved article](proof/16-public-after-approval.png)

### 17. Public search now lists the approved article

Page: `/?search=Hot%20Rod%20Restock`

- PASS — Approved article appears in public search

![Public search now lists the approved article](proof/17-public-search-after.png)

### 18. The reader's comment is public once an admin approves it

Page: `/users/kody/articles/f7dc4a35`

- PASS — Approved comment is visible to the public

![The reader's comment is public once an admin approves it](proof/18-public-comment-after.png)


## 5. Admin (IT) manages accounts and access levels

### 19. ADMIN account management: every account with its access level

Page: `/admin/users`

- PASS — Lists the admin, editor and reader accounts

![ADMIN account management: every account with its access level](proof/19-admin-accounts.png)

### 20. ADMIN promotes the reader to editor

Page: `/admin/users`

- PASS — Reader row now shows editor as the active level

![ADMIN promotes the reader to editor](proof/20-admin-promotes-reader.png)

### 21. The promoted account can now open the article editor

Page: `/users/reader/articles/new`

- PASS — New-article page now returns 200 for the promoted account

![The promoted account can now open the article editor](proof/21-promoted-reader-can-write.png)

### 22. After the admin sets it back to user, the editor is refused again

Page: `/users/reader/articles/new`

- PASS — New-article page returns 403 again after demotion

![After the admin sets it back to user, the editor is refused again](proof/22-demoted-reader-refused.png)

### 23. ADMIN cannot remove their own admin access

Page: `/admin/users`

- PASS — Own "editor" and "user" buttons are disabled

![ADMIN cannot remove their own admin access](proof/23-admin-cannot-demote-self.png)


## 6. Single sign-on — GitHub, Google and Microsoft

### 24. Login page offers GitHub, Google and Microsoft sign-in

Page: `/login`

- PASS — "Login with GitHub" button
- PASS — "Login with Google" button
- PASS — "Login with Microsoft" button

![Login page offers GitHub, Google and Microsoft sign-in](proof/24-login-sso-buttons.png)

### 25. Google sign-in: first visit lands on onboarding with the profile pre-filled

Page: `/onboarding/google?redirectTo=%2Flogin`

- PASS — Onboarding page for Google
- PASS — Name pre-filled from Google profile

![Google sign-in: first visit lands on onboarding with the profile pre-filled](proof/25-google-onboarding.png)

### 26. Google sign-in: signed in as Gia Google

Page: `/`

- PASS — Signed in via Google as Gia Google

![Google sign-in: signed in as Gia Google](proof/26-google-signed-in.png)

### 27. Google account is linked under Settings > Connections

Page: `/settings/profile/connections`

- PASS — Connections page lists the Google account

![Google account is linked under Settings > Connections](proof/27-google-connection.png)

### 28. Google sign-in: returning user goes straight in

Page: `/`

- PASS — Returning Google user skips onboarding
- PASS — Signed in again as Gia Google
- PASS — New Google account gets the basic "user" level (cannot write articles)

![Google sign-in: returning user goes straight in](proof/28-google-returning.png)

### 29. Microsoft sign-in: first visit lands on onboarding with the profile pre-filled

Page: `/onboarding/microsoft?redirectTo=%2Flogin`

- PASS — Onboarding page for Microsoft
- PASS — Name pre-filled from Microsoft profile

![Microsoft sign-in: first visit lands on onboarding with the profile pre-filled](proof/29-microsoft-onboarding.png)

### 30. Microsoft sign-in: signed in as Miles Microsoft

Page: `/`

- PASS — Signed in via Microsoft as Miles Microsoft

![Microsoft sign-in: signed in as Miles Microsoft](proof/30-microsoft-signed-in.png)

### 31. Microsoft account is linked under Settings > Connections

Page: `/settings/profile/connections`

- PASS — Connections page lists the Microsoft account

![Microsoft account is linked under Settings > Connections](proof/31-microsoft-connection.png)

### 32. Microsoft sign-in: returning user goes straight in

Page: `/`

- PASS — Returning Microsoft user skips onboarding
- PASS — Signed in again as Miles Microsoft
- PASS — New Microsoft account gets the basic "user" level (cannot write articles)

![Microsoft sign-in: returning user goes straight in](proof/32-microsoft-returning.png)

### 33. ADMIN account list shows the new single sign-on accounts and how they sign in

Page: `/admin/users`

- PASS — Google account is listed with sign-in "google"
- PASS — Microsoft account is listed with sign-in "microsoft"

![ADMIN account list shows the new single sign-on accounts and how they sign in](proof/33-admin-sees-sso-accounts.png)

