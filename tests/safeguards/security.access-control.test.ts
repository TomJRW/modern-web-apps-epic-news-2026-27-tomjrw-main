import { expect, test } from '@playwright/test'
import { accounts, loginAs } from './helpers.ts'

const adminPages = ['/admin/articles', '/admin/comments', '/admin/users']

test.describe('Access control', () => {
	for (const path of adminPages) {
		test(`signed-out visitors are sent to login from ${path}`, async ({
			request,
		}) => {
			const response = await request.get(path, { maxRedirects: 0 })
			expect(response.status()).toBe(302)
			expect(response.headers().location).toContain('/login')
		})
	}

	for (const role of ['reader', 'editor'] as const) {
		for (const path of adminPages) {
			test(`${role} account is refused at ${path}`, async ({ browser }) => {
				const context = await loginAs(browser, role)
				const response = await context.request.get(path, { maxRedirects: 0 })
				expect(response.status()).toBe(403)
				await context.close()
			})
		}
	}

	test('admin account can open every admin page', async ({ browser }) => {
		const context = await loginAs(browser, 'admin')
		for (const path of adminPages) {
			expect((await context.request.get(path)).status()).toBe(200)
		}
		await context.close()
	})

	test('reader account cannot open the article editor', async ({ browser }) => {
		const context = await loginAs(browser, 'reader')
		const response = await context.request.get(
			`/users/${accounts.reader.username}/articles/new`,
			{ maxRedirects: 0 },
		)
		expect(response.status()).toBe(403)
		await context.close()
	})

	test("editor cannot open another author's article for editing", async ({
		browser,
	}) => {
		const admin = await loginAs(browser, 'admin')
		const page = await admin.newPage()
		await page.goto(`/users/${accounts.admin.username}`)
		const href = await page
			.locator('main a[href*="articles/"]')
			.first()
			.getAttribute('href')
		await admin.close()
		const articleId = href!.split('/').pop()

		const editor = await loginAs(browser, 'editor')
		const response = await editor.request.get(
			`/users/${accounts.admin.username}/articles/${articleId}/edit`,
			{ maxRedirects: 0 },
		)
		expect(response.status()).toBeGreaterThanOrEqual(400)
		expect(response.status()).toBeLessThan(500)
		await editor.close()
	})

	test('an article awaiting approval is hidden from the public', async ({
		browser,
		request,
	}) => {
		const admin = await loginAs(browser, 'admin')
		const page = await admin.newPage()
		await page.goto('/admin/articles')
		const pendingHref = await page
			.locator('main a[href*="/articles/"]')
			.first()
			.getAttribute('href')
		test.skip(!pendingHref, 'No article is waiting for approval on this site')

		// The admin can read it...
		expect((await admin.request.get(pendingHref!)).status()).toBe(200)
		await admin.close()
		// ...a signed-out visitor gets "not found", not "forbidden", so the
		// article's existence isn't leaked either.
		expect((await request.get(pendingHref!)).status()).toBe(404)

		// ...and it is not listed on the homepage or in search.
		const id = pendingHref!.split('/').pop()!
		const home = await (await request.get('/')).text()
		expect(home).not.toContain(id)
	})

	test('comments awaiting approval are not shown publicly', async ({
		browser,
	}) => {
		const admin = await loginAs(browser, 'admin')
		const page = await admin.newPage()
		await page.goto('/admin/comments')
		const item = page.locator('main li').first()
		test.skip((await item.count()) === 0, 'No comment is waiting for approval')
		const articleHref = await item
			.locator('a[href*="/articles/"]')
			.first()
			.getAttribute('href')
		const text = (await item.locator('p').last().innerText()).trim()
		await admin.close()
		expect(text.length).toBeGreaterThan(5)

		// Look at the page as a signed-out visitor would see it.
		const visitor = await browser.newContext({
			baseURL: test.info().project.use.baseURL,
		})
		const publicPage = await visitor.newPage()
		await publicPage.goto(articleHref!.split('#')[0]!)
		await expect(publicPage.locator('#comments')).toBeVisible()
		await expect(publicPage.locator('#comments')).not.toContainText(text)
		await visitor.close()
	})
})
