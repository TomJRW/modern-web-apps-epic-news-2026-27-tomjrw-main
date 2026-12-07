import { useForm, getFormProps } from '@conform-to/react'
import { parseWithZod } from '@conform-to/zod'
import { invariantResponse } from '@epic-web/invariant'
import { data, redirect, useFetcher, useFetchers } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { ServerOnly } from 'remix-utils/server-only'
import { z } from 'zod'
import { Icon, type IconName } from '#app/components/ui/icon.tsx'
import { useHints, useOptionalHints } from '#app/utils/client-hints.tsx'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { cn } from '#app/utils/misc.tsx'
import {
	useOptionalRequestInfo,
	useRequestInfo,
} from '#app/utils/request-info.ts'
import { type Theme, setTheme } from '#app/utils/theme.server.ts'
import { type Route } from './+types/theme-switch.ts'
const ThemeFormSchema = z.object({
	theme: z.enum(['system', 'light', 'dark']),
	// this is useful for progressive enhancement
	redirectTo: z.string().optional(),
})

export async function action({ request }: Route.ActionArgs) {
	const formData = await request.formData()
	await validateCSRF(formData, request.headers)
	const submission = parseWithZod(formData, {
		schema: ThemeFormSchema,
	})

	invariantResponse(submission.status === 'success', 'Invalid theme received')

	const { theme, redirectTo } = submission.value

	const responseInit = {
		headers: { 'set-cookie': setTheme(theme) },
	}
	if (redirectTo) {
		return redirect(redirectTo, responseInit)
	} else {
		return data({ result: submission.reply() }, responseInit)
	}
}

export function ThemeSwitch({
	userPreference,
	id = 'theme-switch',
	compact = false,
	inline = false,
}: {
	userPreference?: Theme | null
	/** Unique when more than one ThemeSwitch renders on the same page (e.g. footer + settings). */
	id?: string
	/** Icon-only, no text labels - for tight spaces like the footer. */
	compact?: boolean
	/** Plain-text "Theme: Light / Dark / System" pill - used by the site footer. */
	inline?: boolean
}) {
	const fetcher = useFetcher<typeof action>()
	const requestInfo = useRequestInfo()

	const [form] = useForm({
		id,
		lastResult: fetcher.data?.result,
	})

	const optimisticMode = useOptimisticThemeMode()
	const mode = optimisticMode ?? userPreference ?? 'system'

	const options: { value: Theme | 'system'; icon: IconName; label: string }[] =
		[
			{ value: 'light', icon: 'sun', label: 'Light' },
			{ value: 'dark', icon: 'moon', label: 'Dark' },
			{ value: 'system', icon: 'laptop', label: 'System' },
		]

	return (
		<fetcher.Form
			method="POST"
			{...getFormProps(form)}
			action="/resources/theme-switch"
		>
			<AuthenticityTokenInput />
			<ServerOnly>
				{() => (
					<input type="hidden" name="redirectTo" value={requestInfo.path} />
				)}
			</ServerOnly>
			{inline ? (
				<div className="border-border bg-muted/40 text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.8125rem] whitespace-nowrap">
					<span>Theme:</span>
					{options.map((option, index) => (
						<span
							key={option.value}
							className="inline-flex items-center gap-1.5"
						>
							{index > 0 ? <span aria-hidden="true">/</span> : null}
							<button
								type="submit"
								name="theme"
								value={option.value}
								aria-pressed={mode === option.value}
								className={cn(
									'hover:text-foreground cursor-pointer transition-colors',
									mode === option.value && 'text-foreground font-semibold',
								)}
							>
								{option.label}
							</button>
						</span>
					))}
				</div>
			) : (
				<div className="glass inline-flex gap-1 rounded-full p-1 backdrop-blur-xl">
					{options.map((option) => (
						<button
							key={option.value}
							type="submit"
							name="theme"
							value={option.value}
							aria-pressed={mode === option.value}
							aria-label={option.label}
							title={option.label}
							className={cn(
								'font-display text-body-2xs flex items-center gap-1.5 rounded-full font-bold tracking-wide uppercase transition-colors',
								compact ? 'size-7 justify-center' : 'px-3 py-1.5',
								mode === option.value
									? 'bg-glass-strong text-energon'
									: 'text-muted-foreground hover:text-foreground',
							)}
						>
							<Icon name={option.icon} size="sm" />
							{compact ? null : option.label}
						</button>
					))}
				</div>
			)}
		</fetcher.Form>
	)
}

/**
 * If the user's changing their theme mode preference, this will return the
 * value it's being changed to.
 */
export function useOptimisticThemeMode() {
	const fetchers = useFetchers()
	const themeFetcher = fetchers.find(
		(f) => f.formAction === '/resources/theme-switch',
	)

	if (themeFetcher && themeFetcher.formData) {
		const submission = parseWithZod(themeFetcher.formData, {
			schema: ThemeFormSchema,
		})

		if (submission.status === 'success') {
			return submission.value.theme
		}
	}
}

/**
 * @returns the user's theme preference, or the client hint theme if the user
 * has not set a preference.
 */
export function useTheme() {
	const hints = useHints()
	const requestInfo = useRequestInfo()
	const optimisticMode = useOptimisticThemeMode()
	if (optimisticMode) {
		return optimisticMode === 'system' ? hints.theme : optimisticMode
	}
	return requestInfo.userPrefs.theme ?? hints.theme
}

export function useOptionalTheme() {
	const optionalHints = useOptionalHints()
	const optionalRequestInfo = useOptionalRequestInfo()
	const optimisticMode = useOptimisticThemeMode()
	if (optimisticMode) {
		return optimisticMode === 'system' ? optionalHints?.theme : optimisticMode
	}
	return optionalRequestInfo?.userPrefs.theme ?? optionalHints?.theme
}
