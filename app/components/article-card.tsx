import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { Link } from 'react-router'
import { ArticleImageFallback } from '#app/components/article-image-fallback.tsx'
import { getCategory } from '#app/utils/categories.ts'
import { getArticleImgSrc } from '#app/utils/misc.tsx'

export interface ArticleCardData {
	id: string
	title: string
	createdAt: string | Date
	category: string
	owner: { username: string; name: string | null }
	images: { altText: string | null; objectKey: string }[]
}

const categoryPillClass: Record<string, string> = {
	toys: 'text-energon',
	// text-primary is near-black in light mode, so Media pills looked unlike the
	// other categories there. Blue keeps the dark-mode look; violet-300 was too
	// pale on the light pill, so Games gets a darker violet in light mode.
	media: 'text-blue-600 dark:text-blue-400',
	games: 'text-violet-600 dark:text-violet-300',
}

function CategoryPill({ category }: { category: string }) {
	const meta = getCategory(category)
	if (!meta) return null
	return (
		<span
			// Solid fill rather than backdrop-blur: a blurred pill nested inside the
			// (also blurred) glass card smears in Chrome and becomes unreadable.
			className={`bg-background/80 border-glass-border font-display text-body-2xs w-fit rounded-full border px-2.5 py-0.5 font-bold tracking-wide uppercase ${categoryPillClass[category] ?? 'text-foreground'}`}
		>
			{meta.label}
		</span>
	)
}

function CardImage({
	article,
	size,
}: {
	article: ArticleCardData
	size: number
}) {
	return (
		<>
			{article.images[0] ? (
				<Img
					src={getArticleImgSrc(article.images[0].objectKey)}
					alt={article.images[0].altText ?? ''}
					className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
					width={size}
					height={size}
				/>
			) : (
				<ArticleImageFallback
					className="absolute inset-0 size-full"
					pulse={false}
				/>
			)}
			<div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 via-45% to-transparent" />
		</>
	)
}

const cardClass =
	'group border-border/40 hover:border-energon/50 hover:shadow-energon/20 relative flex h-full items-end overflow-hidden rounded-3xl border transition-all duration-300 hover:-translate-y-0.5'

/** A large card for a 2-col/2-row feature slot - image-forward with overlaid text. */
export function ArticleFeatureCard({ article }: { article: ArticleCardData }) {
	const byline = `By ${article.owner.name ?? article.owner.username} · ${formatDistanceToNow(new Date(article.createdAt))} ago`
	return (
		<Link
			to={`/users/${article.owner.username}/articles/${article.id}`}
			className={`${cardClass} min-h-[260px] hover:shadow-2xl`}
		>
			<CardImage article={article} size={960} />
			<div className="relative flex flex-col gap-2 p-5 text-white">
				<CategoryPill category={article.category} />
				<h3 className="font-display text-h5 line-clamp-3 font-bold group-hover:underline">
					{article.title}
				</h3>
				<p className="text-body-xs text-white/70">{byline}</p>
			</div>
		</Link>
	)
}

/** The standard grid card - the image fills the card and the text sits over it. */
export function ArticleGridCard({ article }: { article: ArticleCardData }) {
	const byline = `By ${article.owner.name ?? article.owner.username} · ${formatDistanceToNow(new Date(article.createdAt))} ago`
	return (
		<Link
			to={`/users/${article.owner.username}/articles/${article.id}`}
			className={`${cardClass} min-h-[240px] hover:shadow-xl`}
		>
			<CardImage article={article} size={480} />
			<div className="relative flex flex-col gap-2 p-4 text-white">
				<CategoryPill category={article.category} />
				<h3 className="font-display text-body-sm line-clamp-3 leading-snug font-bold group-hover:underline">
					{article.title}
				</h3>
				<p className="text-body-2xs text-white/70">{byline}</p>
			</div>
		</Link>
	)
}
