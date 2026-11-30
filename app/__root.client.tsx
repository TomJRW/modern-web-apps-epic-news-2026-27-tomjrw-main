import { type Route } from './+types/root.ts'
import transformersGamesLogo from './assets/png/transformers-games-logo.png'

export const meta: Route.MetaFunction = ({ data }) => {
	const origin = data?.requestInfo.origin
	return [
		{ title: data ? 'Transformers.Games' : 'Error | Transformers.Games' },
		{ name: 'description', content: `News that matters.` },
		{ property: 'og:site_name', content: 'Transformers.Games' },
		{ property: 'og:type', content: 'website' },
		...(origin
			? [{ property: 'og:image', content: `${origin}${transformersGamesLogo}` }]
			: []),
		{ name: 'twitter:card', content: 'summary_large_image' },
	]
}
