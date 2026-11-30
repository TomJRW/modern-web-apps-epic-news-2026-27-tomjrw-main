import { Link } from 'react-router'
import { ThemeSwitch } from '#app/routes/resources+/theme-switch.tsx'
import { type Theme } from '#app/utils/theme.server.ts'

export interface FooterProps {
	companyName?: string
	theme?: Theme | null
	// Unused here, but shared with the other Footer variants in this folder.
	altText?: string
}

const links = [
	{ to: '/about', label: 'About' },
	{ to: '/support', label: 'Support' },
	{ to: '/privacy', label: 'Privacy' },
	{ to: '/tos', label: 'Terms' },
]

const FooterBasic = ({
	companyName = 'Transformers.Games',
	theme,
}: FooterProps) => {
	return (
		<footer className="px-3 pt-6 pb-4 sm:px-4">
			<div className="glass mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 rounded-3xl px-6 py-5 backdrop-blur-xl sm:flex-row">
				<Link
					to="/"
					className="glass-strong text-body-sm font-display rounded-full px-3 py-1 font-bold tracking-wide uppercase"
				>
					{companyName}
				</Link>
				<nav
					aria-label="Footer"
					className="flex flex-wrap justify-center gap-x-6 gap-y-2"
				>
					{links.map((link) => (
						<Link
							key={link.to}
							to={link.to}
							className="text-muted-foreground hover:text-energon font-display text-body-2xs tracking-wide uppercase transition-colors"
						>
							{link.label}
						</Link>
					))}
				</nav>
				<div className="flex items-center gap-4">
					<ThemeSwitch id="theme-switch-footer" userPreference={theme} compact />
					<p className="text-muted-foreground text-body-2xs whitespace-nowrap">
						&copy; {new Date().getFullYear()} {companyName}
					</p>
				</div>
			</div>
		</footer>
	)
}

export default FooterBasic
