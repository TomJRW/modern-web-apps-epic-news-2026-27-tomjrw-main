import { useEffect, useRef, useState } from 'react'
import { useMatches, Link, NavLink } from 'react-router'
import tfEmblem from '#app/assets/png/tf-emblem.png'
import { SearchBar } from '#app/components/search-bar.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon } from '#app/components/ui/icon.tsx'
import { UserDropdown } from '#app/components/user-dropdown.tsx'
import { CATEGORIES } from '#app/utils/categories.ts'
import { useOptionalUser } from '#app/utils/user.ts'

const primaryNavLinks = [
	{ to: '/', label: 'Home', end: true },
	...CATEGORIES.map((c) => ({ to: `/${c.slug}`, label: c.label, end: true })),
	{ to: '/about', label: 'About', end: true },
]

export default function HeaderWithSearch() {
	const matches = useMatches()
	const isOnSearchPage = matches.find((m) => m.id === 'routes/users+/index')
	const user = useOptionalUser()
	const showSearch = !isOnSearchPage
	const [isSearchOpen, setIsSearchOpen] = useState(false)
	const [isMenuOpen, setIsMenuOpen] = useState(false)
	const searchContainerRef = useRef<HTMLDivElement>(null)
	const menuContainerRef = useRef<HTMLDivElement>(null)
	const isPanelOpen = isSearchOpen || isMenuOpen

	useEffect(() => {
		if (!isPanelOpen) return

		function handlePointerDown(event: MouseEvent) {
			const target = event.target as Node
			if (
				searchContainerRef.current?.contains(target) ||
				menuContainerRef.current?.contains(target)
			) {
				return
			}
			setIsSearchOpen(false)
			setIsMenuOpen(false)
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				setIsSearchOpen(false)
				setIsMenuOpen(false)
			}
		}

		document.addEventListener('mousedown', handlePointerDown)
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('mousedown', handlePointerDown)
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [isPanelOpen])

	return (
		<header className="relative px-3 pt-3 sm:px-4">
			<nav className="glass-strong mx-auto flex max-w-5xl items-center gap-3 rounded-full py-2 pr-2.5 pl-3 backdrop-blur-2xl sm:gap-4 sm:pr-4 sm:pl-4">
				<Link to="/" className="shrink-0" aria-label="Transformers.Games home">
					<img
						src={tfEmblem}
						alt="Transformers.Games"
						className="h-8 w-auto object-contain sm:h-9"
					/>
				</Link>

				<div className="hidden min-w-0 flex-1 justify-center gap-1 sm:flex">
					{primaryNavLinks.map((link) => (
						<NavLink
							key={link.to}
							to={link.to}
							end={link.end}
							className={({ isActive }) =>
								`font-display text-body-2xs shrink-0 rounded-full px-3.5 py-1.5 font-bold tracking-wide whitespace-nowrap uppercase transition-colors ${
									isActive
										? 'bg-glass-strong dark:text-energon text-teal-700'
										: 'text-muted-foreground hover:text-foreground'
								}`
							}
						>
							{link.label}
						</NavLink>
					))}
				</div>

				<button
					type="button"
					onClick={() => {
						setIsMenuOpen((open) => !open)
						setIsSearchOpen(false)
					}}
					aria-expanded={isMenuOpen}
					aria-controls="site-mobile-menu"
					aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
					className="text-muted-foreground hover:text-foreground hover:bg-glass-strong flex size-9 flex-1 items-center justify-center rounded-full transition-colors sm:hidden"
				>
					<Icon name={isMenuOpen ? 'cross-1' : 'hamburger-menu'} size="md" />
				</button>

				<div className="flex shrink-0 items-center gap-2 sm:gap-4">
					{showSearch ? (
						<button
							type="button"
							onClick={() => {
								setIsSearchOpen((open) => !open)
								setIsMenuOpen(false)
							}}
							aria-expanded={isSearchOpen}
							aria-controls="site-search-popout"
							aria-label={isSearchOpen ? 'Close search' : 'Open search'}
							className="text-muted-foreground hover:text-foreground hover:bg-glass-strong flex size-9 items-center justify-center rounded-full transition-colors"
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
			</nav>

			{isMenuOpen ? (
				<div
					ref={menuContainerRef}
					id="site-mobile-menu"
					className="glass-strong animate-slide-top absolute inset-x-3 top-full z-40 mt-2 flex flex-col gap-1 rounded-2xl p-2 backdrop-blur-2xl sm:hidden"
				>
					{primaryNavLinks.map((link) => (
						<NavLink
							key={link.to}
							to={link.to}
							end={link.end}
							onClick={() => setIsMenuOpen(false)}
							className={({ isActive }) =>
								`font-display text-body-sm rounded-xl px-4 py-2.5 font-bold tracking-wide uppercase transition-colors ${
									isActive
										? 'bg-glass-strong dark:text-energon text-teal-700'
										: 'text-muted-foreground hover:text-foreground'
								}`
							}
						>
							{link.label}
						</NavLink>
					))}
				</div>
			) : null}

			{showSearch && isSearchOpen ? (
				<div
					ref={searchContainerRef}
					id="site-search-popout"
					className="glass-strong animate-slide-top absolute inset-x-3 top-full z-40 mx-auto mt-2 max-w-5xl rounded-2xl p-3 backdrop-blur-2xl sm:inset-x-4"
				>
					<SearchBar
						status="idle"
						action="/"
						categories={CATEGORIES}
						autoFocus
						inputClassName="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
					/>
				</div>
			) : null}
		</header>
	)
}
