import { invariantResponse } from '@epic-web/invariant'
import { formatDistanceToNow } from 'date-fns'
import { Link, data } from 'react-router'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { requireUserId } from '#app/utils/auth.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { type Route } from './+types/inbox.ts'

export async function loader({ params, request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const owner = await prisma.user.findFirst({
		where: { username: params.username },
		select: { id: true },
	})
	invariantResponse(owner, 'Not found', { status: 404 })

	// Your inbox is private - only you can see replies sent to you.
	if (owner.id !== userId) {
		throw data('Not allowed', { status: 403 })
	}

	// Replies other people have left on your comments.
	const replies = await prisma.comment.findMany({
		where: {
			status: 'APPROVED',
			parent: { authorId: userId },
			NOT: { authorId: userId },
		},
		orderBy: { createdAt: 'desc' },
		select: {
			id: true,
			content: true,
			createdAt: true,
			author: { select: { username: true, name: true } },
			article: { select: { id: true, title: true, owner: { select: { username: true } } } },
		},
	})

	return { replies }
}

export default function InboxRoute({ loaderData }: Route.ComponentProps) {
	return (
		<main className="container py-12">
			<h1 className="text-h2 mb-6">Inbox</h1>
			{loaderData.replies.length === 0 ? (
				<p className="text-muted-foreground">
					No one has replied to your comments yet.
				</p>
			) : (
				<ul className="flex flex-col gap-4">
					{loaderData.replies.map((reply) => (
						<li key={reply.id} className="bg-muted rounded-lg p-4">
							<p className="text-body-xs text-muted-foreground mb-2">
								<strong>{reply.author.name ?? reply.author.username}</strong>{' '}
								replied on{' '}
								<Link
									className="underline"
									to={`/users/${reply.article.owner.username}/articles/${reply.article.id}`}
								>
									{reply.article.title}
								</Link>{' '}
								· {formatDistanceToNow(new Date(reply.createdAt))} ago
							</p>
							<p className="text-sm whitespace-break-spaces">{reply.content}</p>
						</li>
					))}
				</ul>
			)}
		</main>
	)
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>That's not your inbox</p>,
				404: () => <p>No user with that username exists</p>,
			}}
		/>
	)
}
