export const CATEGORIES = [
	{
		slug: 'toys',
		label: 'Toys',
		description:
			'Figures, Blokees builds, and everything else you can hold in your hands.',
	},
	{
		slug: 'media',
		label: 'Media',
		description:
			'Movies, comics, and trading cards - the Transformers universe outside the toy aisle.',
	},
	{
		slug: 'games',
		label: 'Games',
		description: 'Mobile, console, and tabletop Transformers games.',
	},
] as const

export type CategorySlug = (typeof CATEGORIES)[number]['slug']

export function getCategory(slug: string) {
	return CATEGORIES.find((category) => category.slug === slug)
}

export function isCategorySlug(slug: string): slug is CategorySlug {
	return CATEGORIES.some((category) => category.slug === slug)
}
