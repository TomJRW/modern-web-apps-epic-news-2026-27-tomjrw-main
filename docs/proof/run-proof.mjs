// End-to-end proof run for the roles / approval / single sign-on work.
// Drives the real site in a headless browser, takes a screenshot at each
// step and records a pass/fail check next to it.
//
//   npm run dev            (in another terminal, mocks enabled)
//   node docs/proof/run-proof.mjs [baseUrl]
//
// Writes docs/proof/*.png and docs/proof/results.json. It creates real rows
// (one article, one comment, two SSO accounts) in the local database.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const here = path.dirname(fileURLToPath(import.meta.url))
const BASE = process.argv[2] ?? 'http://localhost:3000'
const seed = fs.readFileSync(path.join(here, '../../prisma/seed.ts'), 'utf8')
// Demo logins come from the seed file so they are never duplicated here.
const passwords = {
	kody: seed.match(/username: 'kody'[\s\S]*?createPassword\('([^']+)'\)/)[1],
	editor: seed.match(/username: 'editor'[\s\S]*?createPassword\('([^']+)'\)/)[1],
	reader: seed.match(/username: 'reader'[\s\S]*?createPassword\('([^']+)'\)/)[1],
}

const results = []
let step = 0
const browser = await chromium.launch()

async function session() {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
	await context.addCookies([{ name: 'en_theme', value: 'light', url: BASE }])
	const page = await context.newPage()
	return { context, page }
}
async function shot(page, slug, title, checks) {
	step++
	await page.evaluate(() => document.getElementById('react_router_devtools')?.remove())
	await page.waitForTimeout(350)
	const file = `${String(step).padStart(2, '0')}-${slug}.png`
	await page.screenshot({ path: path.join(here, file) })
	const evaluated = []
	for (const [label, check] of checks) evaluated.push({ label, pass: Boolean(await check()) })
	results.push({ step, file, title, url: page.url().replace(BASE, ''), checks: evaluated })
	for (const c of evaluated) console.log(`${c.pass ? 'PASS' : 'FAIL'}  [${step}] ${c.label}`)
}
async function login(page, username) {
	await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
	await page.getByRole('textbox', { name: /username/i }).fill(username)
	await page.getByLabel(/^password$/i).fill(passwords[username])
	await page.getByRole('button', { name: /^log in$/i }).click()
	await page.waitForURL((u) => !u.pathname.startsWith('/login'))
	await page.waitForLoadState('networkidle')
}
const has = async (page, text) => {
	for (const el of await page.getByText(text).all()) if (await el.isVisible().catch(() => false)) return true
	return false
}
const setAccess = async (page, name) => {
	await Promise.all([
		page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/admin/users')),
		page.getByRole('button', { name }).click(),
	])
	await page.waitForLoadState('networkidle')
	await page.waitForTimeout(400)
}
const status = async (page, url) => (await page.goto(BASE + url, { waitUntil: 'networkidle' }))?.status()
const openMenu = async (page) => { await page.getByRole('link', { name: 'User menu' }).click(); await page.waitForTimeout(300) }

const articleTitle = `Editor Test: Studio Series 86 Hot Rod Restock ${Date.now().toString().slice(-5)}`
const commentText = `Reader test comment ${Date.now().toString().slice(-5)} - great write-up!`

// ---------------------------------------------------------------- 1. Reader
const reader = await session()
await login(reader.page, 'reader')
await openMenu(reader.page)
await shot(reader.page, 'reader-menu', 'USER account (reader): menu has no article or admin tools', [
	['Reader is signed in', async () => has(reader.page, 'Rory Reader')],
	['No "Articles" item for a user', async () => !(await reader.page.getByRole('menuitem', { name: 'Articles', exact: true }).isVisible().catch(() => false))],
	['No "Review articles" item for a user', async () => !(await has(reader.page, 'Review articles'))],
	['No "Manage accounts" item for a user', async () => !(await has(reader.page, 'Manage accounts'))],
])
await reader.page.keyboard.press('Escape')
const readerNew = await status(reader.page, '/users/reader/articles/new')
await shot(reader.page, 'reader-cannot-write', 'USER account is refused the article editor', [
	['New-article page returns 403 for a user', async () => readerNew === 403],
	['Explains only editors and admins can write', async () => has(reader.page, 'Only editors and admins can write news articles')],
])
const readerAdmin = await status(reader.page, '/admin/users')
await shot(reader.page, 'reader-cannot-admin', 'USER account is refused the admin area', [
	['Manage-accounts page returns 403 for a user', async () => readerAdmin === 403],
])
// find a public article to comment on
await reader.page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
const firstArticle = await reader.page.locator('a[href^="/users/kody/articles/"]').first().getAttribute('href')
await reader.page.goto(BASE + firstArticle, { waitUntil: 'networkidle' })
await reader.page.getByPlaceholder('Add a comment').fill(commentText)
await reader.page.getByRole('button', { name: /add a comment/i }).click()
await reader.page.waitForLoadState('networkidle')
await reader.page.getByText(commentText).first().scrollIntoViewIfNeeded().catch(() => {})
await shot(reader.page, 'reader-comments', 'USER account can comment (comment waits for moderation)', [
	['Reader sees their own new comment', async () => has(reader.page, commentText)],
])

