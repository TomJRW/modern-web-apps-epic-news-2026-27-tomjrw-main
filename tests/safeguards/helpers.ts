import {
	type Browser,
	type BrowserContext,
	type Page,
	expect,
} from '@playwright/test'

// The demo accounts created by prisma/seed.ts (the same ones the README
// lists). Override with env vars to run against a differently seeded site.
export const accounts = {
	admin: {
		username: process.env.SAFEGUARDS_ADMIN_USER ?? 'kody',
		password: process.env.SAFEGUARDS_ADMIN_PASSWORD ?? 'kodylovesyou',
	},
	editor: {
		username: process.env.SAFEGUARDS_EDITOR_USER ?? 'editor',
		password: process.env.SAFEGUARDS_EDITOR_PASSWORD ?? 'editorwritesnews',
	},
	reader: {
		username: process.env.SAFEGUARDS_READER_USER ?? 'reader',
		password: process.env.SAFEGUARDS_READER_PASSWORD ?? 'readerlovesnews',
	},
} as const

export type Role = keyof typeof accounts

/**
 * Fill in and send the login form. Waits for the page to finish loading its
 * scripts first: typing into a form that is still starting up loses the input.
 */
export async function submitLogin(
	page: Page,
	username: string,
	password: string,
	path = '/login',
) {
	await page.goto(path, { waitUntil: 'networkidle' })
	await page.getByRole('textbox', { name: 'Username' }).fill(username)
	await page.getByRole('textbox', { name: 'Password' }).fill(password)
	await page.getByRole('button', { name: 'Log in', exact: true }).click()
}

/** A fresh browser context logged in as one of the demo accounts. */
export async function loginAs(
	browser: Browser,
	role: Role,
): Promise<BrowserContext> {
	const context = await browser.newContext({
		baseURL: process.env.SAFEGUARDS_BASE_URL ?? 'http://localhost:3000',
	})
	const page = await context.newPage()
	await submitLogin(page, accounts[role].username, accounts[role].password)
	await page.waitForURL((url) => !url.pathname.startsWith('/login'))
	const cookies = await context.cookies()
	expect(
		cookies.some((cookie) => cookie.name === 'en_session'),
		`${role} is logged in`,
	).toBe(true)
	await page.close()
	return context
}

/** Path of any published article, taken from the homepage. */
export async function firstArticlePath(context: BrowserContext) {
	const page = await context.newPage()
	await page.goto('/')
	const href = await page
		.locator('main a[href*="/articles/"]')
		.first()
		.getAttribute('href')
	await page.close()
	expect(href).toBeTruthy()
	return href!
}

/**
 * Timing budgets are written for a production build. A dev server compiles on
 * demand and is several times slower, so allow a multiplier:
 *   SAFEGUARDS_PERF_MULTIPLIER=4 npm run test:safeguards
 */
export const perfMultiplier = Number(
	process.env.SAFEGUARDS_PERF_MULTIPLIER ?? 1,
)
export const budget = (ms: number) => ms * perfMultiplier
