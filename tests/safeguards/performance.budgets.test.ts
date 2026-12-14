import { expect, test } from '@playwright/test'
import { budget } from './helpers.ts'

const measured = (label: string, value: string) =>
	test
		.info()
		.annotations.push({ type: 'measured', description: `${label}: ${value}` })

const median = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

test.describe('Speed budgets', () => {
	for (const path of ['/', '/toys', '/about']) {
		test(`server answers ${path} within ${budget(500)} ms`, async ({
			request,
		}) => {
			await request.get(path) // warm-up
			const times: number[] = []
			for (let i = 0; i < 5; i++) {
				const start = Date.now()
				const response = await request.get(path)
				times.push(Date.now() - start)
				expect(response.status()).toBe(200)
			}
			measured('median', `${median(times)} ms`)
			expect(median(times)).toBeLessThan(budget(500))
		})
	}

	test(`homepage's main image paints within ${budget(2500)} ms`, async ({
		page,
	}) => {
		await page.goto('/', { waitUntil: 'load' })
		const lcp = await page.evaluate(
			() =>
				new Promise<number>((resolve) => {
					new PerformanceObserver((list) => {
						const entries = list.getEntries()
						resolve(entries[entries.length - 1]!.startTime)
					}).observe({ type: 'largest-contentful-paint', buffered: true })
					setTimeout(() => resolve(-1), 5000)
				}),
		)
		expect(lcp, 'largest contentful paint was recorded').toBeGreaterThan(0)
		measured('LCP', `${Math.round(lcp)} ms`)
		expect(lcp).toBeLessThan(budget(2500))
	})

	test('layout does not jump while the homepage loads', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' })
		const cls = await page.evaluate(
			() =>
				new Promise<number>((resolve) => {
					let total = 0
					new PerformanceObserver((list) => {
						for (const entry of list.getEntries() as any[]) {
							if (!entry.hadRecentInput) total += entry.value
						}
					}).observe({ type: 'layout-shift', buffered: true })
					setTimeout(() => resolve(total), 1000)
				}),
		)
		measured('CLS', cls.toFixed(3))
		expect(cls).toBeLessThan(0.1)
	})

	test('20 visitors at once are all served', async ({ request }) => {
		await request.get('/')
		const start = Date.now()
		const timings = await Promise.all(
			Array.from({ length: 20 }, async () => {
				const t = Date.now()
				const response = await request.get('/')
				return { status: response.status(), ms: Date.now() - t }
			}),
		)
		const slowest = Math.max(...timings.map((t) => t.ms))
		measured('slowest of 20', `${slowest} ms`)
		measured('total', `${Date.now() - start} ms`)
		expect(timings.every((t) => t.status === 200)).toBe(true)
		expect(slowest).toBeLessThan(budget(3000))
	})
})

test.describe('Payload budgets', () => {
	test('homepage loads a page of articles, not the whole database', async ({
		page,
	}) => {
		await page.goto('/')
		const cards = await page.locator('main a[href*="/articles/"]').count()
		measured('articles on first load', String(cards))
		expect(cards).toBeGreaterThan(0)
		expect(cards).toBeLessThanOrEqual(13)
	})

	test('scrolling fetches the next page in one small request', async ({
		page,
	}) => {
		const dataRequests: number[] = []
		page.on('response', async (response) => {
			if (response.url().includes('skip=')) {
				dataRequests.push((await response.body()).length)
			}
		})
		await page.goto('/', { waitUntil: 'networkidle' })
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
		await expect
			.poll(() => page.locator('main a[href*="/articles/"]').count())
			.toBeGreaterThan(13)
		await page.waitForLoadState('networkidle')
		measured('next-page payload', `${(dataRequests[0]! / 1024).toFixed(1)} KB`)
		expect(dataRequests[0]).toBeLessThan(60 * 1024)
	})

	test('article images are resized and compressed, not sent at full size', async ({
		page,
	}) => {
		const images: Array<{ url: string; type: string; bytes: number }> = []
		page.on('response', async (response) => {
			if (!response.url().includes('/resources/images')) return
			const body = await response.body().catch(() => null)
			if (!body) return
			images.push({
				url: response.url(),
				type: response.headers()['content-type'] ?? '',
				bytes: body.length,
			})
		})
		await page.goto('/', { waitUntil: 'networkidle' })
		expect(images.length).toBeGreaterThan(0)
		const total = images.reduce((sum, image) => sum + image.bytes, 0)
		const largest = Math.max(...images.map((image) => image.bytes))
		measured('images', String(images.length))
		measured('total', `${(total / 1024).toFixed(0)} KB`)
		measured('largest', `${(largest / 1024).toFixed(0)} KB`)
		for (const image of images) {
			expect(image.type, image.url).toMatch(/image\/(avif|webp)/)
			expect(new URL(image.url).searchParams.get('w'), image.url).toBeTruthy()
		}
		expect(largest).toBeLessThan(400 * 1024)
		expect(total).toBeLessThan(1500 * 1024)
	})

	test('homepage HTML stays under 150 KB', async ({ request }) => {
		const body = await (await request.get('/')).body()
		measured('HTML', `${(body.length / 1024).toFixed(1)} KB`)
		expect(body.length).toBeLessThan(150 * 1024)
	})

	test('pages load without browser errors', async ({ page }) => {
		const errors: string[] = []
		// Vite's hot-reload socket can't connect in Docker or when another dev
		// server holds its port. That is development-only noise, not a page bug.
		page.on('pageerror', (error) => {
			if (!/WebSocket closed without opened/.test(error.message)) {
				errors.push(error.message)
			}
		})
		for (const path of ['/', '/toys', '/about']) {
			await page.goto(path, { waitUntil: 'networkidle' })
		}
		expect(errors).toEqual([])
	})
})