// ---------------------------------------------------------------- 2. Editor
const editor = await session()
await login(editor.page, 'editor')
await openMenu(editor.page)
await shot(editor.page, 'editor-menu', 'EDITOR account: menu has Articles but no admin tools', [
	['Editor is signed in', async () => has(editor.page, 'Edie Editor')],
	['"Articles" item is available to an editor', async () => editor.page.getByRole('menuitem', { name: 'Articles', exact: true }).isVisible()],
	['No "Review articles" item for an editor', async () => !(await has(editor.page, 'Review articles'))],
	['No "Manage accounts" item for an editor', async () => !(await has(editor.page, 'Manage accounts'))],
])
await editor.page.keyboard.press('Escape')
await editor.page.goto(`${BASE}/users/editor/articles/new`, { waitUntil: 'networkidle' })
await editor.page.getByLabel('Title').fill(articleTitle)
await editor.page.getByLabel('Content').fill('Hasbro Pulse has quietly restocked Studio Series 86 Hot Rod.\n\nThis article was written by the editor account during the proof run and must be approved by an admin before the public can see it.')
await shot(editor.page, 'editor-writes', 'EDITOR writes a new article', [
	['Editor can open the article editor', async () => has(editor.page, 'Title')],
])
await editor.page.getByRole('button', { name: /^submit$/i }).click()
await editor.page.waitForURL((u) => /\/articles\/(?!new$)[a-z0-9]+$/.test(u.pathname))
await editor.page.waitForLoadState('networkidle')
const articlePath = new URL(editor.page.url()).pathname
await shot(editor.page, 'editor-submitted', 'Article is saved as "Awaiting approval", not published', [
	['Editor sees the article they wrote', async () => editor.page.getByRole('heading', { name: articleTitle }).isVisible()],
	['Article is marked "Awaiting approval"', async () => has(editor.page, /Awaiting approval/)],
])
const editorReview = await status(editor.page, '/admin/articles')
await shot(editor.page, 'editor-cannot-approve', 'EDITOR cannot open the approval queue (cannot approve own work)', [
	['Review page returns 403 for an editor', async () => editorReview === 403],
])
const kodyArticlePath = firstArticle
const editorEditsOther = await status(editor.page, `${kodyArticlePath}/edit`)
await shot(editor.page, 'editor-cannot-edit-others', "EDITOR cannot edit another author's article", [
	["Editing someone else's article is refused for an editor", async () => editorEditsOther === 404 || editorEditsOther === 403],
])

// ------------------------------------------------- 3. Public before approval
const visitor = await session()
const visitorBefore = await status(visitor.page, articlePath)
await shot(visitor.page, 'public-before-approval', 'Public visitor: the pending article does not exist yet', [
	['Pending article returns 404 to the public', async () => visitorBefore === 404],
])
await visitor.page.goto(`${BASE}/?search=${encodeURIComponent('Hot Rod Restock')}`, { waitUntil: 'networkidle' })
await shot(visitor.page, 'public-search-before', 'Public search does not list the pending article', [
	['Pending article is not in public search results', async () => !(await has(visitor.page, articleTitle))],
])

