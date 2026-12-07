import { getFormProps, getTextareaProps, useForm } from '@conform-to/react'
import { parseWithZod } from '@conform-to/zod'
import { invariantResponse } from '@epic-web/invariant'
import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import { data, Form, Link, useMatches } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { z } from 'zod'
import { ArticleGallery } from '#app/components/article-gallery.tsx'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { ErrorList } from '#app/components/forms.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { StatusButton } from '#app/components/ui/status-button.tsx'
import { Textarea } from '#app/components/ui/textarea.tsx'
import {
	articleStatusClasses,
	articleStatusLabels,
} from '#app/utils/article-status.ts'
import { getUserId, requireUserId } from '#app/utils/auth.server.ts'
import { getCategory } from '#app/utils/categories.ts'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import {
	cn,
	getArticleImgSrc,
	getDomainUrl,
	getUserImgSrc,
	useIsPending,
} from '#app/utils/misc.tsx'
import {
	requireUserWithPermission,
	userIdHasPermission,
} from '#app/utils/permissions.server.ts'
import { seoMeta, SITE_NAME } from '#app/utils/seo.ts'
import { redirectWithToast } from '#app/utils/toast.server.ts'
import { userHasPermission, useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/articles.$articleId.ts'
import { type Route as ArticlesRoute } from './+types/articles.ts'

// The full article always renders as one continuous scroll; long articles
// just get a paragraph-level anchor per section so the Contents nav can
// jump straight to that point instead of paging the content apart.
function splitIntoSections(content: string) {
	return content.split(/\n{2,}/)
}

export async function loader({ params, request }: Route.LoaderArgs) {
	const article = await prisma.article.findUnique({
		where: { id: params.articleId },
		select: {
			id: true,
			title: true,
			content: true,
			ownerId: true,
			status: true,
			category: true,
			createdAt: true,
			updatedAt: true,
			owner: {
				select: {
					username: true,
					name: true,
					image: { select: { objectKey: true } },
				},
			},
			images: {
				select: {
					altText: true,
					objectKey: true,
				},
			},
		},
	})

	invariantResponse(article, 'Not found', { status: 404 })

	// Until an admin approves it, an article is only visible to its author
	// and to admins - for everyone else it doesn't exist yet.
	if (article.status !== 'APPROVED') {
		const reviewerId = await getUserId(request)
		const canSee =
			reviewerId === article.ownerId ||
			(await userIdHasPermission(reviewerId, 'update:article:any'))
		invariantResponse(canSee, 'Not found', { status: 404 })
	}

	const date = new Date(article.createdAt)
	const timeAgo = formatDistanceToNow(date)

	// Anyone can see approved comments. If you're logged in, you can also
	// see your own comments while they're still pending or if they were
	// rejected, so you know where you stand.
	const viewerId = await getUserId(request)
	const comments = await prisma.comment.findMany({
		where: {
			articleId: article.id,
			parentId: null,
			OR: [
				{ status: 'APPROVED' },
				...(viewerId ? [{ authorId: viewerId }] : []),
			],
		},
		orderBy: { createdAt: 'asc' },
		select: {
			id: true,
			content: true,
			status: true,
			createdAt: true,
			authorId: true,
			author: {
				select: {
					username: true,
					name: true,
					image: { select: { objectKey: true } },
				},
			},
			replies: {
				where: { status: 'APPROVED' },
				orderBy: { createdAt: 'asc' },
				select: {
					id: true,
					content: true,
					createdAt: true,
					author: {
						select: {
							username: true,
							name: true,
							image: { select: { objectKey: true } },
						},
					},
				},
			},
		},
	})

	return { article, timeAgo, comments, viewerId, origin: getDomainUrl(request) }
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
	await validateCSRF(formData, request.headers)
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
	const matches = useMatches()
	const isOwner = user?.id === loaderData.article.ownerId
	const canDelete = userHasPermission(
		user,
		isOwner ? `delete:article:own` : `delete:article:any`,
	)
	const canEdit = canDelete || isOwner

	const sections = splitIntoSections(loaderData.article.content)
	const category = getCategory(loaderData.article.category)
	const owner = loaderData.article.owner
	const ownerName = owner.name ?? owner.username

	const articlesMatch = matches.find(
		(m) => m.id === 'routes/users+/$username_+/articles',
	) as { data: ArticlesRoute.ComponentProps['loaderData'] } | undefined
	const relatedArticles = (articlesMatch?.data?.owner.articles ?? []).filter(
		(a) => a.id !== loaderData.article.id,
	)

	return (
		<div className="grid gap-8 lg:grid-cols-[1fr_280px]">
			<article
				aria-labelledby="article-title"
				className="flex min-w-0 flex-col gap-6"
			>
				{loaderData.article.status !== 'APPROVED' ? (
					<p
						role="status"
						className={cn(
							'text-body-xs rounded-2xl px-4 py-3 font-semibold',
							articleStatusClasses[loaderData.article.status],
						)}
					>
						{articleStatusLabels[loaderData.article.status]} - this article is
						only visible to its author and to admins until an admin approves it.
					</p>
				) : null}

				<header className="flex flex-col gap-4">
					<nav
						aria-label="Breadcrumb"
						className="text-muted-foreground text-body-2xs flex items-center gap-2"
					>
						<Link to="/" className="hover:text-foreground">
							Home
						</Link>
						{category ? (
							<>
								<span aria-hidden>/</span>
								<Link
									to={`/${category.slug}`}
									className="glass text-energon hover:border-energon/50 font-display rounded-full px-3 py-1 font-bold tracking-wide uppercase backdrop-blur-xl transition-colors"
								>
									{category.label}
								</Link>
							</>
						) : null}
					</nav>
					<h1
						id="article-title"
						className="font-display text-h3 md:text-h2 scroll-mt-28"
					>
						{loaderData.article.title}
					</h1>
					<div className="text-body-xs flex flex-wrap items-center gap-2">
						<Link
							to={`/users/${owner.username}`}
							className="flex items-center gap-2 font-bold hover:underline"
						>
							{owner.image ? (
								<Img
									src={getUserImgSrc(owner.image.objectKey)}
									alt=""
									className="bg-muted size-7 rounded-full object-cover"
									width={64}
									height={64}
								/>
							) : (
								<span className="bg-primary/25 text-primary font-display flex size-7 items-center justify-center rounded-full font-bold uppercase">
									{ownerName.charAt(0)}
								</span>
							)}
							{ownerName}
						</Link>
						<span className="text-muted-foreground">
							· Published {loaderData.timeAgo} ago
						</span>
					</div>
				</header>

				<ArticleGallery images={loaderData.article.images} />

				<div className="text-body-sm md:text-body-md flex flex-col gap-6 leading-relaxed">
					{sections.map((section, i) => (
						<p
							key={i}
							id={sections.length > 1 ? `section-${i}` : undefined}
							className="scroll-mt-28 whitespace-break-spaces"
						>
							{section}
						</p>
					))}
				</div>

				{canEdit ? (
					<div className="flex gap-2">
						<Button asChild variant="secondary" size="sm">
							<Link to="edit">
								<Icon name="pencil-1">Edit</Icon>
							</Link>
						</Button>
						{canDelete ? (
							<DeleteArticle
								id={loaderData.article.id}
								actionData={actionData}
							/>
						) : null}
					</div>
				) : null}

				<CommentsSection
					articleId={loaderData.article.id}
					comments={loaderData.comments}
					canComment={userHasPermission(user, 'create:comment:own')}
					actionData={actionData}
				/>
			</article>

			{/* The sidebar is as tall as the article column (comments included)
			    and shows as many of the author's other articles as fit. The list
			    is a wrapping column: cards that don't fit wrap into a second
			    column, which is clipped, so no card is ever cut in half. */}
			<aside className="relative hidden lg:block">
				<div className="absolute inset-0 flex flex-col gap-4 overflow-hidden">
					<p className="text-body-xs text-muted-foreground font-bold tracking-wide uppercase">
						More from {articlesMatch?.data?.owner.name ?? 'this author'}
					</p>
					{relatedArticles.length === 0 ? (
						<p className="text-muted-foreground text-body-xs">
							No other articles yet.
						</p>
					) : (
						<ul className="flex min-h-0 flex-1 flex-col flex-wrap content-start gap-x-8 gap-y-4">
							{relatedArticles.map((article) => (
								<li key={article.id} className="w-full">
									<Link
										to={`/users/${articlesMatch?.data?.owner.username}/articles/${article.id}`}
										className="group flex flex-col gap-2"
									>
										{article.images[0] ? (
											<Img
												src={getArticleImgSrc(article.images[0].objectKey)}
												alt=""
												className="aspect-video w-full rounded-lg object-cover"
												width={256}
												height={144}
											/>
										) : (
											<div className="bg-muted aspect-video w-full rounded-lg" />
										)}
										<p className="text-body-xs group-hover:text-primary line-clamp-2 font-semibold">
											{article.title}
										</p>
									</Link>
								</li>
							))}
						</ul>
					)}
				</div>
			</aside>
		</div>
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
			<AuthenticityTokenInput />
			<input type="hidden" name="articleId" value={id} />
			<StatusButton
				type="submit"
				name="intent"
				value="delete-article"
				variant="destructive"
				size="sm"
				status={isPending ? 'pending' : (form.status ?? 'idle')}
				disabled={isPending}
			>
				<Icon name="trash">Delete</Icon>
			</StatusButton>
			<ErrorList errors={form.errors} id={form.errorId} />
		</Form>
	)
}

type Comments = Route.ComponentProps['loaderData']['comments']

const commentStatusLabels: Record<string, string> = {
	PENDING: 'Awaiting approval',
	APPROVED: 'Live',
	REJECTED: 'Not approved',
}

function CommentsSection({
	articleId,
	comments,
	canComment,
	actionData,
}: {
	articleId: string
	comments: Comments
	canComment: boolean
	actionData: Route.ComponentProps['actionData'] | undefined
}) {
	const total = comments.reduce((sum, c) => sum + 1 + c.replies.length, 0)
	return (
		<div id="comments" className="border-border scroll-mt-28 border-t pt-8">
			<div className="mb-5 flex items-center gap-3">
				<h2 className="text-h5">Comments</h2>
				<span className="glass text-muted-foreground text-body-2xs rounded-full px-2.5 py-0.5 font-bold">
					{total}
				</span>
			</div>

			{canComment ? (
				<div className="glass mb-6 rounded-2xl p-4 backdrop-blur-xl">
					<p className="text-body-xs mb-2 font-bold">Add a comment</p>
					<CommentForm
						articleId={articleId}
						actionData={actionData}
						placeholder="Share your thoughts..."
						submitLabel="Post comment"
					/>
				</div>
			) : (
				<p className="glass text-muted-foreground mb-6 rounded-2xl p-4 text-sm backdrop-blur-xl">
					<Link className="text-foreground underline" to="/login">
						Log in
					</Link>{' '}
					to leave a comment.
				</p>
			)}

			<ul className="flex flex-col gap-4">
				{comments.map((comment) => (
					<li key={comment.id} className="flex flex-col gap-3">
						<Comment comment={comment} />
						{comment.replies.map((reply) => (
							<div key={reply.id} className="ml-11">
								<Comment comment={{ ...reply, status: 'APPROVED' }} />
							</div>
						))}
						{canComment && comment.status === 'APPROVED' ? (
							<details className="group ml-11">
								<summary className="text-muted-foreground hover:text-energon text-body-2xs flex w-fit cursor-pointer list-none items-center gap-1.5 font-bold [&::-webkit-details-marker]:hidden">
									<Icon name="pencil-2" />
									Reply
								</summary>
								<div className="glass mt-2 rounded-2xl p-3 backdrop-blur-xl">
									<CommentForm
										articleId={articleId}
										parentId={comment.id}
										actionData={actionData}
										placeholder={`Reply to ${comment.author.name ?? comment.author.username}...`}
										submitLabel="Post reply"
									/>
								</div>
							</details>
						) : null}
					</li>
				))}
				{comments.length === 0 ? (
					<li className="text-muted-foreground text-sm">
						No comments yet - be the first to say something!
					</li>
				) : null}
			</ul>
		</div>
	)
}

function Comment({
	comment,
}: {
	comment: {
		id: string
		content: string
		status: string
		createdAt: string | Date
		author: {
			username: string
			name: string | null
			image: { objectKey: string } | null
		}
	}
}) {
	const displayName = comment.author.name ?? comment.author.username
	return (
		<div className="flex items-start gap-3">
			<Link to={`/users/${comment.author.username}`} className="mt-1 flex-none">
				{comment.author.image ? (
					<Img
						src={getUserImgSrc(comment.author.image?.objectKey)}
						alt={displayName}
						className="bg-muted size-8 rounded-full object-cover"
						width={64}
						height={64}
					/>
				) : (
					<span className="bg-primary/25 text-primary font-display flex size-8 items-center justify-center rounded-full text-sm font-bold uppercase">
						{displayName.charAt(0)}
					</span>
				)}
			</Link>
			<div className="glass min-w-0 flex-1 rounded-2xl px-4 py-3 backdrop-blur-xl">
				<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
					<Link
						to={`/users/${comment.author.username}`}
						className="text-body-xs font-bold hover:underline"
					>
						{displayName}
					</Link>
					<span className="text-muted-foreground text-body-2xs">
						{formatDistanceToNow(new Date(comment.createdAt))} ago
					</span>
					<span
						className={cn(
							'rounded-full px-2 py-0.5 text-[12px] leading-4 font-semibold',
							articleStatusClasses[comment.status],
						)}
					>
						{commentStatusLabels[comment.status] ?? comment.status}
					</span>
				</div>
				<p className="mt-1.5 text-sm whitespace-break-spaces">
					{comment.content}
				</p>
			</div>
		</div>
	)
}

function CommentForm({
	articleId,
	parentId,
	actionData,
	placeholder,
	submitLabel,
}: {
	articleId: string
	parentId?: string
	actionData: Route.ComponentProps['actionData'] | undefined
	placeholder: string
	submitLabel: string
}) {
	const isPending = useIsPending()
	const [form, fields] = useForm<z.infer<typeof CommentFormSchema>>({
		id: parentId ? `comment-form-${parentId}` : 'comment-form',
		lastResult: actionData?.result,
	})

	return (
		<Form method="POST" {...getFormProps(form)} className="flex flex-col gap-3">
			<AuthenticityTokenInput />
			<input type="hidden" name="articleId" value={articleId} />
			{parentId ? (
				<input type="hidden" name="parentId" value={parentId} />
			) : null}
			<Textarea
				{...getTextareaProps(fields.content)}
				placeholder={placeholder}
				aria-label={submitLabel}
				rows={parentId ? 2 : 3}
			/>
			<ErrorList errors={fields.content?.errors} id={fields.content?.errorId} />
			<ErrorList errors={form.errors} id={form.errorId} />
			<div className="flex justify-end">
				<StatusButton
					type="submit"
					name="intent"
					value="create-comment"
					className="font-sans tracking-normal normal-case"
					status={isPending ? 'pending' : (form.status ?? 'idle')}
					disabled={isPending}
				>
					{submitLabel}
				</StatusButton>
			</div>
		</Form>
	)
}

export const meta: Route.MetaFunction = ({ data, params, matches }) => {
	if (!data) return [{ title: 'Article not found | Transformers.Games' }]
	const { article, origin } = data
	const authorName = article.owner.name ?? article.owner.username
	const summary = article.content.replace(/\s+/g, ' ').trim()
	const image = article.images[0]
	const imageUrl = image
		? `${origin}${getArticleImgSrc(image.objectKey)}`
		: undefined
	const path = `/users/${params.username}/articles/${article.id}`
	return seoMeta({
		title: article.title,
		description: summary || article.title,
		matches,
		path,
		image: imageUrl,
		type: 'article',
		// Unpublished articles are only visible to their author and admins.
		noIndex: article.status !== 'APPROVED',
		jsonLd: {
			'@context': 'https://schema.org',
			'@type': 'NewsArticle',
			headline: article.title,
			description: summary.slice(0, 160),
			datePublished: new Date(article.createdAt).toISOString(),
			dateModified: new Date(article.updatedAt).toISOString(),
			mainEntityOfPage: `${origin}${path}`,
			...(imageUrl ? { image: [imageUrl] } : {}),
			author: {
				'@type': 'Person',
				name: authorName,
				url: `${origin}/users/${article.owner.username}`,
			},
			publisher: { '@type': 'Organization', name: SITE_NAME },
		},
	})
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
