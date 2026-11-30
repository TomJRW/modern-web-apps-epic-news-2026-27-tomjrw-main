import { Link } from 'react-router'

export interface TrendingTickerArticle {
	id: string
	title: string
	owner: { username: string }
}

// A breaking-news-style ticker that sits above the top nav, window-wide -
// the freshest headlines scroll past continuously on every page.
export default function TrendingTicker({
	articles,
}: {
	articles: TrendingTickerArticle[]
}) {
	const items = articles.slice(0, 8)
	if (items.length === 0) return null

	const row = (hidden: boolean) => (
		<div
			aria-hidden={hidden || undefined}
			className={
				hidden
					? 'flex flex-none gap-10 motion-reduce:hidden'
					: 'flex flex-none gap-10'
			}
		>
			{items.map((article, i) => (
				<Link
					key={`${article.id}-${hidden ? 'dup' : 'base'}`}
					to={`/users/${article.owner.username}/articles/${article.id}`}
					className="text-body-2xs hover:text-energon flex flex-none items-center gap-2 font-semibold whitespace-nowrap transition-colors"
				>
					<span className="text-energon font-display font-bold">#{i + 1}</span>
					{article.title}
				</Link>
			))}
		</div>
	)

	return (
		<div className="border-border bg-muted/40 border-b backdrop-blur-md">
			<div className="from-primary via-energon to-primary h-0.5 bg-gradient-to-r" />
			<div className="group relative flex items-center overflow-hidden px-4 py-2.5">
				<div className="animate-marquee flex w-max gap-10 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
					{row(false)}
					{row(true)}
				</div>
				<div className="from-muted/40 pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r to-transparent sm:w-16" />
				<div className="from-muted/40 pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l to-transparent sm:w-16" />
			</div>
		</div>
	)
}
