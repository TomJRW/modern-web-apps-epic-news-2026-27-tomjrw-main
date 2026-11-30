import { Img } from 'openimg/react'
import { Link } from 'react-router'
import { Icon } from '#app/components/ui/icon.tsx'
import { getUserImgSrc } from '#app/utils/misc.tsx'

export interface TeamMember {
	username: string
	name: string | null
	title?: string | null
	bio?: string | null
	twitterUrl?: string | null
	instagramUrl?: string | null
	websiteUrl?: string | null
	image?: { objectKey: string } | null
}

export function TeamMemberCard({ member }: { member: TeamMember }) {
	const displayName = member.name ?? member.username

	return (
		<div className="border-border bg-muted/30 hover:border-energon/50 hover:shadow-energon/20 flex h-full flex-col items-center gap-3 rounded-2xl border p-6 text-center backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
			<Link
				to={`/users/${member.username}`}
				className="group flex flex-col items-center gap-3"
			>
				<Img
					src={getUserImgSrc(member.image?.objectKey)}
					alt={displayName}
					className="size-20 rounded-full object-cover"
					width={160}
					height={160}
				/>
				<div>
					<p className="font-bold group-hover:underline">{displayName}</p>
					<p className="text-primary text-body-xs min-h-[1.125rem]">
						{member.title}
					</p>
				</div>
			</Link>

			<p className="text-muted-foreground text-body-xs line-clamp-2 min-h-[2.25rem]">
				{member.bio}
			</p>

			<div className="text-muted-foreground mt-auto flex min-h-5 gap-3 pt-1">
				{member.twitterUrl ? (
					<a
						href={member.twitterUrl}
						target="_blank"
						rel="noreferrer noopener"
						aria-label={`${displayName} on X`}
						className="hover:text-energon"
					>
						<Icon name="brand-x" size="sm" />
					</a>
				) : null}
				{member.instagramUrl ? (
					<a
						href={member.instagramUrl}
						target="_blank"
						rel="noreferrer noopener"
						aria-label={`${displayName} on Instagram`}
						className="hover:text-energon"
					>
						<Icon name="brand-instagram" size="sm" />
					</a>
				) : null}
				{member.websiteUrl ? (
					<a
						href={member.websiteUrl}
						target="_blank"
						rel="noreferrer noopener"
						aria-label={`${displayName}'s website`}
						className="hover:text-energon"
					>
						<Icon name="link-2" size="sm" />
					</a>
				) : null}
			</div>
		</div>
	)
}
