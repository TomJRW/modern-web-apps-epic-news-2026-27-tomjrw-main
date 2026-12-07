import appleTouchIconAssetUrl from '#app/assets/favicons/apple-touch-icon.png'
import faviconAssetUrl from '#app/assets/favicons/favicon.svg'
import { href as iconsHref } from '#app/components/ui/icon.tsx'
import tailwindStyleSheetUrl from '#app/styles/tailwind.css?url'

export default [
	// Preload svg sprite as a resource to avoid render blocking
	{ rel: 'preload', href: iconsHref, as: 'image' },
	{
		rel: 'icon',
		href: '/favicon.ico',
		sizes: '48x48',
	},
	{ rel: 'icon', type: 'image/svg+xml', href: faviconAssetUrl },
	{ rel: 'apple-touch-icon', href: appleTouchIconAssetUrl },
	{
		rel: 'manifest',
		href: '/site.webmanifest',
		crossOrigin: 'use-credentials',
	} as const, // necessary to make typescript happy
	// Body font (Inter) and display font (Rajdhani). Loaded with <link> because an @import placed after
	// `@import 'tailwindcss'` is dropped from the built CSS, so the font never loaded.
	{ rel: 'preconnect', href: 'https://fonts.googleapis.com' },
	{
		rel: 'preconnect',
		href: 'https://fonts.gstatic.com',
		crossOrigin: 'anonymous',
	} as const,
	{
		rel: 'stylesheet',
		href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&family=Rajdhani:wght@500;600;700&display=swap',
	},
	{ rel: 'stylesheet', href: tailwindStyleSheetUrl },
].filter(Boolean)
