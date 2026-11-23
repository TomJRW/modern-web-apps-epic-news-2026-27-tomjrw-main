import { getFormProps, getTextareaProps, useForm } from '@conform-to/react'
import { parseWithZod } from '@conform-to/zod'
import { invariantResponse } from '@epic-web/invariant'
import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { useRef, useEffect } from 'react'
import { data, Form, Link } from 'react-router'
import { z } from 'zod'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { floatingToolbarClassName } from '#app/components/floating-toolbar.tsx'
import { ErrorList } from '#app/components/forms.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { StatusButton } from '#app/components/ui/status-button.tsx'
import { Textarea } from '#app/components/ui/textarea.tsx'
import { getUserId, requireUserId } from '#app/utils/auth.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { getArticleImgSrc, useIsPending } from '#app/utils/misc.tsx'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { redirectWithToast } from '#app/utils/toast.server.ts'
import { userHasPermission, useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/articles.$articleId.ts'
import { type Route as ArticlesRoute } from './+types/articles.ts'

export async function loader({ params, request }: Route.LoaderArgs) {
	const article = await prisma.article.findUnique({
		where: { id: params.articleId },
		select: {
			id: true,
			title: true,
			content: true,
			ownerId: true,
			updatedAt: true,
			images: {
				select: {
					altText: true,
					objectKey: true,
				},
			},
		},
	})

	invariantResponse(article, 'Not found', { status: 404 })

	const date = new Date(article.updatedAt)
	const timeAgo = formatDistanceToNow(date)

	// Anyone can see approved comments. If you're logged in, you can also
	// see your own comments while they're still pending or if they were
	// rejected, so you know where you stand.
	const viewerId = await getUserId(request)
	const comments = await prisma.comment.findMany({
		where: {
			articleId: article.id,
			parentId: null,
			OR: [{ status: 'APPROVED' }, ...(viewerId ? [{ authorId: viewerId }] : [])],
		},
		orderBy: { createdAt: 'asc' },
		select: {
			id: true,
			content: true,
			status: true,
			createdAt: true,
			authorId: true,
			author: { select: { username: true, name: true } },
			replies: {
				where: { status: 'APPROVED' },
				orderBy: { createdAt: 'asc' },
				select: {
					id: true,
					content: true,
					createdAt: true,
					author: { select: { username: true, name: true } },
				},
			},
		},
	})

	return { article, timeAgo, comments, viewerId }
}

const DeleteFormSchema = z.object({
	intent: z.literal('delete-article'),
	articleId: z.string(),
})

const CommentFormSchema = z.object({
	intent: z.literal('create-comment'),
	articleId: z.string(),
	content: z.string().min(1, 'Say something first!').max(2000),
	parentId: z.string().optional(),
})

export async function action({ request }: Route.ActionArgs) {
	const userId = await requireUserId(request)
	const formData = await request.formData()
	const intent = formData.get('intent')

	if (intent === 'create-comment') {
		const submission = parseWithZod(formData, { schema: CommentFormSchema })
		if (submission.status !== 'success') {
			return data(
				{ result: submission.reply() },
				{ status: submission.status === 'error' ? 400 : 200 },
			)
		}
		await requireUserWithPermission(request, 'create:comment:own')

		const { articleId, content, parentId } = submission.value
		await prisma.comment.create({
			data: { articleId, content, parentId, authorId: userId },
		})

		return redirectWithToast(new URL(request.url).pathname, {
			type: 'success',
			title: 'Comment submitted',
			description: "It'll show up once an admin has approved it.",
		})
	}

	const submission = parseWithZod(formData, {
		schema: DeleteFormSchema,
	})
	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 },
		)
	}

	const { articleId } = submission.value

	const article = await prisma.article.findFirst({
		select: { id: true, ownerId: true, owner: { select: { username: true } } },
		where: { id: articleId },
	})
	invariantResponse(article, 'Not found', { status: 404 })

	const isOwner = article.ownerId === userId
	await requireUserWithPermission(
		request,
		isOwner ? `delete:article:own` : `delete:article:any`,
	)

	await prisma.article.delete({ where: { id: article.id } })

	return redirectWithToast(`/users/${article.owner.username}/articles`, {
		type: 'success',
		title: 'Success',
		description: 'Your article has been deleted.',
	})
}

