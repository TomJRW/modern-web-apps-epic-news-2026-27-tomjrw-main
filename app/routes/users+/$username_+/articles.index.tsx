import { Img } from 'openimg/react'
import { Link, useRouteLoaderData } from 'react-router'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import {
	articleStatusClasses,
	articleStatusLabels,
} from '#app/utils/article-status.ts'
import { cn, getArticleImgSrc } from '#app/utils/misc.tsx'
import { useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/articles.index.ts'
import { type Route as ArticlesRoute } from './+types/articles.ts'
import { type loader as articlesLoader } from './articles.tsx'

// The "My articles" overview: every article by this author as a card. The
// author (and admins) also see the review status of each one and get the
// edit / new-article controls here - that is what this page adds over the
// public profile, which only lists published articles.
export default function ArticlesIndexRoute() {
	const data = useRouteLoaderData<typeof articlesLoader>(
		'routes/users+/$username_+/articles',
	)
	const user = useOptionalUser()
	if (!data) return null
	const { owner } = data
	const isOwner = user?.id === owner.id
	const ownerDisplayName = owner.name ?? owner.username

	return (
		<div>
			<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
				<div>
					<h1 className="text-h4">
						{isOwner ? 'My articles' : `${ownerDisplayName}'s articles`}
					</h1>
					<p className="text-muted-foreground text-body-xs mt-1">
						{owner.articles.length}{' '}
						{owner.articles.length === 1 ? 'article' : 'articles'}
						{' · '}
						<Link to={`/users/${owner.username}`} className="underline">
							Back to profile
						</Link>
					</p>
				</div>
				{isOwner ? (
					<Button asChild size="sm">
						<Link to="new" prefetch="intent">
							<Icon name="plus">New article</Icon>
						</Link>
					</Button>
				) : null}
			</div>

			{owner.articles.length === 0 ? (
				<p className="text-muted-foreground">No articles yet.</p>
			) : (
				<ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{owner.articles.map((article) => (
						<li
							key={article.id}
							className="glass hover:border-energon/50 flex h-full flex-col overflow-hidden rounded-2xl backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
						>
							<Link to={article.id} prefetch="intent" className="group block">
								{article.images[0] ? (
									<Img
										src={getArticleImgSrc(article.images[0].objectKey)}
										alt=""
										className="aspect-video w-full object-cover"
										width={640}
										height={360}
									/>
								) : (
									<div className="bg-glass-strong aspect-video w-full" />
								)}
								<h2 className="text-body-md line-clamp-2 min-h-[3.5rem] px-4 pt-4 font-bold group-hover:underline">
									{article.title}
								</h2>
							</Link>
							<div className="mt-auto flex items-center justify-between gap-2 p-4">
								<span
									className={cn(
										'text-body-2xs w-fit rounded-full px-2 py-0.5 font-semibold',
										articleStatusClasses[article.status],
									)}
								>
									{articleStatusLabels[article.status] ?? article.status}
								</span>
								{isOwner ? (
									<Link
										to={`${article.id}/edit`}
										prefetch="intent"
										className="text-muted-foreground hover:text-foreground text-body-xs underline"
									>
										Edit
									</Link>
								) : null}
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}

export const meta: Route.MetaFunction = ({ params, matches }) => {
	const articlesMatch = matches.find(
		(m) => m?.id === 'routes/users+/$username_+/articles',
	) as { data: ArticlesRoute.ComponentProps['loaderData'] }

	const displayName = articlesMatch?.data?.owner.name ?? params.username
	const articleCount = articlesMatch?.data?.owner.articles.length ?? 0
	const articlesText = articleCount === 1 ? 'article' : 'articles'
	return [
		{ title: `${displayName}'s Articles | Transformers.Games` },
		{
			name: 'description',
			content: `Checkout ${displayName}'s ${articleCount} ${articlesText} on Transformers.Games`,
		},
	]
}
