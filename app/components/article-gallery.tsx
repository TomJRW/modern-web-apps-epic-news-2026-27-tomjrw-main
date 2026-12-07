import { Img } from 'openimg/react'
import { useEffect, useState } from 'react'
import { Icon } from '#app/components/ui/icon.tsx'
import { cn, getArticleImgSrc } from '#app/utils/misc.tsx'

export interface GalleryImage {
	objectKey: string
	altText: string | null
}

// Click the hero or any thumbnail to open a full-screen lightbox with
// arrow-key/click navigation; click the open image again to zoom in.
export function ArticleGallery({ images }: { images: GalleryImage[] }) {
	const [openIndex, setOpenIndex] = useState<number | null>(null)
	const [zoomed, setZoomed] = useState(false)
	const [hero, ...rest] = images

	useEffect(() => {
		if (openIndex === null) return
		function onKey(event: KeyboardEvent) {
			if (event.key === 'Escape') setOpenIndex(null)
			if (event.key === 'ArrowLeft') {
				setZoomed(false)
				setOpenIndex((i) =>
					i === null ? i : (i - 1 + images.length) % images.length,
				)
			}
			if (event.key === 'ArrowRight') {
				setZoomed(false)
				setOpenIndex((i) => (i === null ? i : (i + 1) % images.length))
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [openIndex, images.length])

	if (!hero) return null

	const go = (delta: number) => {
		setZoomed(false)
		setOpenIndex((i) =>
			i === null ? i : (i + delta + images.length) % images.length,
		)
	}

	return (
		<div id="gallery" className="flex scroll-mt-28 flex-col gap-3">
			<button
				type="button"
				onClick={() => setOpenIndex(0)}
				className="bg-muted block w-full overflow-hidden rounded-2xl"
			>
				<Img
					src={getArticleImgSrc(hero.objectKey)}
					alt={hero.altText ?? ''}
					isAboveFold
					className="mx-auto max-h-[70vh] w-full object-contain"
					width={1280}
					height={720}
				/>
			</button>

			{rest.length > 0 ? (
				<ul className="flex flex-wrap gap-3">
					{rest.map((image, i) => (
						<li key={image.objectKey}>
							<button type="button" onClick={() => setOpenIndex(i + 1)}>
								<Img
									src={getArticleImgSrc(image.objectKey)}
									alt={image.altText ?? ''}
									className="size-24 rounded-lg object-cover transition-opacity hover:opacity-80"
									width={256}
									height={256}
								/>
							</button>
						</li>
					))}
				</ul>
			) : null}

			{openIndex !== null ? (
				<div
					role="dialog"
					aria-modal="true"
					aria-label="Image gallery"
					className="fixed inset-0 z-100 flex flex-col bg-black/90 backdrop-blur-sm"
					onClick={() => setOpenIndex(null)}
				>
					<div className="flex items-center justify-between p-4 text-white">
						<span className="text-body-xs tabular-nums">
							{openIndex + 1} / {images.length}
						</span>
						<button
							type="button"
							onClick={(e) => {
								e.stopPropagation()
								setOpenIndex(null)
							}}
							className="hover:text-primary"
							aria-label="Close gallery"
						>
							<Icon name="cross-1" size="lg" />
						</button>
					</div>

					<div className="relative flex flex-1 items-center justify-center overflow-auto p-4">
						{images.length > 1 ? (
							<button
								type="button"
								onClick={(e) => {
									e.stopPropagation()
									go(-1)
								}}
								className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
								aria-label="Previous image"
							>
								<Icon name="arrow-left" size="lg" />
							</button>
						) : null}

						<Img
							key={openIndex}
							src={getArticleImgSrc(images[openIndex]!.objectKey)}
							alt={images[openIndex]!.altText ?? ''}
							onClick={(e) => {
								e.stopPropagation()
								setZoomed((z) => !z)
							}}
							className={cn(
								'rounded-lg transition-transform duration-200',
								zoomed
									? 'max-w-none scale-150 cursor-zoom-out'
									: 'max-h-[85vh] max-w-full cursor-zoom-in object-contain',
							)}
							width={1600}
							height={900}
						/>

						{images.length > 1 ? (
							<button
								type="button"
								onClick={(e) => {
									e.stopPropagation()
									go(1)
								}}
								className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
								aria-label="Next image"
							>
								<Icon name="arrow-right" size="lg" />
							</button>
						) : null}
					</div>

					<p className="text-body-2xs pb-4 text-center text-white/70">
						Click the image to zoom
					</p>
				</div>
			) : null}
		</div>
	)
}
