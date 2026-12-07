import { Link } from 'react-router'
import { TeamMemberCard } from '#app/components/team-member-card.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { seoMeta } from '#app/utils/seo.ts'
import { type Route } from './+types/about.ts'

export const meta: Route.MetaFunction = ({ matches }) =>
	seoMeta({
		title: 'About',
		description:
			'Who writes and moderates Transformers.Games - a community news hub for Transformers toys, media and games.',
		matches,
		path: '/about',
	})

export async function loader() {
	const members = await prisma.user.findMany({
		where: { title: { not: null } },
		orderBy: { createdAt: 'asc' },
		select: {
			username: true,
			name: true,
			title: true,
			image: { select: { objectKey: true } },
			roles: { select: { name: true } },
		},
	})

	// Staff first: admins, then editors, then everyone else with a title.
	const rank = (member: (typeof members)[number]) =>
		member.roles.some((r) => r.name === 'admin')
			? 0
			: member.roles.some((r) => r.name === 'editor')
				? 1
				: 2
	const team = members
		.sort((a, b) => rank(a) - rank(b))
		.map(({ roles: _roles, ...member }) => member)

	return { team }
}

const values = [
	{
		title: 'Community first',
		body: 'Every story is written by a reader. We just keep the lights on.',
	},
	{
		title: 'Open discussion',
		body: 'Comments are moderated so debate stays friendly.',
	},
	{
		title: 'Fast & accessible',
		body: 'Light and dark themes, mobile-first, keyboard friendly.',
	},
]

export default function AboutRoute({ loaderData }: Route.ComponentProps) {
	return (
		<main className="container py-14">
			<div className="mx-auto flex max-w-4xl flex-col items-center gap-10">
				<header className="flex flex-col items-center gap-4 text-center">
					<span className="text-energon font-display text-body-2xs font-bold tracking-wide uppercase">
						About
					</span>
					<h1 className="font-display text-h2 md:text-h1">
						Built by fans, for fans
					</h1>
					<p className="text-muted-foreground max-w-2xl">
						Transformers.Games is a community news hub covering{' '}
						<Link
							to="/toys"
							className="hover:text-foreground underline-offset-2 hover:underline"
						>
							toys
						</Link>
						,{' '}
						<Link
							to="/media"
							className="hover:text-foreground underline-offset-2 hover:underline"
						>
							media
						</Link>{' '}
						and{' '}
						<Link
							to="/games"
							className="hover:text-foreground underline-offset-2 hover:underline"
						>
							games
						</Link>{' '}
						from across the Transformers universe. Articles are written by
						readers like you and moderated by our team.
					</p>
				</header>

				{loaderData.team.length > 0 ? (
					<ul
						aria-label="The team"
						className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3"
					>
						{loaderData.team.map((member) => (
							<li key={member.username}>
								<TeamMemberCard member={member} />
							</li>
						))}
					</ul>
				) : null}

				<ul className="grid w-full gap-4 sm:grid-cols-3">
					{values.map((value) => (
						<li
							key={value.title}
							className="glass-strong rounded-2xl p-5 backdrop-blur-xl"
						>
							<p className="font-bold">{value.title}</p>
							<p className="text-muted-foreground text-body-xs mt-1.5">
								{value.body}
							</p>
						</li>
					))}
				</ul>
			</div>
		</main>
	)
}
