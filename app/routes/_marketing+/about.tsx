import transformersGamesLogo from '#app/assets/png/transformers-games-logo.png'
import { TeamMemberCard } from '#app/components/team-member-card.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { type Route } from './+types/about.ts'

export const meta: Route.MetaFunction = () => [
	{ title: 'About | Epic News' },
	{ name: 'description', content: 'Who writes and moderates Epic News.' },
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
			<div className="mb-10 max-w-2xl">
				<h1 className="text-h2">About Epic News</h1>
				<p className="text-muted-foreground mt-3">
					Epic News covers Transformers toys, comics, games and movies - written
					and moderated by the team below.
				</p>
			</div>

			{loaderData.team.length > 0 ? (
				<>
					<h2 className="text-h5 mb-4">Meet the team</h2>
					<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{loaderData.team.map((member) => (
							<li key={member.username}>
								<TeamMemberCard member={member} />
							</li>
						))}
					</ul>
				</>
			) : null}

			<div className="mt-16">
				<h2 className="text-h5 mb-4">More from the team</h2>
				<a
					href="https://github.com/DpzLuna/transformers-games"
					target="_blank"
					rel="noreferrer noopener"
					className="group border-border hover:border-energon/50 hover:shadow-energon/20 flex flex-col items-center gap-4 rounded-2xl border bg-[#0b0f1a]/80 px-6 py-10 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#10152399] hover:shadow-lg"
				>
					<img
						src={transformersGamesLogo}
						alt="Transformers Games"
						className="h-auto w-full max-w-md"
					/>
					<p className="text-body-sm max-w-xl text-center text-white/70">
						A fan platform for tracking, modding and launching Transformers
						games - built by the Epic News team.
					</p>
				</a>
			</div>
		</main>
	)
}
