import { useId } from 'react'
import { Form, useSearchParams, useSubmit } from 'react-router'
import { cn, useDebounce, useIsPending } from '#app/utils/misc.tsx'
import { Icon } from './ui/icon.tsx'
import { Input } from './ui/input.tsx'
import { Label } from './ui/label.tsx'
import { StatusButton } from './ui/status-button.tsx'

export function SearchBar({
	status,
	autoFocus = false,
	autoSubmit = false,
	action = '/users',
	inputClassName,
	categories,
}: {
	status: 'idle' | 'pending' | 'success' | 'error'
	autoFocus?: boolean
	autoSubmit?: boolean
	action?: string
	inputClassName?: string
	/** When given, adds a category dropdown next to the search box. */
	categories?: ReadonlyArray<{ slug: string; label: string }>
}) {
	const id = useId()
	const [searchParams] = useSearchParams()
	const submit = useSubmit()
	const isSubmitting = useIsPending({
		formMethod: 'GET',
		formAction: action,
	})

	const handleFormChange = useDebounce(async (form: HTMLFormElement) => {
		await submit(form)
	}, 400)

	return (
		<Form
			method="GET"
			action={action}
			className="flex flex-wrap items-center justify-center gap-2"
			onChange={(e) => autoSubmit && handleFormChange(e.currentTarget)}
		>
			<div className="flex-1">
				<Label htmlFor={id} className="sr-only">
					Search
				</Label>
				<Input
					type="search"
					name="search"
					id={id}
					defaultValue={searchParams.get('search') ?? ''}
					placeholder="Search"
					className={cn('w-full', inputClassName)}
					autoFocus={autoFocus}
				/>
			</div>
			{categories ? (
				<div>
					<Label htmlFor={`${id}-category`} className="sr-only">
						Category
					</Label>
					<select
						id={`${id}-category`}
						name="category"
						defaultValue={searchParams.get('category') ?? ''}
						className="glass ring-offset-background focus-visible:ring-ring focus-visible:border-energon/50 h-11 rounded-2xl border px-4 text-base backdrop-blur-xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden md:text-sm"
					>
						<option value="">All categories</option>
						{categories.map((option) => (
							<option key={option.slug} value={option.slug}>
								{option.label}
							</option>
						))}
					</select>
				</div>
			) : null}
			<div>
				<StatusButton
					type="submit"
					status={isSubmitting ? 'pending' : status}
					className="flex w-full items-center justify-center"
				>
					<Icon name="magnifying-glass" size="md" />
					<span className="sr-only">Search</span>
				</StatusButton>
			</div>
		</Form>
	)
}
