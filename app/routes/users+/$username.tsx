import { invariantResponse } from '@epic-web/invariant'
import { formatDistanceToNow } from 'date-fns'
import { Img } from 'openimg/react'
import {
	type LoaderFunctionArgs,
	Form,
	Link,
	useLoaderData,
} from 'react-router'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { getArticleImgSrc, getUserImgSrc } from '#app/utils/misc.tsx'
import { seoMeta } from '#app/utils/seo.ts'
import { useOptionalUser, userHasPermission } from '#app/utils/user.ts'
import { type Route } from './+types/$username.ts'

export async function loader({ params }: LoaderFunctionArgs) {
	const user = await prisma.user.findFirst({
		select: {
			id: true,
			name: true,
			username: true,
			createdAt: true,
			title: true,
			bio: true,
			twitterUrl: true,
			instagramUrl: true,
			websiteUrl: true,
			image: { select: { id: true, objectKey: true } },
			articles: {
				where: { status: 'APPROVED' },
				orderBy: { createdAt: 'desc' },
				select: {
					id: true,
					title: true,
					createdAt: true,
					images: { take: 1, select: { altText: true, objectKey: true } },
				},
			},
			// Only approved comments are public, so that is all a profile shows.
			comments: {
				where: { status: 'APPROVED', article: { status: 'APPROVED' } },
				orderBy: { createdAt: 'desc' },
				take: 6,
				select: {
					id: true,
					content: true,
					createdAt: true,
					parentId: true,
					article: {
						select: {
							id: true,
							title: true,
							owner: { select: { username: true } },
						},
					},
				},
			},
			_count: {
				select: {
					articles: { where: { status: 'APPROVED' } },
					comments: { where: { status: 'APPROVED' } },
				},
			},
		},
		where: {
			username: params.username,
		},
	})

	invariantResponse(user, 'User not found', { status: 404 })

	return { user, userJoinedDisplay: user.createdAt.toLocaleDateString() }
}

const sectionHeading =
	'font-display text-body-xs text-muted-foreground mb-4 font-bold tracking-wide uppercase'

