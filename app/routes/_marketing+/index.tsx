import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { Link } from 'react-router'
import { prisma } from '#app/utils/db.server.ts'
import { getArticleImgSrc } from '#app/utils/misc.tsx'
import { type Route } from './+types/index.ts'

export const meta: Route.MetaFunction = () => [
	{ title: 'Epic News' },
	{ name: 'description', content: 'The latest news, written by our team.' },
]

export async function loader() {
	const articles = await prisma.article.findMany({
		orderBy: { createdAt: 'desc' },
		take: 12,
		select: {
			id: true,
			title: true,
			content: true,
			createdAt: true,
			owner: { select: { username: true, name: true } },
			images: { take: 1, select: { altText: true, objectKey: true } },
		},
	})

	return { articles }
}

export default function Index({ loaderData }: Route.ComponentProps) {
	const [headline, ...rest] = loaderData.articles

	return (
		<main className="container py-10">
			<div className="mb-10 border-b border-border pb-6">
				<p className="text-primary text-caption uppercase tracking-widest">
					Breaking
				</p>
				<h1 className="text-h2 md:text-h1">Epic News</h1>
			</div>

			{headline ? (
				<Link
					to={`/users/${headline.owner.username}/articles/${headline.id}`}
					className="group mb-10 grid gap-6 md:grid-cols-2 md:items-center"
				>
					{headline.images[0] ? (
						<Img
							src={getArticleImgSrc(headline.images[0].objectKey)}
							alt={headline.images[0].altText ?? ''}
							className="aspect-video w-full rounded-2xl object-cover"
							width={960}
							height={540}
						/>
					) : (
						<div className="bg-muted aspect-video w-full rounded-2xl" />
					)}
					<div>
						<h2 className="text-h3 group-hover:underline">{headline.title}</h2>
						<p className="text-muted-foreground mt-3 line-clamp-3">
							{headline.content}
						</p>
						<p className="text-body-xs text-muted-foreground mt-4">
							By {headline.owner.name ?? headline.owner.username} ·{' '}
							{formatDistanceToNow(new Date(headline.createdAt))} ago
						</p>
					</div>
				</Link>
			) : (
				<p className="text-muted-foreground">
					No articles have been published yet.
				</p>
			)}

			<ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{rest.map((article) => (
					<li key={article.id}>
						<Link
							to={`/users/${article.owner.username}/articles/${article.id}`}
							className="group block"
						>
							{article.images[0] ? (
								<Img
									src={getArticleImgSrc(article.images[0].objectKey)}
									alt={article.images[0].altText ?? ''}
									className="aspect-video w-full rounded-xl object-cover"
									width={640}
									height={360}
								/>
							) : (
								<div className="bg-muted aspect-video w-full rounded-xl" />
							)}
							<h3 className="text-body-lg mt-3 font-bold group-hover:underline">
								{article.title}
							</h3>
							<p className="text-body-xs text-muted-foreground mt-1">
								By {article.owner.name ?? article.owner.username} ·{' '}
								{formatDistanceToNow(new Date(article.createdAt))} ago
							</p>
						</Link>
					</li>
				))}
			</ul>
		</main>
	)
}
