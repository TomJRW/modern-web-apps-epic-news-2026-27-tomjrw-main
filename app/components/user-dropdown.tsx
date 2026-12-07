import { Img } from 'openimg/react'
import { useRef } from 'react'
import { Link, Form } from 'react-router'
import { getUserImgSrc } from '#app/utils/misc.tsx'
import { userHasPermission, userHasRole, useUser } from '#app/utils/user.ts'
import { Button } from './ui/button'
import {
	DropdownMenu,
	DropdownMenuTrigger,
	DropdownMenuPortal,
	DropdownMenuContent,
	DropdownMenuItem,
} from './ui/dropdown-menu'
import { Icon } from './ui/icon'

export function UserDropdown() {
	const user = useUser()
	const formRef = useRef<HTMLFormElement>(null)
	// Editors hold create:article:own, admins create:article:any.
	const canPublish = userHasPermission(user, 'create:article:own,any')
	const canReviewArticles = userHasPermission(user, 'update:article:any')
	const isAdmin = userHasRole(user, 'admin')
	const canModerate = userHasPermission(user, 'update:comment:any')
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button asChild variant="secondary">
					<Link
						to={`/users/${user.username}`}
						// this is for progressive enhancement
						onClick={(e) => e.preventDefault()}
						className="flex items-center gap-2"
						aria-label="User menu"
					>
						<Img
							className="size-8 rounded-full object-cover"
							alt={user.name ?? user.username}
							src={getUserImgSrc(user.image?.objectKey)}
							width={256}
							height={256}
							aria-hidden="true"
						/>
						<span className="text-body-sm font-bold">
							{user.name ?? user.username}
						</span>
					</Link>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuPortal>
				<DropdownMenuContent sideOffset={8} align="end">
					<DropdownMenuItem asChild>
						<Link prefetch="intent" to={`/users/${user.username}`}>
							<Icon className="text-body-md" name="avatar">
								Profile
							</Icon>
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link prefetch="intent" to={`/users/${user.username}/inbox`}>
							<Icon className="text-body-md" name="envelope-closed">
								Inbox
							</Icon>
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link prefetch="intent" to={`/users/${user.username}/comments`}>
							<Icon className="text-body-md" name="file-text">
								My comments
							</Icon>
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link prefetch="intent" to="/settings/profile">
							<Icon className="text-body-md" name="mixer-horizontal">
								Settings
							</Icon>
						</Link>
					</DropdownMenuItem>
					{canPublish ? (
						<DropdownMenuItem asChild>
							<Link prefetch="intent" to={`/users/${user.username}/articles`}>
								<Icon className="text-body-md" name="pencil-2">
									Articles
								</Icon>
							</Link>
						</DropdownMenuItem>
					) : null}
					{canReviewArticles ? (
						<DropdownMenuItem asChild>
							<Link prefetch="intent" to="/admin/articles">
								<Icon className="text-body-md" name="check">
									Review articles
								</Icon>
							</Link>
						</DropdownMenuItem>
					) : null}
					{isAdmin ? (
						<DropdownMenuItem asChild>
							<Link prefetch="intent" to="/admin/users">
								<Icon className="text-body-md" name="lock-closed">
									Manage accounts
								</Icon>
							</Link>
						</DropdownMenuItem>
					) : null}
					{canModerate ? (
						<DropdownMenuItem asChild>
							<Link prefetch="intent" to="/admin/comments">
								<Icon className="text-body-md" name="question-mark-circled">
									Moderate comments
								</Icon>
							</Link>
						</DropdownMenuItem>
					) : null}
					<Form action="/logout" method="POST" ref={formRef}>
						<DropdownMenuItem asChild>
							<button type="submit" className="w-full">
								<Icon className="text-body-md" name="exit">
									Logout
								</Icon>
							</button>
						</DropdownMenuItem>
					</Form>
				</DropdownMenuContent>
			</DropdownMenuPortal>
		</DropdownMenu>
	)
}
