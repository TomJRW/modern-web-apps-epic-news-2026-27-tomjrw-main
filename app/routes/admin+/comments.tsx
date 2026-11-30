import { formatDistanceToNow } from 'date-fns'
import { data, Form, Link } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { z } from 'zod'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { useIsPending } from '#app/utils/misc.tsx'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/comments.ts'

export async function loader({ request }: Route.LoaderArgs) {
	await requireUserWithPermission(request, 'update:comment:any')

	const comments = await prisma.comment.findMany({
		where: { status: 'PENDING' },
		orderBy: { createdAt: 'asc' },
		select: {
			id: true,
			content: true,
			createdAt: true,
			author: { select: { username: true, name: true } },
			article: { select: { id: true, title: true, owner: { select: { username: true } } } },
		},
	})

	return { comments }
}

const ModerateCommentSchema = z.object({
	commentId: z.string(),
	intent: z.enum(['approve-comment', 'reject-comment']),
})

export async function action({ request }: Route.ActionArgs) {
	await requireUserWithPermission(request, 'update:comment:any')

	const formData = await request.formData()
	await validateCSRF(formData, request.headers)
	const submission = ModerateCommentSchema.safeParse({
		commentId: formData.get('commentId'),
		intent: formData.get('intent'),
	})
	if (!submission.success) {
		return data({ error: 'Invalid request' }, { status: 400 })
	}

	const { commentId, intent } = submission.data
	await prisma.comment.update({
		where: { id: commentId },
		data: { status: intent === 'approve-comment' ? 'APPROVED' : 'REJECTED' },
	})

	return { success: true }
}

export default function AdminCommentsRoute({ loaderData }: Route.ComponentProps) {
	return (
		<main className="container py-12">
			<h1 className="text-h2 mb-6">Moderate comments</h1>
			{loaderData.comments.length === 0 ? (
				<p className="text-muted-foreground">
					Nothing waiting for review right now 🎉
				</p>
			) : (
				<ul className="flex flex-col gap-4">
					{loaderData.comments.map((comment) => (
						<li key={comment.id} className="glass rounded-2xl p-4 backdrop-blur-xl">
							<p className="text-body-xs text-muted-foreground mb-2">
								<strong>{comment.author.name ?? comment.author.username}</strong>{' '}
								on{' '}
								<Link
									className="underline"
									to={`/users/${comment.article.owner.username}/articles/${comment.article.id}`}
								>
									{comment.article.title}
								</Link>{' '}
								· {formatDistanceToNow(new Date(comment.createdAt))} ago
							</p>
							<p className="mb-4 text-sm whitespace-break-spaces">
								{comment.content}
							</p>
							<div className="flex gap-2">
								<ModerateForm commentId={comment.id} intent="approve-comment" />
								<ModerateForm commentId={comment.id} intent="reject-comment" />
							</div>
						</li>
					))}
				</ul>
			)}
		</main>
	)
}

function ModerateForm({
	commentId,
	intent,
}: {
	commentId: string
	intent: 'approve-comment' | 'reject-comment'
}) {
	const isPending = useIsPending()
	return (
		<Form method="POST">
			<AuthenticityTokenInput />
			<input type="hidden" name="commentId" value={commentId} />
			<Button
				type="submit"
				name="intent"
				value={intent}
				disabled={isPending}
				variant={intent === 'approve-comment' ? 'default' : 'destructive'}
				size="sm"
			>
				{intent === 'approve-comment' ? 'Approve' : 'Reject'}
			</Button>
		</Form>
	)
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>You are not allowed to do that</p>,
			}}
		/>
	)
}