export default function ProfileRoute() {
	const data = useLoaderData<typeof loader>()
	const user = data.user
	const userDisplayName = user.name ?? user.username
	const loggedInUser = useOptionalUser()
	const isLoggedInUser = user.id === loggedInUser?.id
	const canPublish = userHasPermission(loggedInUser, 'create:article:own,any')

	return (
		<main className="container py-10">
			<div className="grid gap-8 lg:grid-cols-[320px_1fr]">
				<div className="glass flex flex-col items-center rounded-3xl p-8 text-center backdrop-blur-xl lg:sticky lg:top-28 lg:self-start">
					<Img
						src={getUserImgSrc(data.user.image?.objectKey)}
						alt={userDisplayName}
						className="border-glass-border size-32 rounded-full border object-cover"
						width={256}
						height={256}
					/>

					<h1 className="text-h4 mt-4">{userDisplayName}</h1>
					{user.title ? (
						<p className="text-energon font-display text-body-xs mt-2 font-bold tracking-wide uppercase">
							{user.title}
						</p>
					) : null}
					<p className="text-muted-foreground text-body-xs mt-2">
						Joined {data.userJoinedDisplay}
					</p>
					{user.bio ? (
						<p className="text-muted-foreground mt-4">{user.bio}</p>
					) : null}
					<dl className="border-glass-border mt-5 grid w-full grid-cols-2 border-y py-3">
						<div>
							<dd className="font-display text-body-lg font-bold">
								{user._count.articles}
							</dd>
							<dt className="text-muted-foreground text-body-2xs tracking-wide uppercase">
								Articles
							</dt>
						</div>
						<div>
							<dd className="font-display text-body-lg font-bold">
								{user._count.comments}
							</dd>
							<dt className="text-muted-foreground text-body-2xs tracking-wide uppercase">
								Comments
							</dt>
						</div>
					</dl>
					{user.twitterUrl || user.instagramUrl || user.websiteUrl ? (
						<div className="mt-4 flex gap-2">
							{user.twitterUrl ? (
								<a
									href={user.twitterUrl}
									target="_blank"
									rel="noreferrer noopener"
									aria-label={`${userDisplayName} on X`}
									className="glass hover:border-energon/50 hover:text-energon flex size-9 items-center justify-center rounded-full backdrop-blur-xl transition-colors"
								>
									<Icon name="brand-x" size="sm" />
								</a>
							) : null}
							{user.instagramUrl ? (
								<a
									href={user.instagramUrl}
									target="_blank"
									rel="noreferrer noopener"
									aria-label={`${userDisplayName} on Instagram`}
									className="glass hover:border-energon/50 hover:text-energon flex size-9 items-center justify-center rounded-full backdrop-blur-xl transition-colors"
								>
									<Icon name="brand-instagram" size="sm" />
								</a>
							) : null}
							{user.websiteUrl ? (
								<a
									href={user.websiteUrl}
									target="_blank"
									rel="noreferrer noopener"
									aria-label={`${userDisplayName}'s website`}
									className="glass hover:border-energon/50 hover:text-energon flex size-9 items-center justify-center rounded-full backdrop-blur-xl transition-colors"
								>
									<Icon name="link-2" size="sm" />
								</a>
							) : null}
						</div>
					) : null}

					<div className="mt-6 flex w-full flex-col gap-2">
						{isLoggedInUser ? (
							<>
								{/* Only accounts that can write (editors, admins) have
								    articles to manage. */}
								{canPublish ? (
									<Button asChild size="sm">
										<Link to="articles" prefetch="intent">
											Manage my articles
										</Link>
									</Button>
								) : null}
								<Button asChild variant="secondary" size="sm">
									<Link to="/settings/profile" prefetch="intent">
										Edit profile
									</Link>
								</Button>
							</>
						) : null}
					</div>
					{isLoggedInUser ? (
						<Form action="/logout" method="POST" className="mt-3">
							<Button type="submit" variant="link" size="pill">
								<Icon name="exit" className="scale-125 max-md:scale-150">
									Logout
								</Icon>
							</Button>
						</Form>
					) : null}
				</div>

				<div className="flex flex-col gap-10">
					{user.articles.length === 0 && user.comments.length === 0 ? (
						<p className="text-muted-foreground">
							Nothing published yet - no articles or comments.
						</p>
					) : null}
					{user.articles.length > 0 ? (
						<section>
							<h2 className={sectionHeading}>Articles</h2>
							<ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
								{user.articles.map((article) => (
									<li key={article.id}>
										<Link
											to={`articles/${article.id}`}
											prefetch="intent"
											className="group glass hover:border-energon/50 flex h-full flex-col overflow-hidden rounded-2xl backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
										>
											{article.images[0] ? (
												<Img
													src={getArticleImgSrc(article.images[0].objectKey)}
													alt={article.images[0].altText ?? ''}
													className="aspect-video w-full object-cover"
													width={640}
													height={360}
												/>
											) : (
												<div className="bg-glass-strong aspect-video w-full" />
											)}
											<div className="flex flex-1 flex-col gap-2 p-4">
												<h3 className="text-body-lg line-clamp-2 min-h-[3.5rem] font-bold group-hover:underline">
													{article.title}
												</h3>
												<p className="text-body-xs text-muted-foreground mt-auto">
													{formatDistanceToNow(new Date(article.createdAt))} ago
												</p>
											</div>
										</Link>
									</li>
								))}
							</ul>
						</section>
					) : null}
					{user.comments.length > 0 ? (
						<section>
							<h2 className={sectionHeading}>Recent comments</h2>
							<ul className="flex flex-col gap-3">
								{user.comments.map((comment) => (
									<li key={comment.id}>
										<Link
											to={`/users/${comment.article.owner.username}/articles/${comment.article.id}#comments`}
											className="group glass hover:border-energon/50 block rounded-2xl px-4 py-3 backdrop-blur-xl transition-colors"
										>
											<p className="text-muted-foreground text-body-2xs">
												{comment.parentId ? 'Replied on' : 'Commented on'}{' '}
												<span className="text-foreground font-bold group-hover:underline">
													{comment.article.title}
												</span>{' '}
												· {formatDistanceToNow(new Date(comment.createdAt))} ago
											</p>
											<p className="mt-1.5 line-clamp-3 text-sm whitespace-break-spaces">
												{comment.content}
											</p>
										</Link>
									</li>
								))}
							</ul>
						</section>
					) : null}
				</div>
			</div>
		</main>
	)
}

export const meta: Route.MetaFunction = ({ data, params, matches }) => {
	if (!data) return [{ title: 'User not found | Transformers.Games' }]
	const { user } = data
	const displayName = user.name ?? user.username
	const role = user.title ? `${displayName}, ${user.title}` : displayName
	return seoMeta({
		title: displayName,
		description: user.bio
			? `${role} at Transformers.Games. ${user.bio}`
			: `${role} on Transformers.Games - articles and comments.`,
		matches,
		path: `/users/${params.username}`,
		image: user.image ? getUserImgSrc(user.image.objectKey) : undefined,
		type: 'profile',
		// Profiles with nothing published add no value to a search engine.
		noIndex: user.articles.length === 0,
	})
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				404: ({ params }) => (
					<p>No user with the username "{params.username}" exists</p>
				),
			}}
		/>
	)
}
