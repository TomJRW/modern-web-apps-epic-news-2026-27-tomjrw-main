import { Img } from 'openimg/react'
import { useEffect, useState } from 'react'
import { Parallax } from 'react-scroll-parallax'
import { cn } from '#app/utils/misc.tsx'

interface ParallaxBackgroundProps {
	/** Image URL (served through the openimg image route). */
	image: string
	/** Alt text; use an empty string when the image is purely decorative. */
	altText?: string
	/** Size the image is requested at - the browser scales it down. */
	width?: number
	height?: number
	/** Load the image first instead of lazily (for the main image on a page). */
	isAboveFold?: boolean
	/** How far the image drifts as the page scrolls (percent, negative = slower than the page). */
	speed?: number
	className?: string
	/** Content drawn on top of the image (a gradient, a glass panel, text...). */
	children?: React.ReactNode
}

/**
 * Parallax only runs on large screens with no "reduce motion" preference.
 * It starts off, so the server render and the first client render match, and
 * switches on after hydration.
 */
function useParallaxEnabled() {
	const [enabled, setEnabled] = useState(false)
	useEffect(() => {
		const query = window.matchMedia(
			'(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
		)
		const update = () => setEnabled(query.matches)
		update()
		query.addEventListener('change', update)
		return () => query.removeEventListener('change', update)
	}, [])
	return enabled
}

/**
 * A hero background whose image moves slower than the page as you scroll.
 * The image layer is taller than the frame (10% extra top and bottom) so there
 * is room to move without showing gaps. The parent must be `relative` with a
 * fixed height; the frame clips the overflow.
 */
export default function ParallaxBackground({
	image,
	altText = '',
	width = 1600,
	height = 900,
	isAboveFold = false,
	speed = -12,
	className,
	children,
}: ParallaxBackgroundProps) {
	const enabled = useParallaxEnabled()
	return (
		<div className={cn('absolute inset-0 overflow-hidden', className)}>
			<Parallax
				speed={speed}
				disabled={!enabled}
				className="absolute inset-x-0 -inset-y-[10%]"
			>
				<Img
					src={image}
					alt={altText}
					className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
					width={width}
					height={height}
					isAboveFold={isAboveFold}
				/>
			</Parallax>
			{children}
		</div>
	)
}
