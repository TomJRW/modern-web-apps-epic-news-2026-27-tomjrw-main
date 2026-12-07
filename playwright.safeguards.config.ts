import { defineConfig, devices } from '@playwright/test'

// Safeguard suite: security, input-validation, SEO and performance checks that run
// against an already-running copy of the site (local dev, Docker or staging).
// It never starts or seeds anything itself and only makes requests that the
// app is expected to refuse, so it is safe to point at any environment.
//
//   npm run test:safeguards                         # http://localhost:3000
//   SAFEGUARDS_BASE_URL=http://localhost:3500 npm run test:safeguards
const baseURL = process.env.SAFEGUARDS_BASE_URL ?? 'http://localhost:3000'

export default defineConfig({
	testDir: './tests/safeguards',
	timeout: 30 * 1000,
	expect: { timeout: 7 * 1000 },
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: 0,
	workers: 4,
	outputDir: './safeguards-report/artifacts',
	reporter: [
		['list'],
		['html', { outputFolder: 'safeguards-report/html', open: 'never' }],
		['json', { outputFile: 'safeguards-report/results.json' }],
		['./tests/safeguards/summary-reporter.ts'],
	],
	use: { baseURL, trace: 'retain-on-failure' },
	projects: [
		{
			name: 'security',
			testMatch: /security\..*\.test\.ts/,
			use: { ...devices['Desktop Chrome'] },
		},
		{
			name: 'validation',
			testMatch: /validation\..*\.test\.ts/,
			use: { ...devices['Desktop Chrome'] },
		},
		{
			name: 'seo',
			testMatch: /seo\..*\.test\.ts/,
			use: { ...devices['Desktop Chrome'] },
		},
		{
			// Timing checks run on their own, one at a time, so the other
			// projects' traffic doesn't skew the numbers.
			name: 'performance',
			testMatch: /performance\..*\.test\.ts/,
			dependencies: ['security', 'validation', 'seo'],
			fullyParallel: false,
			use: { ...devices['Desktop Chrome'] },
		},
	],
})
