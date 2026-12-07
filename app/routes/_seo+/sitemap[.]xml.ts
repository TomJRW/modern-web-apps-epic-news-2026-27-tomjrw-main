import { CATEGORIES } from '#app/utils/categories.ts'
import { prisma } from '#app/utils/db.server.ts'
import { getDomainUrl } from '#app/utils/misc.tsx'
import { type Route } from './+types/sitemap[.]xml.ts'

const escapeXml = (value: string) =>
	value.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

// Lists the pages worth indexing: the fixed pages, each category, every
// published article and its author's profile. Built from the database rather
// than from the route table, which only knows URL patterns (it listed "/*"
// and "/onboarding" and none of the articles).
export async function loader({ request }: Route.LoaderArgs) {
	const origin = getDomainUrl(request)
	const articles = await prisma.article.findMany({
		where: { status: 'APPROVED' },
		orderBy: { updatedAt: 'desc' },
		select: {
			id: true,
			updatedAt: true,
			owner: { select: { username: true } },
		},
	})
	const latest = articles[0]?.updatedAt

	const urls: Array<{ path: string; lastmod?: Date; priority: string }> = [
		{ path: '', lastmod: latest, priority: '1.0' },
		...CATEGORIES.map((category) => ({
			path: `/${category.slug}`,
			lastmod: latest,
			priority: '0.8',
		})),
		...articles.map((article) => ({
			path: `/users/${article.owner.username}/articles/${article.id}`,
			lastmod: article.updatedAt,
			priority: '0.7',
		})),
		...[...new Set(articles.map((article) => article.owner.username))].map(
			(username) => ({ path: `/users/${username}`, priority: '0.4' }),
		),
		{ path: '/about', priority: '0.5' },
		{ path: '/support', priority: '0.3' },
		{ path: '/privacy', priority: '0.2' },
		{ path: '/tos', priority: '0.2' },
	]

	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
	.map(
		(url) =>
			`  <url><loc>${escapeXml(origin + url.path)}</loc>${
				url.lastmod ? `<lastmod>${url.lastmod.toISOString()}</lastmod>` : ''
			}<priority>${url.priority}</priority></url>`,
	)
	.join('\n')}
</urlset>`

	return new Response(body, {
		headers: {
			'Content-Type': 'application/xml',
			'Cache-Control': `public, max-age=${60 * 5}`,
		},
	})
}