// ----------------------------------------------------------------- 4. Admin
const admin = await session()
await login(admin.page, 'kody')
await openMenu(admin.page)
await shot(admin.page, 'admin-menu', 'ADMIN account: menu has review, moderation and account tools', [
	['"Review articles" item for admin', async () => has(admin.page, 'Review articles')],
	['"Manage accounts" item for admin', async () => has(admin.page, 'Manage accounts')],
	['"Moderate comments" item for admin', async () => has(admin.page, 'Moderate comments')],
])
await admin.page.keyboard.press('Escape')
await admin.page.goto(`${BASE}/admin/articles`, { waitUntil: 'networkidle' })
await shot(admin.page, 'admin-review-queue', "ADMIN review queue shows the editor's article awaiting approval", [
	["Editor's article is in the queue", async () => has(admin.page, articleTitle)],
])
const row = admin.page.locator('li', { hasText: articleTitle })
await row.getByRole('button', { name: 'Approve' }).click()
await admin.page.waitForLoadState('networkidle')
await admin.page.waitForTimeout(400)
await shot(admin.page, 'admin-approved', 'ADMIN approves it - it moves to "Recently reviewed" as Published', [
	['Article shows as Published after approval', async () => admin.page.locator('li', { hasText: articleTitle }).getByText('Published').isVisible()],
	['Review is attributed to the admin', async () => admin.page.locator('li', { hasText: articleTitle }).getByText(/Reviewed by Kody/).isVisible()],
])
await admin.page.goto(`${BASE}/admin/comments`, { waitUntil: 'networkidle' })
await shot(admin.page, 'admin-comment-queue', "ADMIN comment moderation shows the reader's comment", [
	["Reader's comment is waiting for moderation", async () => has(admin.page, commentText)],
])
await admin.page.locator('li', { hasText: commentText }).getByRole('button', { name: 'Approve' }).click()
await admin.page.waitForLoadState('networkidle')

// -------------------------------------------------- 5. Public after approval
const visitorAfter = await status(visitor.page, articlePath)
await shot(visitor.page, 'public-after-approval', 'Public visitor can now read the approved article', [
	['Approved article returns 200 to the public', async () => visitorAfter === 200],
	['Article title is shown', async () => has(visitor.page, articleTitle)],
	['No "awaiting approval" banner once approved', async () => !(await has(visitor.page, /Awaiting approval/))],
])
await visitor.page.goto(`${BASE}/?search=${encodeURIComponent('Hot Rod Restock')}`, { waitUntil: 'networkidle' })
await shot(visitor.page, 'public-search-after', 'Public search now lists the approved article', [
	['Approved article appears in public search', async () => has(visitor.page, articleTitle)],
])
await visitor.page.goto(BASE + firstArticle, { waitUntil: 'networkidle' })
await visitor.page.getByText(commentText).first().scrollIntoViewIfNeeded().catch(() => {})
await shot(visitor.page, 'public-comment-after', "The reader's comment is public once an admin approves it", [
	['Approved comment is visible to the public', async () => has(visitor.page, commentText)],
])

// ------------------------------------------------- 6. Admin manages accounts
await admin.page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
await shot(admin.page, 'admin-accounts', 'ADMIN account management: every account with its access level', [
	['Lists the admin, editor and reader accounts', async () => (await has(admin.page, '@kody')) && (await has(admin.page, '@editor')) && (await has(admin.page, '@reader'))],
])
await setAccess(admin.page, 'Set reader to editor')
await shot(admin.page, 'admin-promotes-reader', 'ADMIN promotes the reader to editor', [
	['Reader row now shows editor as the active level', async () => admin.page.getByRole('button', { name: 'Set reader to editor' }).isDisabled()],
])
const promotedNew = await status(reader.page, '/users/reader/articles/new')
await shot(reader.page, 'promoted-reader-can-write', 'The promoted account can now open the article editor', [
	['New-article page now returns 200 for the promoted account', async () => promotedNew === 200],
])
await setAccess(admin.page, 'Set reader to user')
const demotedNew = await status(reader.page, '/users/reader/articles/new')
await shot(reader.page, 'demoted-reader-refused', 'After the admin sets it back to user, the editor is refused again', [
	['New-article page returns 403 again after demotion', async () => demotedNew === 403],
])
await admin.page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
await shot(admin.page, 'admin-cannot-demote-self', 'ADMIN cannot remove their own admin access', [
	['Own "editor" and "user" buttons are disabled', async () => (await admin.page.getByRole('button', { name: 'Set kody to editor' }).isDisabled()) && (await admin.page.getByRole('button', { name: 'Set kody to user' }).isDisabled())],
])

