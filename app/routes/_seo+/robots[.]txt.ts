import { generateRobotsTxt } from '@nasa-gcn/remix-seo'
import { getDomainUrl } from '#app/utils/misc.tsx'
import { type Route } from './+types/robots[.]txt.ts'

export function loader({ request }: Route.LoaderArgs) {
	return generateRobotsTxt([
		{ type: 'sitemap', value: `${getDomainUrl(request)}/sitemap.xml` },
		{ type: 'disallow', value: '/settings' },
		{ type: 'disallow', value: '/admin' },
		{ type: 'disallow', value: '/resources' },
		{ type: 'disallow', value: '/login' },
		{ type: 'disallow', value: '/signup' },
		{ type: 'disallow', value: '/verify' },
		{ type: 'disallow', value: '/onboarding' },
		{ type: 'disallow', value: '/forgot-password' },
		{ type: 'disallow', value: '/reset-password' },
	])
}
