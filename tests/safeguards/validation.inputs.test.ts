import { expect, test } from '@playwright/test'
import { accounts, firstArticlePath, loginAs, submitLogin } from './helpers.ts'

test.describe('Form validation', () => {
	test('an empty comment is rejected', async ({ browser }) => {
		const context = await loginAs(browser, 'reader')
		const page = await context.newPage()
		await page.goto(await firstArticlePath(context), {
			waitUntil: 'networkidle',
		})
		await page.getByRole('button', { name: 'Post comment' }).click()
		await expect(
			page.getByText(/say something first|required/i).first(),
		).toBeVisible()
		await context.close()
	})

	test('a comment over 2,000 characters is rejected by the server', async ({
		browser,
	}) => {
		const context = await loginAs(browser, 'reader')
		const page = await context.newPage()
		const article = await firstArticlePath(context)
		await page.goto(article, { waitUntil: 'networkidle' })
		const before = await page.locator('#comments li').count()
		// Send the form's own fields (including its valid anti-forgery token)
		// straight to the server, skipping the browser's length check, to prove
		// the server enforces the limit itself.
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
				content: 'x'.repeat(2001),
			},
			maxRedirects: 0,
		})
		expect(response.status()).toBe(400)

		// 400 is a validation refusal (a bad token would be 403), and nothing
		// new appears on the page.
		await page.goto(article, { waitUntil: 'networkidle' })
		expect(await page.locator('#comments li').count()).toBe(before)
		await context.close()
	})

	test('an article with no title or text is rejected', async ({ browser }) => {
		const context = await loginAs(browser, 'editor')
		const page = await context.newPage()
		await page.goto(`/users/${accounts.editor.username}/articles/new`, {
			waitUntil: 'networkidle',
		})
		const before = page.url()
		await page
			.getByRole('button', { name: /submit|save|publish|create/i })
			.first()
			.click()
		await expect(page.getByText(/required/i).first()).toBeVisible()
		expect(page.url()).toBe(before)
		await context.close()
	})

	test('signup rejects an invalid email address', async ({ page }) => {
		await page.goto('/signup', { waitUntil: 'networkidle' })
		const email = page.getByRole('textbox', { name: /email/i })
		await email.fill('not-an-email')
		await page
			.locator('form')
			.filter({ has: email })
			.evaluate((f: HTMLFormElement) => (f.noValidate = true))
		await page
			.getByRole('button', { name: /submit|sign up|create/i })
			.first()
			.click()
		await expect(page.getByText(/email is invalid/i)).toBeVisible()
	})

	test('login rejects a username with illegal characters', async ({ page }) => {
		await submitLogin(page, 'bad name!<>', 'whatever123')
		await expect(
			page.getByText(/only include letters, numbers, and underscores/i),
		).toBeVisible()
	})
})

test.describe('URL handling', () => {
	for (const skip of ['abc', '-5', '1e99', '9999999', '%00', '1;DROP']) {
		test(`homepage copes with ?skip=${skip}`, async ({ request }) => {
			const response = await request.get(`/?index&skip=${skip}`)
			expect(response.status()).toBe(200)
		})
	}

	for (const path of [
		'/not-a-category',
		'/users/no_such_user_zz9',
		'/users/kody/articles/does-not-exist',
	]) {
		test(`${path} gives a clean "not found" page`, async ({ page }) => {
			const response = await page.goto(path)
			expect(response?.status()).toBe(404)
			// No stack trace or framework error leaks to the visitor.
			const body = await page.locator('body').innerText()
			expect(body).not.toMatch(
				/at \w+ \(.*:\d+:\d+\)|PrismaClient|node_modules/,
			)
		})
	}

	test('a very long search term is handled', async ({ request }) => {
		const response = await request.get(`/?search=${'a'.repeat(4000)}`)
		expect(response.status()).toBeLessThan(500)
	})
})

test.describe('Category filter', () => {
	for (const category of ['toys', 'media', 'games']) {
		test(`/?category=${category} only lists ${category} articles`, async ({
			page,
		}) => {
			await page.goto(`/?category=${category}`, { waitUntil: 'networkidle' })
			const labels = await page.locator('main ul li a span').allInnerTexts()
			const shown = labels
				.map((text) => text.trim().toLowerCase())
				.filter((text) => ['toys', 'media', 'games'].includes(text))
			expect(shown.length).toBeGreaterThan(0)
			expect(new Set(shown)).toEqual(new Set([category]))
		})
	}

	test('a search can be narrowed to one category', async ({ page }) => {
		await page.goto('/?search=fleer&category=media', {
			waitUntil: 'networkidle',
		})
		await expect(
			page.locator('main p', { hasText: /in\s+Media/ }).first(),
		).toBeVisible()
	})

	test('an unknown category is ignored instead of breaking the page', async ({
		request,
	}) => {
		const response = await request.get('/?category=nope')
		expect(response.status()).toBe(200)
	})
})
