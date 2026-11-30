import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useFetcher } from 'react-router'
import { ArticleImageFallback } from '#app/components/article-image-fallback.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon, type IconName } from '#app/components/ui/icon.tsx'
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

	let heading: string
	let body: string
	let primary: { to: string; label: string; icon: IconName }
	let secondary: { to: string; label: string; icon: IconName }

	if (!user) {
		heading = 'Join the Epic News community'
		body =
			'Create a free account to comment, save stories, and get Cybertron news first.'
		primary = { to: '/signup', label: 'Create an account', icon: 'plus' }
		secondary = { to: '/login', label: 'Log in', icon: 'lock-open-1' }
	} else if (canPublish) {
		heading = `Welcome back, ${user.name ?? user.username}`
		body = 'Publish a new story or keep the comment queue moving.'
		primary = {
			to: `/users/${user.username}/articles/new`,
			label: 'Write an article',
			icon: 'pencil-2',
		}
		secondary = {
			to: '/admin/comments',
			label: 'Moderate comments',
			icon: 'file-text',
		}
	} else {
		heading = `Welcome back, ${user.name ?? user.username}`
		body = 'Catch up on replies and keep the conversation going.'
		primary = {
			to: `/users/${user.username}/inbox`,
			label: 'Check your inbox',
			icon: 'envelope-closed',
		}
		secondary = {
			to: `/users/${user.username}/comments`,
			label: 'Your comments',
			icon: 'file-text',
		}
	}

	return (
		<div className="border-border bg-muted/30 mb-10 flex flex-col items-start justify-between gap-5 rounded-2xl border px-6 py-5 shadow-lg shadow-black/10 backdrop-blur-md sm:flex-row sm:items-center">
			<div>
				<h2 className="text-body-lg font-bold">{heading}</h2>
				<p className="text-muted-foreground text-body-sm mt-1">{body}</p>
			</div>
			<div className="flex flex-none flex-wrap gap-3">
				<Button asChild size="lg">
					<Link to={primary.to}>
						<Icon name={primary.icon}>{primary.label}</Icon>
					</Link>
				</Button>
				<Button asChild variant="secondary" size="lg">
					<Link to={secondary.to}>
						<Icon name={secondary.icon}>{secondary.label}</Icon>
					</Link>
				</Button>
			</div>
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
							{articles.length === 1 ? '' : 's'} for <strong>"{search}"</strong>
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
						className="group border-border hover:border-energon/50 relative mb-10 grid overflow-hidden rounded-2xl border shadow-xl shadow-black/20 transition-all duration-300 hover:shadow-2xl md:grid-cols-[1.3fr_1fr]"
					>
						<div className="relative h-[280px] overflow-hidden md:h-[480px] md:[clip-path:polygon(0_0,100%_0,calc(100%-64px)_100%,0_100%)]">
							{headline.images[0] ? (
								<Img
									src={getArticleImgSrc(headline.images[0].objectKey)}
									alt={headline.images[0].altText ?? ''}
									className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
									width={1600}
									height={900}
								/>
							) : (
								<ArticleImageFallback className="absolute inset-0 size-full" />
							)}
							<div
								aria-hidden
								className="pointer-events-none absolute inset-0 opacity-30"
								style={{
									backgroundImage:
										'linear-gradient(to right, rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.25) 1px, transparent 1px)',
									backgroundSize: '44px 44px',
								}}
							/>
							<div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-black/20" />
						</div>

						<div className="bg-background/95 relative isolate flex flex-col justify-center gap-4 p-6 md:-ml-16 md:p-10 md:pl-20 md:[clip-path:polygon(64px_0,100%_0,100%_100%,0_100%)]">
							<div
								aria-hidden
								className="pointer-events-none absolute inset-0 -z-10 opacity-50"
								style={{
									backgroundImage:
										'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
									backgroundSize: '32px 32px',
								}}
							/>
							<span className="chamfer bg-primary text-primary-foreground font-display text-body-2xs w-fit px-3 py-1 font-bold tracking-wide uppercase">
								Featured Story
							</span>
							<h2 className="text-h3 md:text-h1 group-hover:underline">
								{headline.title}
							</h2>
							<p className="text-muted-foreground line-clamp-2 md:line-clamp-3">
								{headline.content}
							</p>
							<p className="text-body-xs text-muted-foreground flex items-center gap-2">
								By {headline.owner.name ?? headline.owner.username} ·{' '}
								{formatDistanceToNow(new Date(headline.createdAt))} ago
							</p>
							<span className="text-energon font-display mt-2 flex w-fit items-center gap-2 text-sm font-bold tracking-wide uppercase">
								Read the story
								<Icon
									name="arrow-right"
									className="transition-transform duration-300 group-hover:translate-x-1"
								/>
							</span>
						</div>
					</Link>
					<div className="mb-10">
						<HomeCta />
					</div>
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

			<ul className="grid gap-6 sm:grid-cols-2 lg:auto-rows-[240px] lg:grid-cols-5">
				{rest.map((article, i) => {
					const isFeature = i % 7 === 0
					const byline = (
						<>
							By {article.owner.name ?? article.owner.username} ·{' '}
							{formatDistanceToNow(new Date(article.createdAt))} ago
						</>
					)

					if (isFeature) {
						return (
							<li
								key={article.id}
								className="sm:col-span-2 lg:col-span-2 lg:row-span-2"
							>
								<Link
									to={`/users/${article.owner.username}/articles/${article.id}`}
									className="group border-border/0 hover:border-energon/50 hover:shadow-energon/30 relative flex h-full min-h-[260px] items-end overflow-hidden rounded-2xl border transition-all duration-300 hover:shadow-xl"
								>
									{article.images[0] ? (
										<Img
											src={getArticleImgSrc(article.images[0].objectKey)}
											alt={article.images[0].altText ?? ''}
											className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
											width={960}
											height={960}
										/>
									) : (
										<ArticleImageFallback className="absolute inset-0 size-full" />
									)}
									<div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
									<div className="relative flex flex-col gap-2 p-5 text-white">
										<h3 className="text-h5 line-clamp-3 font-bold group-hover:underline">
											{article.title}
										</h3>
										<p className="text-body-xs text-white/70">{byline}</p>
									</div>
								</Link>
							</li>
						)
					}

					return (
						<li key={article.id} className="lg:col-span-1">
							<Link
								to={`/users/${article.owner.username}/articles/${article.id}`}
								className="group bg-muted/40 border-border/60 hover:border-energon/50 hover:shadow-energon/20 flex h-full flex-col overflow-hidden rounded-2xl border backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
							>
								{article.images[0] ? (
									<Img
										src={getArticleImgSrc(article.images[0].objectKey)}
										alt={article.images[0].altText ?? ''}
										className="aspect-video w-full flex-1 object-cover transition-transform duration-300 group-hover:scale-105 lg:aspect-auto"
										width={480}
										height={320}
									/>
								) : (
									<ArticleImageFallback
										className="aspect-video w-full flex-1 lg:aspect-auto"
										pulse={false}
									/>
								)}
								<div className="flex flex-col gap-1 p-3">
									<h3 className="text-body-sm line-clamp-2 min-h-[2.5rem] font-bold group-hover:underline">
										{article.title}
									</h3>
									<p className="text-body-2xs text-muted-foreground">
										{byline}
									</p>
								</div>
							</Link>
						</li>
					)
				})}
			</ul>

			{hasMore ? (
				<div ref={sentinelRef} className="flex justify-center py-10">
					<p className="text-muted-foreground text-body-xs">Loading more…</p>
				</div>
			) : null}
		</main>
	)
}
