# Epic News — Design Doc

## Reference

The visual style is based on a community game-news hub (dark, high-contrast,
blue-accented, bold uppercase wordmark in the header). That reference was
used as a style guide and reimplemented directly as Tailwind design tokens
rather than copied — see `app/styles/tailwind.css` and
`app/components/organisms/HeaderWithSearch/index.tsx`.

## Design principles applied

**Visual hierarchy.** The homepage leads with one large "headline" article
(image + title + excerpt) above a regular grid of smaller cards, so the eye
has an obvious entry point before it scans the grid — the same pattern a
print or digital newspaper front page uses. Heading sizes step down
consistently (`text-h1` → `text-h5`) using the existing type scale in
`tailwind.css`, so every page reads the same "biggest heading = most
important thing" logic.

**Contrast and a single accent colour.** The site defaults to a near-black
background with near-white text (WCAG-AA contrast or better) and exactly one
accent hue — blue — reserved for links, the logo's second word, and primary
buttons. Keeping the accent to one colour, used consistently, is what makes
the site read as "branded" instead of busy.

**Consistency through shared tokens, not one-off styles.** Every surface
(cards, comment bubbles, buttons) pulls from the same CSS custom properties
(`--background`, `--muted`, `--primary`, etc. in `tailwind.css`) instead of
hard-coded colours. Change a token once and the whole site stays coherent —
important for a codebase a beginner will keep extending.

**Proximity (Gestalt).** Replies are visually nested under the comment
they're replying to (indented, in `articles.$articleId.tsx`), and a
comment's moderation status sits right next to its timestamp. Related
information is grouped so the structure is obvious without reading labels.

**Feedback and status.** Every state-changing action (submitting a comment,
approving/rejecting one, deleting an article) either shows a toast
(`useToast` + Sonner) or an inline status label ("Awaiting approval", "Not
approved", "Live"). A reader or admin should never wonder if their click did
anything.

**Mobile-first, responsive layout.** The homepage grid is a single column on
small screens and expands to 2–3 columns at `sm`/`lg` breakpoints
(`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), matching Tailwind's
mobile-first convention rather than designing desktop-first and retrofitting.

**Minimal chrome, content first.** The header is a single row (logo, search,
account menu); there's no secondary nav bar competing for attention. This
keeps the article content and imagery — the actual news — as the visual
focus, consistent with how most news sites are laid out.

## What's intentionally not pixel-matched

Only the homepage, header, and article/comment views were restyled for this
pass. Account settings, auth, and admin screens still use the underlying
Epic Stack component library (`app/components/ui`), which already shares the
same colour tokens — so they stay visually consistent even though their
layouts weren't individually redesigned. Extending the same token system to
those pages is straightforward future work.

## Web designs

**Design spec (mockups + annotated principles):**
https://claude.ai/code/artifact/8926420a-049e-4b2b-ab30-6760d2817adc

Figma itself required a one-time browser OAuth step that wasn't completed
during this build, so the three key screens (Homepage, Article & Comments,
Admin Moderation) were instead built as high-fidelity mockups matching the
shipped site's real copy and dark/blue token system, with a toggleable
annotation layer that pins each design principle to the exact element it
describes. If a literal `.fig` file is required, these frames can be
re-created directly in Figma from this spec once Figma access is
authorized.
