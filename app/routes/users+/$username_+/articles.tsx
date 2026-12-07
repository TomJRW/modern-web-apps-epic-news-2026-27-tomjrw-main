import { invariantResponse } from '@epic-web/invariant'
import { Img } from 'openimg/react'
import { Link, NavLink, Outlet, useMatches } from 'react-router'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import {
	articleStatusClasses,
	articleStatusLabels,
} from '#app/utils/article-status.ts'
import { getUserId } from '#app/utils/auth.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { cn, getArticleImgSrc, getUserImgSrc } from '#app/utils/misc.tsx'
import { userIdHasPermission } from '#app/utils/permissions.server.ts'
import { useOptionalUser } from '#app/utils/user.ts'
import { type Route } from './+types/articles.ts'

export async function loader({ params, request }: Route.LoaderArgs) {
	// The author and admins see every article with its review status;
	// everyone else only sees what has been approved.
	const viewerId = await getUserId(request)
	const viewer = viewerId
		? await prisma.user.findUnique({
				select: { username: true },
				where: { id: viewerId },
			})
		: null
	const seesAll =
		viewer?.username === params.username ||
		(await userIdHasPermission(viewerId, 'update:article:any'))
	const owner = await prisma.user.findFirst({
		select: {
			id: true,
			name: true,
			username: true,
			image: { select: { objectKey: true } },
			articles: {
				where: seesAll ? undefined : { status: 'APPROVED' },
				orderBy: { createdAt: 'desc' },
				select: {
					id: true,
					title: true,
					status: true,
					images: { take: 1, select: { objectKey: true } },
				},
			},
		},
		where: { username: params.username },
	})

	invariantResponse(owner, 'Owner not found', { status: 404 })

	return { owner }
}

export default function ArticlesRoute({ loaderData }: Route.ComponentProps) {
	const user = useOptionalUser()
	const matches = useMatches()
	// The article-view route builds its own contents/related-articles layout,
	// so this shell drops its browsing sidebar there and just gives it the
	// full width.
	// The overview (index) page lays the articles out as a full-width grid, so
	// it does not need the sidebar list either - that is only for writing and
	// editing, where it lets you hop between drafts.
	const isViewingArticle = matches.some(
		(m) =>
			m.id === 'routes/users+/$username_+/articles.$articleId' ||
			m.id === 'routes/users+/$username_+/articles.index',
	)
	const isOwner = user?.id === loaderData.owner.id
	const ownerDisplayName = loaderData.owner.name ?? loaderData.owner.username

	if (isViewingArticle) {
		return (
			<main className="container py-10">
				<Outlet />
			</main>
		)
	}

	return (
		<main className="container grid gap-8 py-10 lg:grid-cols-[280px_1fr]">
			<aside>
				<Link
					to={`/users/${loaderData.owner.username}`}
					className="mb-6 flex items-center gap-3"
				>
					<Img
						src={getUserImgSrc(loaderData.owner.image?.objectKey)}
						alt={ownerDisplayName}
						className="size-12 rounded-full object-cover"
						width={128}
						height={128}
					/>
					<div>
						<p className="font-bold">{ownerDisplayName}</p>
						<p className="text-muted-foreground text-body-2xs">Articles</p>
					</div>
				</Link>

				<ul className="flex flex-col gap-2">
					{isOwner ? (
						<li>
							<NavLink
								to="new"
								className={({ isActive }) =>
									cn(
										'border-border text-body-xs flex items-center gap-2 rounded-lg border border-dashed p-3 font-bold',
										isActive && 'bg-accent',
									)
								}
							>
								<Icon name="plus">New Article</Icon>
							</NavLink>
						</li>
					) : null}
					{loaderData.owner.articles.map((article) => (
						<li key={article.id}>
							<NavLink
								to={article.id}
								preventScrollReset
								prefetch="intent"
								className={({ isActive }) =>
									cn(
										'hover:bg-muted flex items-center gap-3 rounded-lg p-2 transition-colors',
										isActive && 'bg-accent',
									)
								}
							>
								{article.images[0] ? (
									// Img renders a <picture>, so the sizing box has to be a wrapper:
									// classes on the <img> alone let the picture shrink in the flex row.
									<span className="size-12 flex-none overflow-hidden rounded-md">
										<Img
											src={getArticleImgSrc(article.images[0].objectKey)}
											alt=""
											className="size-full object-cover"
											width={96}
											height={96}
										/>
									</span>
								) : (
									<div className="bg-muted size-12 flex-none rounded-md" />
								)}
								<span className="flex min-w-0 flex-col gap-1">
									{/* line-clamp needs a non-flex parent to keep display:-webkit-box */}
									<span className="block">
										<span className="text-body-xs line-clamp-2 font-semibold">
											{article.title}
										</span>
									</span>
									{article.status !== 'APPROVED' ? (
										<span
											className={cn(
												'text-body-2xs w-fit rounded-full px-2 py-0.5 font-semibold',
												articleStatusClasses[article.status],
											)}
										>
											{articleStatusLabels[article.status] ?? article.status}
										</span>
									) : null}
								</span>
							</NavLink>
						</li>
					))}
				</ul>
			</aside>

			<div>
				<Outlet />
			</div>
		</main>
	)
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
