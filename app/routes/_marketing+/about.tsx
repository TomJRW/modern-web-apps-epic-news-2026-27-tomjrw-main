import { Link } from 'react-router'
import transformersGamesLogo from '#app/assets/png/transformers-games-logo.png'
import { TeamMemberCard } from '#app/components/team-member-card.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { type Route } from './+types/about.ts'

export const meta: Route.MetaFunction = () => [
	{ title: 'About | Transformers.Games' },
	{ name: 'description', content: 'Who writes and moderates Transformers.Games.' },
]

export async function loader() {
	const team = await prisma.user.findMany({
		where: { title: { not: null } },
		orderBy: { createdAt: 'asc' },
		select: {
			username: true,
			name: true,
			title: true,
			bio: true,
			twitterUrl: true,
			instagramUrl: true,
			websiteUrl: true,
			image: { select: { objectKey: true } },
		},
	})

	return { team }
}

export default function AboutRoute({ loaderData }: Route.ComponentProps) {
	return (
		<main className="container py-10">
			<div className="glass mb-10 rounded-3xl px-8 py-10 backdrop-blur-xl">
				<span className="text-energon font-display text-body-2xs font-bold tracking-wide uppercase">
					About
				</span>
				<h1 className="text-h2 mt-2">About Transformers.Games</h1>
				<p className="text-muted-foreground mt-3 max-w-2xl">
					Transformers.Games covers Transformers{' '}
					<Link to="/toys" className="text-foreground underline underline-offset-2">
						toys
					</Link>
					,{' '}
					<Link to="/media" className="text-foreground underline underline-offset-2">
						media
					</Link>{' '}
					and{' '}
					<Link to="/games" className="text-foreground underline underline-offset-2">
						games
					</Link>{' '}
					- written and moderated by the team below.
				</p>
			</div>

			<div className="mb-16">
				<span className="text-energon font-display text-body-2xs font-bold tracking-wide uppercase">
					Manifesto
				</span>
				<p className="text-h4 mt-2 max-w-3xl">
					We think fan coverage deserves the same care as the real press -
					just with more love for the toy aisle.
				</p>
				<ul className="mt-8 grid gap-4 sm:grid-cols-3">
					<li className="glass rounded-2xl p-5 backdrop-blur-xl">
						<p className="font-bold">Fans first</p>
						<p className="text-muted-foreground text-body-sm mt-1">
							Every story is written by someone who actually collects, plays,
							or watches this stuff - not a wire-service rewrite.
						</p>
					</li>
					<li className="glass rounded-2xl p-5 backdrop-blur-xl">
						<p className="font-bold">Moderated, not locked down</p>
						<p className="text-muted-foreground text-body-sm mt-1">
							Comments are reviewed before they go live, but we'd rather
							approve a messy debate than delete one.
						</p>
					</li>
					<li className="glass rounded-2xl p-5 backdrop-blur-xl">
						<p className="font-bold">Open to everyone</p>
						<p className="text-muted-foreground text-body-sm mt-1">
							No paywall, no pay-to-win hype. Create an account and you can
							comment, save stories, and eventually write your own.
						</p>
					</li>
				</ul>
			</div>

			{loaderData.team.length > 0 ? (
				<>
					<h2 className="font-display text-body-xs text-muted-foreground mb-4 font-bold tracking-wide uppercase">
						Meet the team
					</h2>
					<ul className="mb-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{loaderData.team.map((member) => (
							<li key={member.username}>
								<TeamMemberCard member={member} />
							</li>
						))}
					</ul>
				</>
			) : null}

			<div>
				<h2 className="font-display text-body-xs text-muted-foreground mb-4 font-bold tracking-wide uppercase">
					More from the team
				</h2>
				<a
					href="https://github.com/DpzLuna/transformers-games"
					target="_blank"
					rel="noreferrer noopener"
					className="group glass hover:border-energon/50 hover:shadow-energon/20 flex flex-col items-center gap-4 rounded-3xl px-6 py-10 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
				>
					<img
						src={transformersGamesLogo}
						alt="Transformers Games"
						className="h-auto w-full max-w-md"
					/>
					<p className="text-body-sm text-muted-foreground max-w-xl text-center">
						A fan platform for tracking, modding and launching Transformers
						games - built by the Transformers.Games team.
					</p>
				</a>
			</div>
		</main>
	)
}
