import { invariantResponse } from '@epic-web/invariant'
import { formatDistanceToNow } from 'date-fns'
import { Link, data } from 'react-router'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { requireUserId } from '#app/utils/auth.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { type Route } from './+types/comments.ts'

const statusLabels: Record<string, string> = {
	PENDING: 'Awaiting approval',
	APPROVED: 'Live',
	REJECTED: 'Not approved',
}

export async function loader({ params, request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const owner = await prisma.user.findFirst({
		where: { username: params.username },
		select: { id: true },
	})
	invariantResponse(owner, 'Not found', { status: 404 })

	// Your comment history is private - it includes comments that aren't
	// public yet (pending) or never will be (rejected).
	if (owner.id !== userId) {
		throw data('Not allowed', { status: 403 })
	}

	const comments = await prisma.comment.findMany({
		where: { authorId: userId },
		orderBy: { createdAt: 'desc' },
		select: {
			id: true,
			content: true,
			status: true,
			createdAt: true,
			article: { select: { id: true, title: true, owner: { select: { username: true } } } },
		},
	})

	return { comments }
}

export default function CommentHistoryRoute({ loaderData }: Route.ComponentProps) {
	return (
		<main className="container py-12">
			<h1 className="text-h2 mb-6">Your comments</h1>
			{loaderData.comments.length === 0 ? (
				<p className="text-muted-foreground">
					You haven't commented on anything yet.
				</p>
			) : (
				<ul className="flex flex-col gap-4">
					{loaderData.comments.map((comment) => (
						<li key={comment.id} className="bg-muted rounded-lg p-4">
							<div className="text-body-xs text-muted-foreground mb-2 flex items-center justify-between gap-2">
								<span>
									On{' '}
									<Link
										className="underline"
										to={`/users/${comment.article.owner.username}/articles/${comment.article.id}`}
									>
										{comment.article.title}
									</Link>{' '}
									· {formatDistanceToNow(new Date(comment.createdAt))} ago
								</span>
								<span>{statusLabels[comment.status] ?? comment.status}</span>
							</div>
							<p className="text-sm whitespace-break-spaces">{comment.content}</p>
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
				403: () => <p>That's not your comment history</p>,
				404: () => <p>No user with that username exists</p>,
			}}
		/>
	)
}