export default function ArticleRoute({
	loaderData,
	actionData,
}: Route.ComponentProps) {
	const user = useOptionalUser()
	const isOwner = user?.id === loaderData.article.ownerId
	const canDelete = userHasPermission(
		user,
		isOwner ? `delete:article:own` : `delete:article:any`,
	)
	const displayBar = canDelete || isOwner

	// Add ref for auto-focusing
	const sectionRef = useRef<HTMLElement>(null)

	// Focus the section when the article ID changes
	useEffect(() => {
		if (sectionRef.current) {
			sectionRef.current.focus()
		}
	}, [loaderData.article.id])

	return (
		<section
			ref={sectionRef}
			className="absolute inset-0 flex flex-col px-10"
			aria-labelledby="article-title"
			tabIndex={-1} // Make the section focusable without keyboard navigation
		>
			<h2 id="article-title" className="text-h2 mb-2 pt-12 lg:mb-6">
				{loaderData.article.title}
			</h2>
			<div className={`${displayBar ? 'pb-24' : 'pb-12'} overflow-y-auto`}>
				<ul className="flex flex-wrap gap-5 py-5">
					{loaderData.article.images.map((image) => (
						<li key={image.objectKey}>
							<a href={getArticleImgSrc(image.objectKey)}>
								<Img
									src={getArticleImgSrc(image.objectKey)}
									alt={image.altText ?? ''}
									className="size-32 rounded-lg object-cover"
									width={512}
									height={512}
								/>
							</a>
						</li>
					))}
				</ul>
				<p className="text-sm whitespace-break-spaces md:text-lg">
					{loaderData.article.content}
				</p>
				<CommentsSection
					articleId={loaderData.article.id}
					comments={loaderData.comments}
					viewerId={loaderData.viewerId}
					canComment={userHasPermission(user, 'create:comment:own')}
					actionData={actionData}
				/>
			</div>
			{displayBar ? (
				<div className={floatingToolbarClassName}>
					<span className="text-foreground/90 text-sm max-[524px]:hidden">
						<Icon name="clock" className="scale-125">
							{loaderData.timeAgo} ago
						</Icon>
					</span>
					<div className="grid flex-1 grid-cols-2 justify-end gap-2 min-[525px]:flex md:gap-4">
						{canDelete ? (
							<DeleteArticle
								id={loaderData.article.id}
								actionData={actionData}
							/>
						) : null}
						<Button
							asChild
							className="min-[525px]:max-md:aspect-square min-[525px]:max-md:px-0"
						>
							<Link to="edit">
								<Icon name="pencil-1" className="scale-125 max-md:scale-150">
									<span className="max-md:hidden">Edit</span>
								</Icon>
							</Link>
						</Button>
					</div>
				</div>
			) : null}
		</section>
	)
}

export function DeleteArticle({
	id,
	actionData,
}: {
	id: string
	actionData: Route.ComponentProps['actionData'] | undefined
}) {
	const isPending = useIsPending()
	const [form] = useForm({
		id: 'delete-article',
		lastResult: actionData?.result,
	})

	return (
		<Form method="POST" {...getFormProps(form)}>
			<input type="hidden" name="articleId" value={id} />
			<StatusButton
				type="submit"
				name="intent"
				value="delete-article"
				variant="destructive"
				status={isPending ? 'pending' : (form.status ?? 'idle')}
				disabled={isPending}
				className="w-full max-md:aspect-square max-md:px-0"
			>
				<Icon name="trash" className="scale-125 max-md:scale-150">
					<span className="max-md:hidden">Delete</span>
				</Icon>
			</StatusButton>
			<ErrorList errors={form.errors} id={form.errorId} />
		</Form>
	)
}

type Comments = Route.ComponentProps['loaderData']['comments']

function statusLabel(status: string) {
	if (status === 'PENDING') return 'Awaiting approval'
	if (status === 'REJECTED') return 'Not approved'
	return null
}

