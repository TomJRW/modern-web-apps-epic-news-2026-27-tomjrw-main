import { expect, test } from '@playwright/test'
import { accounts, firstArticlePath, loginAs, submitLogin } from './helpers.ts'

test.describe('Request forgery and injection', () => {
	test('a form post without a CSRF token is rejected', async ({ browser }) => {
		const context = await loginAs(browser, 'reader')
		const article = await firstArticlePath(context)
		const response = await context.request.post(article, {
			form: {
				intent: 'create-comment',
				articleId: article.split('/').pop()!,
				content: 'Forged comment - should never be saved',
			},
			maxRedirects: 0,
		})
		expect(response.status()).toBe(403)
		await context.close()
	})

	test('script typed into search is shown as text, never run', async ({
		page,
	}) => {
		let dialogOpened = false
		page.on('dialog', async (dialog) => {
			dialogOpened = true
			await dialog.dismiss()
		})
		const payload = `"><img src=x onerror=alert(1)><script>alert(2)</script>`
		await page.goto(`/?search=${encodeURIComponent(payload)}`)
		await expect(
			page.locator('main p', { hasText: /results? for/ }),
		).toContainText('onerror=alert(1)')
		expect(await page.locator('img[src="x"]').count()).toBe(0)
		expect(dialogOpened).toBe(false)
	})

	test('SQL typed into search is treated as plain text', async ({ page }) => {
		const response = await page.goto(
			`/?search=${encodeURIComponent(`' OR 1=1; DROP TABLE Article; --`)}`,
		)
		expect(response?.status()).toBe(200)
		await expect(
			page.locator('main p', { hasText: /results? for/ }),
		).toContainText('0 results')
		// The table is still there: the homepage still lists articles.
		await page.goto('/')
		expect(
			await page.locator('main a[href*="/articles/"]').count(),
		).toBeGreaterThan(0)
	})

	test('login will not redirect to another website', async ({ page }) => {
		await submitLogin(
			page,
			accounts.reader.username,
			accounts.reader.password,
			`/login?redirectTo=${encodeURIComponent('https://evil.example/steal')}`,
		)
		await page.waitForURL((url) => !url.pathname.startsWith('/login'))
		expect(new URL(page.url()).origin).toBe(
			new URL(test.info().project.use.baseURL!).origin,
		)
	})
})

test.describe('Sessions and secrets', () => {
	test('the session cookie cannot be read by page scripts', async ({
		browser,
	}) => {
		const context = await loginAs(browser, 'reader')
		const cookies = await context.cookies()
		const session = cookies.find((c) => c.name === 'en_session')
		expect(session, 'session cookie is set').toBeTruthy()
		expect(session!.httpOnly).toBe(true)
		expect(session!.sameSite).toBe('Lax')
		const page = await context.newPage()
		await page.goto('/')
		expect(await page.evaluate(() => document.cookie)).not.toContain(
			'en_session',
		)
		await context.close()
	})

	test('wrong password and unknown user give the same error', async ({
		page,
	}) => {
		const attempt = async (username: string) => {
			await submitLogin(page, username, 'definitely-wrong-password')
			const error = page.getByText(/invalid username or password/i)
			await expect(error).toBeVisible()
			return (await error.innerText()).trim()
		}
		const realUser = await attempt(accounts.admin.username)
		const noSuchUser = await attempt('no_such_user_zz9')
		expect(realUser).toBe(noSuchUser)
	})

	test('no secrets are sent to the browser', async ({ page }) => {
		await page.goto('/')
		// Only these three public settings may ever be exposed to the browser.
		const allowed = ['ALLOW_INDEXING', 'MODE', 'SENTRY_DSN']
		const env = await page.evaluate(() => (window as any).ENV ?? {})
		for (const key of Object.keys(env)) expect(allowed).toContain(key)
		const html = await page.content()
		for (const name of [
			'SESSION_SECRET',
			'HONEYPOT_SECRET',
			'INTERNAL_COMMAND_TOKEN',
			'GITHUB_CLIENT_SECRET',
			'GOOGLE_CLIENT_SECRET',
			'MICROSOFT_CLIENT_SECRET',
			'DATABASE_URL',
			'passwordHash',
		]) {
			expect(html, `${name} must not appear in page HTML`).not.toContain(name)
		}
	})

	test('user pages never include password hashes or emails', async ({
		request,
	}) => {
		const response = await request.get(`/users/${accounts.admin.username}.data`)
		const body = await response.text()
		expect(body).not.toMatch(/\$2[aby]\$\d\d\$/) // bcrypt hash
		expect(body).not.toContain('kody@kcd.dev')
	})
})

