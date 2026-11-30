import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMatches, Link } from 'react-router'
import transformersGamesLogo from '#app/assets/png/transformers-games-logo.png'
import { SearchBar } from '#app/components/search-bar.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { UserDropdown } from '#app/components/user-dropdown.tsx'
import { useOptionalUser } from '#app/utils/user.ts'

export default function HeaderWithSearch() {
	const matches = useMatches()
	const isOnSearchPage = matches.find((m) => m.id === 'routes/users+/index')
	const user = useOptionalUser()
	const showSearch = !isOnSearchPage
	const [isSearchOpen, setIsSearchOpen] = useState(false)
	const searchContainerRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (!isSearchOpen) return

		function handlePointerDown(event: MouseEvent) {
			if (
				searchContainerRef.current &&
				!searchContainerRef.current.contains(event.target as Node)
			) {
				setIsSearchOpen(false)
			}
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') setIsSearchOpen(false)
		}

		document.addEventListener('mousedown', handlePointerDown)
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('mousedown', handlePointerDown)
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [isSearchOpen])

	return (
		<header className="border-border bg-background/80 after:from-primary after:via-energon after:to-primary relative border-b backdrop-blur-md after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-gradient-to-r">
			<nav className="container grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-4">
				<div className="flex items-center justify-end">
					<Link
						to="/"
						className="text-body-sm text-muted-foreground hover:text-energon font-display font-semibold tracking-wide uppercase transition-colors"
					>
						Home
					</Link>
				</div>

				<Link
					to="/"
					className="chamfer bg-muted/30 hover:animate-pulse-glow justify-self-center px-3 py-1.5 backdrop-blur-sm motion-reduce:hover:animate-none"
					aria-label="Epic News home"
				>
					<img
						src={transformersGamesLogo}
						alt="Epic News"
						className="h-9 w-auto object-contain sm:h-11"
					/>
				</Link>

				<div className="flex items-center justify-between gap-6">
					<Link
						to="/about"
						className="text-body-sm text-muted-foreground hover:text-energon font-display hidden font-semibold tracking-wide uppercase transition-colors sm:inline"
					>
						About
					</Link>
					<div className="flex items-center gap-4">
						{showSearch ? (
							<button
								type="button"
								onClick={() => setIsSearchOpen((open) => !open)}
								aria-expanded={isSearchOpen}
								aria-controls="site-search-popout"
								aria-label={isSearchOpen ? 'Close search' : 'Open search'}
								className="text-muted-foreground hover:text-foreground hover:bg-muted/60 flex size-9 items-center justify-center rounded-full transition-colors"
							>
								<Icon name="magnifying-glass" size="md" />
							</button>
						) : null}
						{user ? (
							<UserDropdown />
						) : (
							<Button asChild variant="default" size="sm">
								<Link to="/login">Log In</Link>
							</Button>
						)}
					</div>
				</div>
			</nav>

			{showSearch && isSearchOpen && typeof document !== 'undefined'
				? createPortal(
						<div className="bg-background/70 fixed inset-0 z-40 flex justify-center px-4 backdrop-blur-md">
							<div
								ref={searchContainerRef}
								id="site-search-popout"
								className="mt-24 w-full max-w-md"
							>
								<SearchBar
									status="idle"
									action="/"
									autoFocus
									inputClassName="border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
								/>
							</div>
						</div>,
						document.body,
					)
				: null}
		</header>
	)
}
