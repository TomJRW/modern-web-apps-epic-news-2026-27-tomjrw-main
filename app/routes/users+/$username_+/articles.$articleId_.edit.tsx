import { invariantResponse } from '@epic-web/invariant'
import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { prisma } from '#app/utils/db.server.ts'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/articles.$articleId_.edit.ts'
import { ArticleEditor } from './__article-editor.tsx'

export { action } from './__article-editor.server.tsx'

export async function loader({ params, request }: Route.LoaderArgs) {
	// Only admins are allowed to edit news articles.
	await requireUserWithPermission(request, 'update:article:any')
	const article = await prisma.article.findFirst({
		select: {
			id: true,
			title: true,
			content: true,
			category: true,
			images: {
				select: {
					id: true,
					altText: true,
					objectKey: true,
				},
			},
		},
		where: {
			id: params.articleId,
		},
	})
	invariantResponse(article, 'Not found', { status: 404 })
	return { article }
}

export default function ArticleEdit({
	loaderData,
	actionData,
}: Route.ComponentProps) {
	return <ArticleEditor article={loaderData.article} actionData={actionData} />
}

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>Only admins can edit news articles</p>,
				404: ({ params }) => (
					<p>No article with the id "{params.articleId}" exists</p>
				),
			}}
		/>
	)
}