// --------------------------------------------------------- 7. Single sign-on
const sso = await session()
await sso.page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
await sso.page.getByRole('button', { name: /login with google/i }).scrollIntoViewIfNeeded()
await shot(sso.page, 'login-sso-buttons', 'Login page offers GitHub, Google and Microsoft sign-in', [
	['"Login with GitHub" button', async () => sso.page.getByRole('button', { name: /login with github/i }).isVisible()],
	['"Login with Google" button', async () => sso.page.getByRole('button', { name: /login with google/i }).isVisible()],
	['"Login with Microsoft" button', async () => sso.page.getByRole('button', { name: /login with microsoft/i }).isVisible()],
])
for (const [provider, label, person] of [['google', 'Google', 'Gia Google'], ['microsoft', 'Microsoft', 'Miles Microsoft']]) {
	const s = await session()
	await s.page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
	await s.page.getByRole('button', { name: new RegExp(`login with ${label}`, 'i') }).click()
	await s.page.waitForURL((u) => !u.pathname.startsWith('/login') && !u.pathname.startsWith('/auth'))
	await s.page.waitForLoadState('networkidle')
	const firstTime = s.page.url().includes('/onboarding/')
	if (firstTime) {
		await shot(s.page, `${provider}-onboarding`, `${label} sign-in: first visit lands on onboarding with the profile pre-filled`, [
			[`Onboarding page for ${label}`, async () => s.page.url().includes(`/onboarding/${provider}`)],
			[`Name pre-filled from ${label} profile`, async () => (await s.page.getByLabel('Name', { exact: true }).inputValue()) === person],
		])
		await s.page.getByLabel(/agree to our Terms/i).check()
		await s.page.getByRole('button', { name: /create an account/i }).click()
		await s.page.waitForURL((u) => !u.pathname.startsWith('/onboarding'))
		await s.page.waitForLoadState('networkidle')
	}
	await shot(s.page, `${provider}-signed-in`, `${label} sign-in: signed in as ${person}`, [
		[`Signed in via ${label} as ${person}`, async () => has(s.page, person)],
	])
	await s.page.goto(`${BASE}/settings/profile/connections`, { waitUntil: 'networkidle' })
	await shot(s.page, `${provider}-connection`, `${label} account is linked under Settings > Connections`, [
		[`Connections page lists the ${label} account`, async () => has(s.page, `${label} account`)],
	])
	// sign out, then sign in again with the same provider: no onboarding this time
	await s.context.clearCookies()
	await s.context.addCookies([{ name: 'en_theme', value: 'light', url: BASE }])
	await s.page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
	await s.page.getByRole('button', { name: new RegExp(`login with ${label}`, 'i') }).click()
	await s.page.waitForURL((u) => !u.pathname.startsWith('/login') && !u.pathname.startsWith('/auth'))
	await s.page.waitForLoadState('networkidle')
	await shot(s.page, `${provider}-returning`, `${label} sign-in: returning user goes straight in`, [
		[`Returning ${label} user skips onboarding`, async () => !s.page.url().includes('/onboarding')],
		[`Signed in again as ${person}`, async () => has(s.page, person)],
	])
	const ssoWrite = await status(s.page, `/users/${person.toLowerCase().replace(' ', '_')}/articles/new`)
	results.at(-1).checks.push({ label: `New ${label} account gets the basic "user" level (cannot write articles)`, pass: ssoWrite === 403 })
	console.log(`${ssoWrite === 403 ? 'PASS' : 'FAIL'}  [${step}] SSO account is user-level (${ssoWrite})`)
	await s.context.close()
}
await admin.page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' })
await admin.page.getByText('gia.google@example.com').scrollIntoViewIfNeeded().catch(() => {})
await shot(admin.page, 'admin-sees-sso-accounts', 'ADMIN account list shows the new single sign-on accounts and how they sign in', [
	['Google account is listed with sign-in "google"', async () => admin.page.locator('tr', { hasText: 'gia.google@example.com' }).getByText(/google/).first().isVisible()],
	['Microsoft account is listed with sign-in "microsoft"', async () => admin.page.locator('tr', { hasText: 'miles.microsoft@example.com' }).getByText(/microsoft/).first().isVisible()],
])

await browser.close()
const flat = results.flatMap((r) => r.checks)
const failed = flat.filter((c) => !c.pass)
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify({ ranAt: new Date().toISOString(), baseUrl: BASE, passed: flat.length - failed.length, failed: failed.length, steps: results }, null, 2))
console.log(`\n${flat.length - failed.length}/${flat.length} checks passed, ${results.length} screenshots`)
process.exit(failed.length ? 1 : 0)