test.describe('Response headers', () => {
	test('security headers are set on every page', async ({ request }) => {
		const headers = (await request.get('/')).headers()
		expect(headers['x-content-type-options']).toBe('nosniff')
		expect(headers['x-frame-options']).toBe('SAMEORIGIN')
		expect(headers['strict-transport-security']).toContain('max-age=')
		expect(headers['cross-origin-opener-policy']).toBe('same-origin')
		expect(headers['x-powered-by']).toBeUndefined()
	})

	test('a content security policy restricts scripts to this site', async ({
		request,
	}) => {
		const headers = (await request.get('/')).headers()
		const csp =
			headers['content-security-policy'] ??
			headers['content-security-policy-report-only']
		expect(csp, 'a CSP header is present').toBeTruthy()
		expect(csp).toContain("object-src 'none'")
		expect(csp).toContain("base-uri 'self'")
		expect(csp).toContain("frame-ancestors 'self'")
		expect(csp).toMatch(/script-src [^;]*'nonce-/)
		expect(csp).not.toMatch(/script-src [^;]*'unsafe-inline'/)
	})

	test('requests are rate limited', async ({ request }) => {
		const headers = (await request.get('/')).headers()
		expect(Number(headers['ratelimit-limit'])).toBeGreaterThan(0)
	})
})

test.describe('Spam bots and account creation', () => {
	test('signup, login and comment forms carry honeypot fields', async ({
		browser,
		page,
	}) => {
		for (const path of ['/signup', '/login']) {
			await page.goto(path, { waitUntil: 'networkidle' })
			await expect(page.locator('input[name="name__confirm"]')).toHaveCount(1)
		}
		const context = await loginAs(browser, 'reader')
		const commentPage = await context.newPage()
		await commentPage.goto(await firstArticlePath(context), {
			waitUntil: 'networkidle',
		})
		await expect(
			commentPage.locator('form#comment-form input[name="name__confirm"]'),
		).toHaveCount(1)
		await context.close()
	})

	test('a comment with the honeypot filled in (a bot) is refused', async ({
		browser,
	}) => {
		const context = await loginAs(browser, 'reader')
		const page = await context.newPage()
		const article = await firstArticlePath(context)
		await page.goto(article, { waitUntil: 'networkidle' })
		const fields = await page
			.locator('form#comment-form')
			.evaluate((form: HTMLFormElement) =>
				Object.fromEntries(
					[...new FormData(form).entries()].map(([k, v]) => [k, String(v)]),
				),
			)
		const response = await context.request.post(article, {
			form: {
				...fields,
				intent: 'create-comment',
				content: 'Buy cheap things at spam.example',
				name__confirm: 'I am a bot',
			},
			maxRedirects: 0,
		})
		expect(response.status()).toBe(400)
		await context.close()
	})

	test('a reply to a comment that does not exist is refused', async ({
		browser,
	}) => {
		const context = await loginAs(browser, 'reader')
		const page = await context.newPage()
		const article = await firstArticlePath(context)
		await page.goto(article, { waitUntil: 'networkidle' })
		const fields = await page
			.locator('form#comment-form')
			.evaluate((form: HTMLFormElement) =>
				Object.fromEntries(
					[...new FormData(form).entries()].map(([k, v]) => [k, String(v)]),
				),
			)
		const response = await context.request.post(article, {
			form: {
				...fields,
				intent: 'create-comment',
				content: 'A reply to nothing',
				parentId: 'no-such-comment-id',
			},
			maxRedirects: 0,
		})
		expect(response.status()).toBe(404)
		await context.close()
	})

	test('signup needs an email check before an account exists', async ({
		page,
	}) => {
		// Creating an account never logs you in directly: the form sends a
		// verification code to the email address first.
		await page.goto('/signup', { waitUntil: 'networkidle' })
		await expect(page.getByRole('textbox', { name: /email/i })).toBeVisible()
		await expect(page.getByLabel(/password/i)).toHaveCount(0)
	})
})
