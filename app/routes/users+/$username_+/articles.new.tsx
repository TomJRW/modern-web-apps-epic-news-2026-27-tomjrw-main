import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/articles.new.ts'
import { ArticleEditor } from './__article-editor.tsx'

export { action } from './__article-editor.server.tsx'

export async function loader({ request }: Route.LoaderArgs) {
	// Admins and editors can write articles. An editor's article is saved as
	// PENDING and only goes public once an admin approves it.
	await requireUserWithPermission(request, 'create:article:own,any')
	return {}
}

export default ArticleEditor

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>Only editors and admins can write news articles</p>,
			}}
		/>
	)
}
