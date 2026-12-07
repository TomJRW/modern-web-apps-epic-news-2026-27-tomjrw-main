// Editorial workflow for articles. Editors submit, admins review.
export const ARTICLE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number]

export const articleStatusLabels: Record<string, string> = {
	PENDING: 'Awaiting approval',
	APPROVED: 'Published',
	REJECTED: 'Rejected',
}

export const articleStatusClasses: Record<string, string> = {
	PENDING: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
	APPROVED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
	REJECTED: 'bg-destructive/15 text-foreground-destructive',
}
