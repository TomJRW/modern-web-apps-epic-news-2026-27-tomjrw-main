import { invariantResponse } from '@epic-web/invariant'
import { Link } from 'react-router'
import { ArticleGridCard } from '#app/components/article-card.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import {
	CATEGORIES,
	getCategory,
	isCategorySlug,
} from '#app/utils/categories.ts'
import { prisma } from '#app/utils/db.server.ts'
import { seoMeta } from '#app/utils/seo.ts'
import { type Route } from './+types/$category.ts'

export async function loader({ params }: Route.LoaderArgs) {
	invariantResponse(isCategorySlug(params.category), 'Not found', {
		status: 404,
	})

	const articles = await prisma.article.findMany({
		where: { category: params.category, status: 'APPROVED' },
		orderBy: { createdAt: 'desc' },
		select: {
			id: true,
			title: true,
			createdAt: true,
			category: true,
			owner: { select: { username: true, name: true } },
			images: { take: 1, select: { altText: true, objectKey: true } },
		},
	})

	return { category: getCategory(params.category)!, articles }
}

export default function CategoryRoute({ loaderData }: Route.ComponentProps) {
	const { category, articles } = loaderData

	return (
		<main className="container py-10">
			<div className="mb-8 flex flex-col gap-4">
				<div className="max-w-xl">
					<span className="text-energon font-display text-body-2xs font-bold tracking-wide uppercase">
						Category
					</span>
					<h1 className="font-display text-h2 md:text-h1 mt-1">
						{category.label}
					</h1>
					<p className="text-muted-foreground mt-2">{category.description}</p>
				</div>
				<div className="flex flex-wrap gap-2">
					{CATEGORIES.map((c) => (
						<Link
							key={c.slug}
							to={`/${c.slug}`}
							className={`font-display text-body-2xs rounded-full px-3 py-1 font-bold tracking-wide uppercase backdrop-blur-xl transition-colors ${
								c.slug === category.slug
									? 'glass-strong dark:text-energon text-teal-700'
									: 'glass hover:border-energon/50'
							}`}
						>
							{c.label}
						</Link>
					))}
				</div>
			</div>

			{articles.length === 0 ? (
				<div className="border-border flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-center">
					<Icon name="file-text" className="text-muted-foreground size-8" />
					<p className="text-muted-foreground">
						No {category.label.toLowerCase()} stories yet - check back soon.
					</p>
				</div>
			) : (
				<ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
					{articles.map((article) => (
						<li key={article.id}>
							<ArticleGridCard article={article} />
						</li>
					))}
				</ul>
			)}
		</main>
	)
}

export const meta: Route.MetaFunction = ({ data, matches }) => {
	if (!data) return [{ title: 'Transformers.Games' }]
	return seoMeta({
		title: `Transformers ${data.category.label} News`,
		description: data.category.description,
		matches,
		path: `/${data.category.slug}`,
	})
}

// Unknown slugs (e.g. /nope) 404 here; render the shared not-found message
// inside the site layout instead of bubbling to the bare root boundary.
export { ErrorBoundary } from '#app/routes/$.tsx'
