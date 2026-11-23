import { GeneralErrorBoundary } from '#app/components/error-boundary.tsx'
import { requireUserWithPermission } from '#app/utils/permissions.server.ts'
import { type Route } from './+types/articles.new.ts'
import { ArticleEditor } from './__article-editor.tsx'

export { action } from './__article-editor.server.tsx'

export async function loader({ request }: Route.LoaderArgs) {
	// Only admins are allowed to publish news articles.
	await requireUserWithPermission(request, 'create:article:any')
	return {}
}

export default ArticleEditor

export function ErrorBoundary() {
	return (
		<GeneralErrorBoundary
			statusHandlers={{
				403: () => <p>Only admins can publish news articles</p>,
			}}
		/>
	)
}
