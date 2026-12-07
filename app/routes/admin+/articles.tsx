import { formatDistanceToNow } from 'date-fns'
import { data, Form, Link } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { z } from 'zod'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { Button } from '#app/components/ui/button.tsx'
import {
	articleStatusClasses,
	articleStatusLabels,
} from '#app/utils/article-status.ts'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { cn, useIsPending } from '#app/utils/misc.tsx'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/articles.ts'

// The admin review queue: editors submit articles as PENDING, and an admin
// approves (publishes) or rejects them here.
export async function loader({ request }: Route.LoaderArgs) {
	await requireUserWithPermission(request, 'update:article:any')

	const select = {
		id: true,
		title: true,
		content: true,
		category: true,
		status: true,
		createdAt: true,
		reviewedAt: true,
		owner: { select: { username: true, name: true } },
		reviewedBy: { select: { username: true, name: true } },
	} as const

	const [pending, recentlyReviewed] = await Promise.all([
		prisma.article.findMany({
			where: { status: 'PENDING' },
			orderBy: { createdAt: 'asc' },
			select,
		}),
		prisma.article.findMany({
			where: {
				status: { in: ['APPROVED', 'REJECTED'] },
				reviewedById: { not: null },
			},
			orderBy: { reviewedAt: 'desc' },
			take: 10,
			select,
		}),
	])

	return { pending, recentlyReviewed }
}

const ReviewArticleSchema = z.object({
	articleId: z.string(),
	intent: z.enum(['approve-article', 'reject-article']),
})

export async function action({ request }: Route.ActionArgs) {
	const reviewerId = await requireUserWithPermission(
		request,
		'update:article:any',
	)

	const formData = await request.formData()
	await validateCSRF(formData, request.headers)
	const submission = ReviewArticleSchema.safeParse({
		articleId: formData.get('articleId'),
		intent: formData.get('intent'),
	})
	if (!submission.success) {
		return data({ error: 'Invalid request' }, { status: 400 })
	}

	const { articleId, intent } = submission.data
	await prisma.article.update({
		where: { id: articleId },
		data: {
			status: intent === 'approve-article' ? 'APPROVED' : 'REJECTED',
			reviewedAt: new Date(),
			reviewedById: reviewerId,
		},
	})

	return { success: true }
}

export default function AdminArticlesRoute({
	loaderData,
}: Route.ComponentProps) {
	return (
		<main className="container py-12">
			<h1 className="text-h2 mb-2">Review articles</h1>
			<p className="text-muted-foreground mb-8">
				Articles written by editors wait here until an admin approves them. Only
				approved articles are visible to the public.
			</p>

			<h2 className="text-h5 mb-4">
				Awaiting approval ({loaderData.pending.length})
			</h2>
			{loaderData.pending.length === 0 ? (
				<p className="text-muted-foreground mb-10">
					Nothing waiting for review right now 🎉
				</p>
			) : (
				<ul className="mb-10 flex flex-col gap-4">
					{loaderData.pending.map((article) => (
						<li
							key={article.id}
							className="glass rounded-2xl p-4 backdrop-blur-xl"
						>
							<ArticleSummary article={article} />
							<p className="mb-4 line-clamp-3 text-sm whitespace-break-spaces">
								{article.content}
							</p>
							<div className="flex gap-2">
								<ReviewForm articleId={article.id} intent="approve-article" />
								<ReviewForm articleId={article.id} intent="reject-article" />
							</div>
						</li>
					))}
				</ul>
			)}

			<h2 className="text-h5 mb-4">Recently reviewed</h2>
			{loaderData.recentlyReviewed.length === 0 ? (
				<p className="text-muted-foreground">No reviews yet.</p>
			) : (
				<ul className="flex flex-col gap-3">
					{loaderData.recentlyReviewed.map((article) => (
						<li
							key={article.id}
							className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 backdrop-blur-xl"
						>
							<div className="min-w-0">
								<ArticleSummary article={article} />
								{article.reviewedBy && article.reviewedAt ? (
									<p className="text-body-2xs text-muted-foreground">
										Reviewed by{' '}
										{article.reviewedBy.name ?? article.reviewedBy.username}{' '}
										{formatDistanceToNow(new Date(article.reviewedAt))} ago
									</p>
								) : null}
							</div>
							<ReviewForm
								articleId={article.id}
								intent={
									article.status === 'APPROVED'
										? 'reject-article'
										: 'approve-article'
								}
								label={article.status === 'APPROVED' ? 'Unpublish' : 'Approve'}
							/>
						</li>
					))}
				</ul>
			)}
		</main>
	)
}

function ArticleSummary({
	article,
}: {
	article: Route.ComponentProps['loaderData']['pending'][number]
}) {
	return (
		<p className="text-body-xs text-muted-foreground mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
			<Link
				className="text-foreground text-body-sm font-bold underline"
				to={`/users/${article.owner.username}/articles/${article.id}`}
			>
				{article.title}
			</Link>
			<span
				className={cn(
					'text-body-2xs rounded-full px-2 py-0.5 font-semibold',
					articleStatusClasses[article.status],
				)}
			>
				{articleStatusLabels[article.status] ?? article.status}
			</span>
			<span>
				by <strong>{article.owner.name ?? article.owner.username}</strong> ·{' '}
				{article.category} · submitted{' '}
				{formatDistanceToNow(new Date(article.createdAt))} ago
			</span>
		</p>
	)
}

function ReviewForm({
	articleId,
	intent,
	label,
}: {
	articleId: string
	intent: 'approve-article' | 'reject-article'
	label?: string
}) {
	const isPending = useIsPending()
	return (
		<Form method="POST">
			<AuthenticityTokenInput />
			<input type="hidden" name="articleId" value={articleId} />
			<Button
				type="submit"
				name="intent"
				value={intent}
				disabled={isPending}
				variant={intent === 'approve-article' ? 'default' : 'destructive'}
				size="sm"
			>
				{label ?? (intent === 'approve-article' ? 'Approve' : 'Reject')}
			</Button>
		</Form>
	)
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>Only admins can review articles</p>,
			}}
		/>
	)
}
