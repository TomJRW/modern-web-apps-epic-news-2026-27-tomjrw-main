import { data, Form, Link } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { z } from 'zod'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { cn, useIsPending } from '#app/utils/misc.tsx'
import { requireUserWithRole } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/users.ts'

// Account management for IT / site admins. Every account has exactly one
// of three access levels:
//   admin  - full access: approve articles, moderate comments, manage accounts
//   editor - can write articles (an admin approves them before they go public)
//   user   - can comment
const ACCESS_LEVELS = ['admin', 'editor', 'user'] as const
type AccessLevel = (typeof ACCESS_LEVELS)[number]

const accessDescriptions: Record<AccessLevel, string> = {
	admin: 'Full access: approves articles, moderates comments, manages accounts',
	editor: 'Writes articles, which an admin approves before they go public',
	user: 'Reads and comments',
}

function accessLevelOf(roles: Array<{ name: string }>): AccessLevel {
	const names = roles.map((r) => r.name)
	if (names.includes('admin')) return 'admin'
	if (names.includes('editor')) return 'editor'
	return 'user'
}

export async function loader({ request }: Route.LoaderArgs) {
	const adminId = await requireUserWithRole(request, 'admin')

	const users = await prisma.user.findMany({
		orderBy: [{ createdAt: 'asc' }],
		select: {
			id: true,
			username: true,
			name: true,
			email: true,
			roles: { select: { name: true } },
			connections: { select: { providerName: true } },
			password: { select: { userId: true } },
			_count: { select: { articles: true, comments: true } },
		},
	})

	return {
		adminId,
		users: users
			.map((user) => ({ ...user, access: accessLevelOf(user.roles) }))
			.sort(
				(a, b) =>
					ACCESS_LEVELS.indexOf(a.access) - ACCESS_LEVELS.indexOf(b.access),
			),
	}
}

const SetAccessSchema = z.object({
	userId: z.string(),
	access: z.enum(ACCESS_LEVELS),
})

export async function action({ request }: Route.ActionArgs) {
	const adminId = await requireUserWithRole(request, 'admin')

	const formData = await request.formData()
	await validateCSRF(formData, request.headers)
	const submission = SetAccessSchema.safeParse({
		userId: formData.get('userId'),
		access: formData.get('access'),
	})
	if (!submission.success) {
		return data({ error: 'Invalid request' }, { status: 400 })
	}
	const { userId, access } = submission.data

	// An admin can't demote themselves - that could leave the site with
	// nobody able to manage accounts.
	if (userId === adminId && access !== 'admin') {
		return data(
			{ error: 'You cannot remove your own admin access' },
			{ status: 400 },
		)
	}

	// Admins keep the base "user" role as well, matching the seeded admin.
	const roleNames = access === 'admin' ? ['admin', 'user'] : [access]
	await prisma.user.update({
		where: { id: userId },
		data: { roles: { set: roleNames.map((name) => ({ name })) } },
	})

	return { success: true }
}

export default function AdminUsersRoute({
	loaderData,
	actionData,
}: Route.ComponentProps) {
	const error = actionData && 'error' in actionData ? actionData.error : null
	return (
		<main className="container py-12">
			<h1 className="text-h2 mb-2">Manage accounts</h1>
			<p className="text-muted-foreground mb-6">
				Set each account&apos;s access level. Changes apply immediately.
			</p>
			<dl className="text-body-xs mb-8 grid gap-2 sm:grid-cols-3">
				{ACCESS_LEVELS.map((level) => (
					<div key={level} className="glass rounded-2xl p-3 backdrop-blur-xl">
						<dt className="font-display font-bold tracking-wide uppercase">
							{level}
						</dt>
						<dd className="text-muted-foreground">
							{accessDescriptions[level]}
						</dd>
					</div>
				))}
			</dl>
			{error ? (
				<p role="alert" className="text-foreground-destructive mb-4">
					{error}
				</p>
			) : null}
			<div className="glass overflow-x-auto rounded-2xl backdrop-blur-xl">
				<table className="text-body-xs w-full text-left">
					<thead className="text-muted-foreground font-display tracking-wide uppercase">
						<tr>
							<th className="p-3">Account</th>
							<th className="p-3">Email</th>
							<th className="p-3">Sign-in</th>
							<th className="p-3">Articles</th>
							<th className="p-3">Comments</th>
							<th className="p-3">Access level</th>
						</tr>
					</thead>
					<tbody>
						{loaderData.users.map((user) => (
							<tr key={user.id} className="border-border border-t">
								<td className="p-3">
									<Link
										className="font-bold underline"
										to={`/users/${user.username}`}
									>
										{user.name ?? user.username}
									</Link>
									<span className="text-muted-foreground">
										{' '}
										@{user.username}
									</span>
								</td>
								<td className="p-3">{user.email}</td>
								<td className="p-3">
									{[
										...(user.password ? ['password'] : []),
										...new Set(user.connections.map((c) => c.providerName)),
									].join(', ') || 'none'}
								</td>
								<td className="p-3">{user._count.articles}</td>
								<td className="p-3">{user._count.comments}</td>
								<td className="p-3">
									<AccessForm
										userId={user.id}
										username={user.username}
										access={user.access}
										isSelf={user.id === loaderData.adminId}
									/>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</main>
	)
}

function AccessForm({
	userId,
	username,
	access,
	isSelf,
}: {
	userId: string
	username: string
	access: AccessLevel
	isSelf: boolean
}) {
	const isPending = useIsPending()
	return (
		<Form method="POST" className="flex flex-wrap items-center gap-1">
			<AuthenticityTokenInput />
			<input type="hidden" name="userId" value={userId} />
			{ACCESS_LEVELS.map((level) => (
				<Button
					key={level}
					type="submit"
					name="access"
					value={level}
					size="sm"
					variant={level === access ? 'default' : 'secondary'}
					aria-pressed={level === access}
					aria-label={`Set ${username} to ${level}`}
					disabled={
						isPending || level === access || (isSelf && level !== 'admin')
					}
					className={cn(level === access && 'disabled:opacity-100')}
				>
					{level}
				</Button>
			))}
		</Form>
	)
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>Only admins can manage accounts</p>,
			}}
		/>
	)
}
