import fs from 'node:fs'
import path from 'node:path'
import {
	type FullResult,
	type Reporter,
	type TestCase,
	type TestResult,
} from '@playwright/test/reporter'

/**
 * Writes safeguards-report/summary.md: one table per area listing every
 * safeguard, whether it held, and how long the check took. This is the page
 * to show someone who asks "how do you know the AI-written code is safe?".
 */
export default class SummaryReporter implements Reporter {
	private rows: Array<{
		area: string
		group: string
		title: string
		status: string
		ms: number
		notes: string[]
	}> = []

	onTestEnd(test: TestCase, result: TestResult) {
		const [, area = '', , group = ''] = test.titlePath()
		this.rows.push({
			area,
			group,
			title: test.title,
			status: result.status,
			ms: result.duration,
			notes: result.annotations
				.filter((a) => a.type === 'measured')
				.map((a) => a.description ?? ''),
		})
	}

	onEnd(result: FullResult) {
		const icon: Record<string, string> = {
			passed: 'PASS',
			failed: 'FAIL',
			timedOut: 'FAIL',
			skipped: 'SKIP',
			interrupted: 'FAIL',
		}
		const passed = this.rows.filter((r) => r.status === 'passed').length
		const skipped = this.rows.filter((r) => r.status === 'skipped').length
		const failed = this.rows.length - passed - skipped
		const lines = [
			'# Safeguard suite results',
			'',
			`Run: ${new Date().toISOString()}  `,
			`Target: ${process.env.SAFEGUARDS_BASE_URL ?? 'http://localhost:3000'}  `,
			`Overall: **${result.status}** - ${passed} passed, ${failed} failed, ${skipped} skipped`,
			'',
		]
		for (const area of [...new Set(this.rows.map((r) => r.area))]) {
			lines.push(
				`## ${area}`,
				'',
				'| Result | Group | Safeguard | Measured | Time |',
				'|---|---|---|---|---|',
			)
			for (const r of this.rows.filter((row) => row.area === area)) {
				lines.push(
					`| ${icon[r.status] ?? r.status} | ${r.group} | ${r.title} | ${r.notes.join('; ')} | ${r.ms} ms |`,
				)
			}
			lines.push('')
		}
		const out = path.join(process.cwd(), 'safeguards-report', 'summary.md')
		fs.mkdirSync(path.dirname(out), { recursive: true })
		fs.writeFileSync(out, lines.join('\n'))
		console.log(
			`\nSafeguard summary written to ${path.relative(process.cwd(), out)}`,
		)
	}
}
