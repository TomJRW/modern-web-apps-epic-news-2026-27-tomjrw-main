import { formatDistanceToNow } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import { Link, useFetcher } from 'react-router'
import {
	ArticleFeatureCard,
	ArticleGridCard,
} from '#app/components/article-card.tsx'
import { ArticleImageFallback } from '#app/components/article-image-fallback.tsx'
import ParallaxBackground from '#app/components/organisms/Hero/ParallaxBackground.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon, type IconName } from '#app/components/ui/icon.tsx'
import {
	CATEGORIES,
	getCategory,
	isCategorySlug,
} from '#app/utils/categories.ts'
import { prisma } from '#app/utils/db.server.ts'
import { getArticleImgSrc } from '#app/utils/misc.tsx'
import { getOrigin, seoMeta, SITE_NAME } from '#app/utils/seo.ts'
import { userHasPermission, useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/index.ts'

export const meta: Route.MetaFunction = ({ data, matches }) => {
	if (data?.search || data?.category) {
		// Search result pages are endless variations of the same content, so
		// they are kept out of search engines.
		return seoMeta({
			title: data.search
				? `Search: ${data.search}`
				: `${getCategory(data.category ?? '')?.label ?? ''} articles`,
			description: data.search
				? `Transformers.Games articles matching "${data.search}".`
				: `Transformers.Games ${getCategory(data.category ?? '')?.label ?? ''} articles.`,
			matches,
			path: '/',
			noIndex: true,
		})
	}
	const origin = getOrigin(matches)
	return seoMeta({
		title: 'Transformers.Games - Trending across Toys, Media & Games',
		description:
			'The best Transformers stories right now, pulled from every category - toys, media, and games.',
		matches,
		path: '/',
		jsonLd: {
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: SITE_NAME,
			url: origin,
			potentialAction: {
				'@type': 'SearchAction',
				target: `${origin}/?search={search_term_string}`,
				'query-input': 'required name=search_term_string',
			},
		},
	})
}

// First page: the headline, one large feature card, six small cards beside it
// and a row of five. Every later page adds two more rows of five.
const FIRST_PAGE_SIZE = 13
const NEXT_PAGE_SIZE = 10
// Search results are a plain four-column grid, so they load in threes of rows.
const SEARCH_PAGE_SIZE = 12

export async function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url)
	const search = url.searchParams.get('search')?.trim() || null
	// Optional category filter; anything that isn't a real category is ignored.
	const requestedCategory = url.searchParams.get('category')
	const category =
		requestedCategory && isCategorySlug(requestedCategory)
			? requestedCategory
			: null
	const filtering = Boolean(search || category)
	// "skip" comes straight from the URL, so anyone can put anything in it.
	// Anything that isn't a sensible whole number becomes 0 instead of being
	// passed to the database (which would throw and show an error page).
	const requestedSkip = Number(url.searchParams.get('skip') ?? 0)
	const skip =
		Number.isSafeInteger(requestedSkip) && requestedSkip > 0
			? Math.min(requestedSkip, 100_000)
			: 0
	const pageSize = filtering
		? SEARCH_PAGE_SIZE
		: skip === 0
			? FIRST_PAGE_SIZE
			: NEXT_PAGE_SIZE

	const found = await prisma.article.findMany({
		// Only admin-approved articles are public.
		where: {
			status: 'APPROVED',
			...(category ? { category } : {}),
			...(search
				? {
						OR: [
							{ title: { contains: search } },
							{ content: { contains: search } },
						],
					}
				: {}),
		},
		orderBy: { createdAt: 'desc' },
		skip,
		// Fetch one extra to know if there's a next page, without a second query.
		take: pageSize + 1,
		select: {
			id: true,
			title: true,
			content: true,
			createdAt: true,
			category: true,
			owner: { select: { username: true, name: true } },
			images: { take: 1, select: { altText: true, objectKey: true } },
		},
	})

	// Only the headline story shows any body text, and only a few lines of
	// it - so don't send every article's full text to the browser.
	const articles = found.slice(0, pageSize).map((article, index) => ({
		...article,
		content:
			skip === 0 && !filtering && index === 0
				? article.content.slice(0, 320)
				: '',
	}))

	return {
		articles,
		hasMore: found.length > pageSize,
		search,
		category,
	}
}

