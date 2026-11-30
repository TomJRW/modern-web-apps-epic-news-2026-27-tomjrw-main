import * as React from 'react'

import { cn } from '#app/utils/misc.tsx'

const Textarea = ({
	className,
	...props
}: React.ComponentProps<'textarea'>) => {
	return (
		<textarea
			className={cn(
				'glass ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring focus-visible:border-energon/50 aria-[invalid]:border-input-invalid flex min-h-[80px] w-full rounded-2xl border px-4 py-3 text-base backdrop-blur-xl transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
				className,
			)}
			{...props}
		/>
	)
}

export { Textarea }
