import transformersGamesLogo from '#app/assets/png/transformers-games-logo.png'

export const SITE_NAME = 'Transformers.Games'

type MetaMatch = { id: string; data?: unknown } | undefined

/** The site's public address, read from the root loader's data. */
export function getOrigin(matches: ReadonlyArray<MetaMatch>) {
	const root = matches.find((match) => match?.id === 'root')
	const data = root?.data as { requestInfo?: { origin?: string } } | undefined
	return data?.requestInfo?.origin ?? ''
}

/**
 * Everything a page needs for search engines and link previews, in one call:
 * title, description, canonical address, Open Graph / X card tags and
 * (optionally) structured data. A page's own meta replaces the root's, so
 * every public route should use this rather than listing tags by hand.
 */
export function seoMeta({
	title,
	description,
	matches,
	path,
	image,
	type = 'website',
	noIndex = false,
	jsonLd,
}: {
	/** Page title without the site name - it is appended here. */
	title: string
	description: string
	matches: ReadonlyArray<MetaMatch>
	/** Canonical path, e.g. "/toys". Leave query strings out. */
	path: string
	/** Absolute or site-relative image for link previews. */
	image?: string
	type?: 'website' | 'article' | 'profile'
	noIndex?: boolean
	jsonLd?: Record<string, unknown>
}) {
	const origin = getOrigin(matches)
	const url = `${origin}${path === '/' ? '' : path}` || '/'
	const fullTitle = title.includes(SITE_NAME)
		? title
		: `${title} | ${SITE_NAME}`
	const summary =
		description.length > 160
			? `${description.slice(0, 157).trimEnd()}...`
			: description
	const imageUrl = image
		? image.startsWith('http')
			? image
			: `${origin}${image}`
		: `${origin}${transformersGamesLogo}`

	return [
		{ title: fullTitle },
		{ name: 'description', content: summary },
		{ tagName: 'link', rel: 'canonical', href: url },
		...(noIndex ? [{ name: 'robots', content: 'noindex, follow' }] : []),
		{ property: 'og:site_name', content: SITE_NAME },
		{ property: 'og:type', content: type },
		{ property: 'og:title', content: title },
		{ property: 'og:description', content: summary },
		{ property: 'og:url', content: url },
		{ property: 'og:image', content: imageUrl },
		{ name: 'twitter:card', content: 'summary_large_image' },
		{ name: 'twitter:title', content: title },
		{ name: 'twitter:description', content: summary },
		{ name: 'twitter:image', content: imageUrl },
		...(jsonLd ? [{ 'script:ld+json': jsonLd }] : []),
	]
}