function CommentsSection({
	articleId,
	comments,
	viewerId,
	canComment,
	actionData,
}: {
	articleId: string
	comments: Comments
	viewerId: string | null
	canComment: boolean
	actionData: Route.ComponentProps['actionData'] | undefined
}) {
	return (
		<div className="border-border mt-10 border-t pt-8">
			<h3 className="text-h5 mb-4">Comments</h3>
			<ul className="flex flex-col gap-6">
				{comments.map((comment) => (
					<li key={comment.id}>
						<Comment comment={comment} viewerId={viewerId} />
						{comment.replies.map((reply) => (
							<div key={reply.id} className="mt-3 ml-8">
								<Comment comment={reply} viewerId={viewerId} />
							</div>
						))}
						{canComment && comment.status === 'APPROVED' ? (
							<div className="mt-3 ml-8">
								<CommentForm
									articleId={articleId}
									parentId={comment.id}
									actionData={actionData}
									label="Reply"
								/>
							</div>
						) : null}
					</li>
				))}
				{comments.length === 0 ? (
					<li className="text-muted-foreground text-sm">
						No comments yet - be the first to say something!
					</li>
				) : null}
			</ul>
			{canComment ? (
				<div className="mt-6">
					<CommentForm
						articleId={articleId}
						actionData={actionData}
						label="Add a comment"
					/>
				</div>
			) : (
				<p className="text-muted-foreground mt-6 text-sm">
					<Link className="underline" to="/login">
						Log in
					</Link>{' '}
					to leave a comment.
				</p>
			)}
		</div>
	)
}

function Comment({
	comment,
	viewerId,
}: {
	comment: {
		id: string
		content: string
		authorId?: string
		status?: string
		createdAt: string | Date
		author: { username: string; name: string | null }
	}
	viewerId: string | null
}) {
	const label = comment.status ? statusLabel(comment.status) : null
	const isMine = comment.authorId === viewerId
	return (
		<div className="bg-muted rounded-lg p-4">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={`/users/${comment.author.username}`}
					className="text-body-xs font-bold"
				>
					{comment.author.name ?? comment.author.username}
				</Link>
				<span className="text-muted-foreground text-body-2xs flex items-center gap-2">
					{formatDistanceToNow(new Date(comment.createdAt))} ago
					{label && isMine ? (
						<span className="text-foreground-destructive">{label}</span>
					) : null}
				</span>
			</div>
			<p className="text-sm whitespace-break-spaces">{comment.content}</p>
		</div>
	)
}

function CommentForm({
	articleId,
	parentId,
	actionData,
	label,
}: {
	articleId: string
	parentId?: string
	actionData: Route.ComponentProps['actionData'] | undefined
	label: string
}) {
	const isPending = useIsPending()
	const [form, fields] = useForm<z.infer<typeof CommentFormSchema>>({
		id: parentId ? `comment-form-${parentId}` : 'comment-form',
		lastResult: actionData?.result,
	})

	return (
		<Form method="POST" {...getFormProps(form)} className="flex flex-col gap-2">
			<input type="hidden" name="articleId" value={articleId} />
			{parentId ? (
				<input type="hidden" name="parentId" value={parentId} />
			) : null}
			<Textarea
				{...getTextareaProps(fields.content)}
				placeholder={label}
				aria-label={label}
				rows={parentId ? 2 : 3}
			/>
			<div>
				<StatusButton
					type="submit"
					name="intent"
					value="create-comment"
					status={isPending ? 'pending' : (form.status ?? 'idle')}
					disabled={isPending}
				>
					{label}
				</StatusButton>
			</div>
			<ErrorList errors={fields.content?.errors} id={fields.content?.errorId} />
			<ErrorList errors={form.errors} id={form.errorId} />
		</Form>
	)
}

export const meta: Route.MetaFunction = ({ data, params, matches }) => {
	const articlesMatch = matches.find(
		(m) => m?.id === 'routes/users+/$username_+/articles',
	) as { data: ArticlesRoute.ComponentProps['loaderData'] } | undefined

	const displayName = articlesMatch?.data?.owner.name ?? params.username
	const articleTitle = data?.article.title ?? 'Article'
	const articleContentsSummary =
		data && data.article.content.length > 100
			? data?.article.content.slice(0, 97) + '...'
			: 'No content'
	return [
		{ title: `${articleTitle} | ${displayName}'s Articles | Epic Articles` },
		{
			name: 'description',
			content: articleContentsSummary,
		},
	]
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>You are not allowed to do that</p>,
				404: ({ params }) => (
					<p>No article with the id "{params.articleId}" exists</p>
				),
			}}
		/>
	)
}
