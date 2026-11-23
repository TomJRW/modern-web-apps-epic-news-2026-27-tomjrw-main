import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useFetcher } from 'react-router'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { getArticleImgSrc } from '#app/utils/misc.tsx'
import { userHasPermission, useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/index.ts'

export const meta: Route.MetaFunction = () => [
	{ title: 'Epic News' },
	{ name: 'description', content: 'The latest news, written by our team.' },
]

const PAGE_SIZE = 9

export async function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url)
	const search = url.searchParams.get('search')?.trim() || null
	const skip = Number(url.searchParams.get('skip') ?? 0)

	const found = await prisma.article.findMany({
		where: search
			? {
					OR: [
						{ title: { contains: search } },
						{ content: { contains: search } },
					],
				}
			: undefined,
		orderBy: { createdAt: 'desc' },
		skip,
		// Fetch one extra to know if there's a next page, without a second query.
		take: PAGE_SIZE + 1,
		select: {
			id: true,
			title: true,
			content: true,
			createdAt: true,
			owner: { select: { username: true, name: true } },
			images: { take: 1, select: { altText: true, objectKey: true } },
		},
	})

	return {
		articles: found.slice(0, PAGE_SIZE),
		hasMore: found.length > PAGE_SIZE,
		search,
	}
}

function HomeCta() {
	const user = useOptionalUser()
	const canPublish = userHasPermission(user, 'create:article:any')

	if (!user) {
		return (
			<div className="mt-6 flex flex-wrap gap-3">
				<Button asChild size="lg">
					<Link to="/signup">Create an account</Link>
				</Button>
				<Button asChild variant="secondary" size="lg">
					<Link to="/login">Log in</Link>
				</Button>
			</div>
		)
	}

	if (canPublish) {
		return (
			<div className="mt-6 flex flex-wrap gap-3">
				<Button asChild size="lg">
					<Link to={`/users/${user.username}/articles/new`}>
						Write an article
					</Link>
				</Button>
				<Button asChild variant="secondary" size="lg">
					<Link to="/admin/comments">Moderate comments</Link>
				</Button>
			</div>
		)
	}

	return (
		<div className="mt-6 flex flex-wrap gap-3">
			<Button asChild size="lg">
				<Link to={`/users/${user.username}/inbox`}>Check your inbox</Link>
			</Button>
			<Button asChild variant="secondary" size="lg">
				<Link to={`/users/${user.username}/comments`}>Your comments</Link>
			</Button>
		</div>
	)
}

// A lightweight "trending" strip in the spirit of a trends sidebar - just the
// freshest headlines as tappable pills, no separate topics system needed.
function TrendingBar({
	articles,
}: {
	articles: Route.ComponentProps['loaderData']['articles']
}) {
	if (articles.length === 0) return null

	return (
		<div className="border-border mb-10 flex items-center gap-4 overflow-x-auto border-b pb-4">
			<span className="text-primary text-body-xs flex-none font-bold tracking-wide uppercase">
				Trending on Cybertron
			</span>
			<ul className="flex flex-none gap-2">
				{articles.slice(0, 6).map((article, i) => (
					<li key={article.id} className="flex-none">
						<Link
							to={`/users/${article.owner.username}/articles/${article.id}`}
							className="bg-muted hover:bg-accent text-body-2xs flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold whitespace-nowrap"
						>
							<span className="text-primary">#{i + 1}</span>
							<span className="max-w-40 truncate">{article.title}</span>
						</Link>
					</li>
				))}
			</ul>
		</div>
	)
}

