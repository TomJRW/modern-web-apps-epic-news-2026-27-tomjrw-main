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
	media: 'text-primary',
	games: 'text-violet-300',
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

/** A large card for a 2-col/2-row feature slot - image-forward with overlaid text. */
export function ArticleFeatureCard({ article }: { article: ArticleCardData }) {
	const byline = `By ${article.owner.name ?? article.owner.username} · ${formatDistanceToNow(new Date(article.createdAt))} ago`
	return (
		<Link
			to={`/users/${article.owner.username}/articles/${article.id}`}
			className="group border-border/40 hover:border-energon/50 hover:shadow-energon/20 relative flex h-full min-h-[260px] items-end overflow-hidden rounded-3xl border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl"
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
			<div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
			<div className="glass-strong relative m-3 flex flex-col gap-2 rounded-2xl p-4 text-white backdrop-blur-xl">
				<CategoryPill category={article.category} />
				<h3 className="text-h5 line-clamp-3 font-bold group-hover:underline">
					{article.title}
				</h3>
				<p className="text-body-xs text-white/70">{byline}</p>
			</div>
		</Link>
	)
}

/** The standard grid card - image on top, text below, same height across a row. */
export function ArticleGridCard({ article }: { article: ArticleCardData }) {
	const byline = `By ${article.owner.name ?? article.owner.username} · ${formatDistanceToNow(new Date(article.createdAt))} ago`
	return (
		<Link
			to={`/users/${article.owner.username}/articles/${article.id}`}
			className="group glass hover:border-energon/50 hover:shadow-energon/20 flex h-full flex-col overflow-hidden rounded-3xl backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
		>
			<div className="relative">
				{article.images[0] ? (
					<Img
						src={getArticleImgSrc(article.images[0].objectKey)}
						alt={article.images[0].altText ?? ''}
						className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105"
						width={480}
						height={320}
					/>
				) : (
					<ArticleImageFallback className="aspect-video w-full" pulse={false} />
				)}
				<div className="absolute top-3 left-3">
					<CategoryPill category={article.category} />
				</div>
			</div>
			<div className="flex flex-1 flex-col gap-2 p-4">
				<h3 className="text-body-sm line-clamp-2 min-h-[2.5rem] leading-snug font-bold group-hover:underline">
					{article.title}
				</h3>
				<p className="text-body-2xs text-muted-foreground mt-auto">{byline}</p>
			</div>
		</Link>
	)
}
