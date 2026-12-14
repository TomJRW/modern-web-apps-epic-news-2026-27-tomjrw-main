import { expect, test } from '@playwright/test'
import { firstArticlePath } from './helpers.ts'

test.describe('Search engine basics', () => {
	const publicPages = ['/', '/toys', '/media', '/games', '/about', '/support']

	for (const path of publicPages) {
		test(`${path} has a title, description, canonical link and one main heading`, async ({
			page,
		}) => {
			await page.goto(path)
			const title = await page.title()
			expect(title.length).toBeGreaterThan(10)
			expect(title.length).toBeLessThanOrEqual(65)
			const description = await page
				.locator('meta[name="description"]')
				.getAttribute('content')
			expect(description!.length).toBeGreaterThan(30)
			expect(description!.length).toBeLessThanOrEqual(160)
			const canonical = await page
				.locator('link[rel="canonical"]')
				.getAttribute('href')
			expect(new URL(canonical!).pathname).toBe(path)
			expect(await page.locator('h1').count()).toBe(1)
			expect(await page.locator('html').getAttribute('lang')).toBe('en')
		})
	}

	test('pages have unique titles and descriptions', async ({ page }) => {
		const titles = new Set<string>()
		const descriptions = new Set<string>()
		for (const path of publicPages) {
			await page.goto(path)
			titles.add(await page.title())
			descriptions.add(
				(await page
					.locator('meta[name="description"]')
					.getAttribute('content'))!,
			)
		}
		expect(titles.size).toBe(publicPages.length)
		expect(descriptions.size).toBe(publicPages.length)
	})

	test('an article has link-preview tags and structured data', async ({
		page,
		context,
	}) => {
		await page.goto(await firstArticlePath(context))
		for (const property of [
			'og:title',
			'og:description',
			'og:image',
			'og:url',
		]) {
			const content = await page
				.locator(`meta[property="${property}"]`)
				.getAttribute('content')
			expect(content, property).toBeTruthy()
		}
		expect(
			await page.locator('meta[property="og:type"]').getAttribute('content'),
		).toBe('article')
		const data: any = JSON.parse(
			(await page.locator('script[type="application/ld+json"]').textContent())!,
		)
		expect(data['@type']).toBe('NewsArticle')
		expect(data.headline).toBe(await page.locator('h1').innerText())
		expect(data.author.name).toBeTruthy()
		expect(Date.parse(data.datePublished)).not.toBeNaN()
	})

	test('every image has alt text', async ({ page, context }) => {
		for (const path of ['/', '/about', await firstArticlePath(context)]) {
			await page.goto(path)
			expect(await page.locator('img:not([alt])').count(), path).toBe(0)
		}
	})

	test('search results and login are kept out of search engines', async ({
		page,
	}) => {
		for (const path of ['/?search=optimus', '/login', '/signup']) {
			await page.goto(path)
			// With ALLOW_INDEXING=false (the Docker default) the site adds its own
			// robots tag as well, so there can be two; search engines obey the
			// stricter one. Check that at least one says noindex.
			const robots = await page
				.locator('meta[name="robots"]')
				.evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')))
			expect(robots.join(' '), path).toContain('noindex')
		}
	})

	test('the sitemap lists published articles and nothing private', async ({
		request,
		context,
	}) => {
		const xml = await (await request.get('/sitemap.xml')).text()
		const article = await firstArticlePath(context)
		expect(xml).toContain(article)
		expect(xml).toContain('/toys')
		for (const hidden of [
			'/admin',
			'/settings',
			'/login',
			'/onboarding',
			'/*',
		]) {
			expect(xml, hidden).not.toContain(`${hidden}</loc>`)
		}
	})

	test('robots.txt blocks admin and account pages', async ({ request }) => {
		const robots = await (await request.get('/robots.txt')).text()
		expect(robots).toContain('Sitemap:')
		for (const path of ['/admin', '/settings', '/login']) {
			expect(robots).toContain(`Disallow: ${path}`)
		}
	})

	test("the homepage's main image is loaded first, not lazily", async ({
		page,
	}) => {
		await page.goto('/')
		const hero = page.locator('main img').first()
		expect(await hero.getAttribute('loading')).toBe('eager')
		expect(await hero.getAttribute('fetchpriority')).toBe('high')
	})
})