export default function Index({ loaderData }: Route.ComponentProps) {
	const { search } = loaderData
	const fetcher = useFetcher<typeof loader>()
	const [articles, setArticles] = useState(loaderData.articles)
	const [hasMore, setHasMore] = useState(loaderData.hasMore)
	const sentinelRef = useRef<HTMLDivElement>(null)

	// A new navigation (a different search, or back to "/") replaces the feed
	// rather than appending to it.
	useEffect(() => {
		setArticles(loaderData.articles)
		setHasMore(loaderData.hasMore)
	}, [loaderData])

	useEffect(() => {
		if (fetcher.data) {
			setArticles((prev) => [...prev, ...fetcher.data!.articles])
			setHasMore(fetcher.data.hasMore)
		}
	}, [fetcher.data])

	useEffect(() => {
		const sentinel = sentinelRef.current
		if (!sentinel || !hasMore) return

		const observer = new IntersectionObserver((entries) => {
			if (entries[0]?.isIntersecting && fetcher.state === 'idle') {
				const params = new URLSearchParams()
				if (search) params.set('search', search)
				params.set('skip', String(articles.length))
				void fetcher.load(`/?${params}`)
			}
		})
		observer.observe(sentinel)
		return () => observer.disconnect()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [hasMore, articles.length, search])

	const headline = search ? undefined : articles[0]
	const rest = search ? articles : articles.slice(1)

	return (
		<main className="container py-10">
			{search ? (
				<div className="bg-muted border-border mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
					<p className="text-body-xs flex items-center gap-2">
						<Icon name="magnifying-glass" className="text-muted-foreground" />
						<span>
							<strong>{articles.length}</strong> result
							{articles.length === 1 ? '' : 's'} for{' '}
							<strong>"{search}"</strong>
						</span>
					</p>
					<Link
						to="/"
						className="text-muted-foreground hover:text-foreground text-body-xs underline"
					>
						Clear search
					</Link>
				</div>
			) : null}

			{headline ? (
				<>
					<Link
						to={`/users/${headline.owner.username}/articles/${headline.id}`}
						className="group relative mb-10 flex h-[380px] items-end overflow-hidden rounded-2xl md:h-[480px]"
					>
						{headline.images[0] ? (
							<Img
								src={getArticleImgSrc(headline.images[0].objectKey)}
								alt={headline.images[0].altText ?? ''}
								className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
								width={1600}
								height={900}
							/>
						) : (
							<div className="bg-muted absolute inset-0 size-full" />
						)}
						<div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
						<div className="relative flex flex-col gap-3 p-6 text-white md:max-w-2xl md:p-10">
							<h2 className="text-h3 md:text-h1 group-hover:underline">
								{headline.title}
							</h2>
							<p className="line-clamp-2 text-white/80">{headline.content}</p>
							<p className="text-body-xs text-white/70">
								By {headline.owner.name ?? headline.owner.username} ·{' '}
								{formatDistanceToNow(new Date(headline.createdAt))} ago
							</p>
						</div>
					</Link>
					<div className="mb-10">
						<HomeCta />
					</div>
					<TrendingBar articles={rest} />
				</>
			) : articles.length === 0 ? (
				<div className="border-border flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-center">
					<Icon
						name="magnifying-glass"
						className="text-muted-foreground size-8"
					/>
					<p className="text-muted-foreground">
						{search
							? `No articles match "${search}".`
							: 'No articles have been published yet.'}
					</p>
					{search ? (
						<Button asChild variant="secondary" size="sm">
							<Link to="/">Clear search</Link>
						</Button>
					) : null}
				</div>
			) : null}

			<ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{rest.map((article) => (
					<li key={article.id}>
						<Link
							to={`/users/${article.owner.username}/articles/${article.id}`}
							className="group flex h-full flex-col"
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
							<h3 className="text-body-lg mt-3 line-clamp-2 min-h-[4rem] font-bold group-hover:underline">
								{article.title}
							</h3>
							<p className="text-body-xs text-muted-foreground mt-auto pt-1">
								By {article.owner.name ?? article.owner.username} ·{' '}
								{formatDistanceToNow(new Date(article.createdAt))} ago
							</p>
						</Link>
					</li>
				))}
			</ul>

			{hasMore ? (
				<div ref={sentinelRef} className="flex justify-center py-10">
					<p className="text-muted-foreground text-body-xs">
						Loading more…
					</p>
				</div>
			) : null}
		</main>
	)
}