function HomeCta() {
	const user = useOptionalUser()
	const canPublish = userHasPermission(user, 'create:article:own,any')

	let heading: string
	let body: string
	let primary: { to: string; label: string; icon: IconName }
	let secondary: { to: string; label: string; icon: IconName }

	if (!user) {
		heading = 'Have a story to share?'
		body = 'Sign up to publish articles and join the discussion.'
		primary = { to: '/signup', label: 'Create an account', icon: 'pencil-2' }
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
		<div className="glass flex flex-col items-start justify-between gap-5 rounded-3xl px-6 py-4 backdrop-blur-xl sm:flex-row sm:items-center">
			<div>
				<h2 className="font-display text-body-md font-bold">{heading}</h2>
				<p className="text-muted-foreground text-body-sm mt-1">{body}</p>
			</div>
			<div className="flex flex-none flex-wrap gap-3">
				<Button asChild className="font-sans tracking-normal normal-case">
					<Link to={primary.to}>
						<Icon name={primary.icon}>{primary.label}</Icon>
					</Link>
				</Button>
				<Button
					asChild
					variant="secondary"
					className="font-sans tracking-normal normal-case"
				>
					<Link to={secondary.to}>{secondary.label}</Link>
				</Button>
			</div>
		</div>
	)
}

export default function Index({ loaderData }: Route.ComponentProps) {
	const { search, category } = loaderData
	const filtering = Boolean(search || category)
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

	// Append each page as it arrives. This compares against the last page we
	// handled during render (React's "adjust state when a value changes"
	// pattern) rather than in an effect, so a page is never missed or added
	// twice.
	const [handledPage, setHandledPage] = useState(fetcher.data)
	if (fetcher.data !== handledPage) {
		setHandledPage(fetcher.data)
		// Unrelated fetchers elsewhere on the page (e.g. the footer's theme
		// switch, which redirects back to "/") can cause this fetcher to settle
		// with data that isn't this route's loader shape - guard before using it.
		const page = fetcher.data
		if (page && Array.isArray(page.articles)) {
			setArticles((prev) => [...prev, ...page.articles])
			setHasMore(page.hasMore)
		}
	}

	useEffect(() => {
		const sentinel = sentinelRef.current
		if (!sentinel || !hasMore) return

		const observer = new IntersectionObserver((entries) => {
			if (entries[0]?.isIntersecting && fetcher.state === 'idle') {
				const params = new URLSearchParams()
				if (search) params.set('search', search)
				if (category) params.set('category', category)
				params.set('skip', String(articles.length))
				// "?index" targets this index route's loader; without it the
				// request resolves to the parent layout and no articles come back.
				void fetcher.load(`/?index&${params}`)
			}
		})
		observer.observe(sentinel)
		return () => observer.disconnect()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [hasMore, articles.length, search, category])

	const headline = filtering ? undefined : articles[0]
	const rest = filtering ? articles : articles.slice(1)

	return (
		<main className="container py-10">
			<h1 className="sr-only">
				{search
					? `Search results for "${search}"`
					: category
						? `${getCategory(category)?.label} articles`
						: 'Transformers.Games - Transformers toys, media and games news'}
			</h1>
			{filtering ? (
				<div className="glass mb-8 flex flex-col gap-3 rounded-2xl px-4 py-3 backdrop-blur-xl">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-body-xs flex items-center gap-2">
							<Icon name="magnifying-glass" className="text-muted-foreground" />
							<span>
								<strong>{articles.length}</strong>
								{hasMore ? '+' : ''} result
								{articles.length === 1 && !hasMore ? '' : 's'}
								{search ? (
									<>
										{' '}
										for <strong>"{search}"</strong>
									</>
								) : null}
								{category ? (
									<>
										{' '}
										in <strong>{getCategory(category)?.label}</strong>
									</>
								) : null}
							</span>
						</p>
						<Link
							to="/"
							className="text-muted-foreground hover:text-foreground text-body-xs"
						>
							Clear {search ? 'search' : 'filter'}
						</Link>
					</div>
					<nav
						aria-label="Filter by category"
						className="flex flex-wrap items-center gap-2"
					>
						{[{ slug: null, label: 'All' }, ...CATEGORIES].map((option) => {
							const params = new URLSearchParams()
							if (search) params.set('search', search)
							if (option.slug) params.set('category', option.slug)
							const active = (option.slug ?? null) === category
							return (
								<Link
									key={option.slug ?? 'all'}
									to={params.size ? `/?${params}` : '/'}
									aria-current={active ? 'true' : undefined}
									className={`font-display text-body-2xs rounded-full px-3 py-1 font-bold tracking-wide uppercase backdrop-blur-xl transition-colors ${
										active
											? 'glass-strong dark:text-energon text-teal-700'
											: 'glass hover:border-energon/50'
									}`}
								>
									{option.label}
								</Link>
							)
						})}
					</nav>
				</div>
			) : null}

			{headline ? (
				<>
					<Link
						to={`/users/${headline.owner.username}/articles/${headline.id}`}
						className="group border-border/40 hover:border-energon/50 relative mb-10 block overflow-hidden rounded-3xl border shadow-2xl shadow-black/30 transition-all duration-300"
					>
						<div className="relative h-[400px] overflow-hidden sm:h-[440px] md:h-[480px]">
							{headline.images[0] ? (
								<ParallaxBackground
									image={getArticleImgSrc(headline.images[0].objectKey)}
									altText={headline.images[0].altText ?? ''}
									width={1600}
									height={900}
									// The headline image is the largest thing on screen:
									// load it first instead of lazily.
									isAboveFold
								/>
							) : (
								<ArticleImageFallback className="absolute inset-0 size-full" />
							)}
							<div
								aria-hidden
								className="pointer-events-none absolute inset-0 opacity-20"
								style={{
									backgroundImage:
										'linear-gradient(to right, rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.25) 1px, transparent 1px)',
									backgroundSize: '44px 44px',
								}}
							/>
							<div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
						</div>

						<div className="glass-strong absolute inset-x-4 bottom-4 flex max-w-lg flex-col gap-3 rounded-3xl p-6 text-white backdrop-blur-2xl sm:inset-x-6 sm:bottom-6">
							<div className="flex flex-wrap items-center gap-2">
								<span className="bg-primary/90 text-primary-foreground font-display text-body-2xs w-fit rounded-full px-3 py-1 font-bold tracking-wide uppercase">
									Featured Story
								</span>
								{getCategory(headline.category) ? (
									<span className="glass-strong text-energon font-display text-body-2xs w-fit rounded-full px-3 py-1 font-bold tracking-wide uppercase">
										{getCategory(headline.category)?.label}
									</span>
								) : null}
							</div>
							<h2 className="font-display text-h4 sm:text-h3 md:text-h2 font-bold group-hover:underline">
								{headline.title}
							</h2>
							<p className="line-clamp-2 text-white/70 sm:line-clamp-3">
								{headline.content}
							</p>
							<p className="text-body-xs flex items-center gap-2 text-white/60">
								By {headline.owner.name ?? headline.owner.username} ·{' '}
								{formatDistanceToNow(new Date(headline.createdAt))} ago
							</p>
							<span className="text-energon font-display mt-1 flex w-fit items-center gap-2 text-sm font-bold tracking-wide uppercase">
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
						{filtering
							? `No ${category ? getCategory(category)?.label : ''} articles match${search ? ` "${search}"` : ''}.`.replace(
									'  ',
									' ',
								)
							: 'No articles have been published yet.'}
					</p>
					{filtering ? (
						<Button asChild variant="secondary" size="sm">
							<Link to="/">Clear {search ? 'search' : 'filter'}</Link>
						</Button>
					) : null}
				</div>
			) : null}

			{!filtering && rest.length > 0 ? (
				<div className="mb-5 flex flex-wrap items-center justify-between gap-3">
					<h2 className="text-h6 text-muted-foreground font-display tracking-wide uppercase">
						Trending across every category
					</h2>
					<div className="flex flex-wrap gap-2">
						{CATEGORIES.map((option) => (
							<Link
								key={option.slug}
								to={`/${option.slug}`}
								className="glass hover:border-energon/50 font-display text-body-2xs rounded-full px-3 py-1 font-bold tracking-wide uppercase backdrop-blur-xl transition-colors"
							>
								{option.label}
							</Link>
						))}
					</div>
				</div>
			) : null}

			<ul
				className={
					filtering
						? 'grid gap-6 sm:grid-cols-2 lg:grid-cols-4'
						: 'grid gap-6 sm:grid-cols-2 lg:auto-rows-[240px] lg:grid-cols-5'
				}
			>
				{rest.map((article, i) => {
					// Only the first card gets the large 2x2 slot; everything after
					// it flows in rows of five.
					const isFeature = !filtering && i === 0

					if (isFeature) {
						return (
							<li
								key={article.id}
								className="sm:col-span-2 lg:col-span-2 lg:row-span-2"
							>
								<ArticleFeatureCard article={article} />
							</li>
						)
					}

					return (
						<li key={article.id} className="lg:col-span-1">
							<ArticleGridCard article={article} />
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
