import { Img } from 'openimg/react'
import { Link } from 'react-router'
import { getUserImgSrc } from '#app/utils/misc.tsx'

export interface TeamMember {
	username: string
	name: string | null
	title?: string | null
	image?: { objectKey: string } | null
}

/** A team card for the About page: picture, name and role, linking to the profile. */
export function TeamMemberCard({ member }: { member: TeamMember }) {
	const displayName = member.name ?? member.username

	return (
		<Link
			to={`/users/${member.username}`}
			className="group glass hover:border-energon/50 hover:shadow-energon/20 flex h-full flex-col items-center gap-3 rounded-3xl p-6 text-center backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
		>
			{member.image ? (
				<Img
					src={getUserImgSrc(member.image.objectKey)}
					alt=""
					className="bg-muted size-20 rounded-full object-cover"
					width={160}
					height={160}
				/>
			) : (
				<span className="bg-primary/25 text-primary font-display text-h4 flex size-20 items-center justify-center rounded-full uppercase">
					{displayName.charAt(0)}
				</span>
			)}
			<div>
				<p className="font-display text-body-md font-bold group-hover:underline">
					{displayName}
				</p>
				<p className="text-muted-foreground text-body-xs min-h-[1.125rem]">
					{member.title}
				</p>
			</div>
		</Link>
	)
}
