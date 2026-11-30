import { cn } from '#app/utils/misc.tsx'

// Stands in for a missing article image: the site background, a faint grid,
// and a sonar-style wave pulse radiating from the center.
export function ArticleImageFallback({
	className,
	pulse = true,
}: {
	className?: string
	pulse?: boolean
}) {
	return (
		<div
			className={cn(
				'bg-background relative isolate overflow-hidden',
				className,
			)}
		>
			<div
				aria-hidden
				className="absolute inset-0 opacity-60"
				style={{
					backgroundImage:
						'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
					backgroundSize: '32px 32px',
				}}
			/>
			{pulse ? (
				<div
					aria-hidden
					className="absolute inset-0 flex items-center justify-center"
				>
					<span className="border-energon/60 animate-wave-pulse absolute size-16 rounded-full border-2 motion-reduce:hidden" />
					<span className="border-energon/60 animate-wave-pulse absolute size-16 rounded-full border-2 [animation-delay:1.5s] motion-reduce:hidden" />
					<span className="bg-energon relative size-2.5 rounded-full shadow-[0_0_12px_var(--energon)]" />
				</div>
			) : null}
		</div>
	)
}
