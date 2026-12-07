import { Link } from 'react-router'
import { ThemeSwitch } from '#app/routes/resources+/theme-switch.tsx'
import { type Theme } from '#app/utils/theme.server.ts'

export interface FooterProps {
	companyName?: string
	theme?: Theme | null
	// Unused here, but shared with the other Footer variants in this folder.
	altText?: string
}

const columns = [
	{
		heading: 'Explore',
		links: [
			{ to: '/', label: 'Home' },
			{ to: '/toys', label: 'Toys' },
			{ to: '/media', label: 'Media' },
			{ to: '/games', label: 'Games' },
		],
	},
	{
		heading: 'Site',
		links: [
			{ to: '/about', label: 'About' },
			{ to: '/support', label: 'Support' },
			{ to: '/privacy', label: 'Privacy' },
			{ to: '/tos', label: 'Terms' },
		],
	},
	{
		heading: 'Account',
		links: [
			{ to: '/login', label: 'Log In' },
			{ to: '/signup', label: 'Sign Up' },
			{ to: '/settings/profile', label: 'Settings' },
		],
	},
]

const FooterBasic = ({
	companyName = 'Transformers.Games',
	theme,
}: FooterProps) => {
	return (
		<footer className="bg-background mt-10">
			<div className="mx-auto max-w-[1440px] px-6 pt-12 pb-10 sm:px-12">
				<div className="flex flex-col gap-10 md:flex-row md:justify-between">
					<div className="max-w-sm">
						<Link to="/" className="flex items-center gap-2.5">
							<span className="bg-primary text-primary-foreground font-display text-body-xs flex size-9 items-center justify-center rounded-[8px] font-bold dark:bg-[#1e88ff]">
								TF
							</span>
							<span className="font-display text-[1.375rem] leading-none font-bold">
								{companyName}
							</span>
						</Link>
						<p className="text-muted-foreground mt-4 text-[0.9375rem] leading-[1.4]">
							News, reviews and community for Transformers toys, media and
							games.
						</p>
					</div>
					<nav
						aria-label="Footer"
						className="grid grid-cols-2 gap-y-8 sm:grid-cols-[230px_230px_150px]"
					>
						{columns.map((column) => (
							<div key={column.heading}>
								<h2 className="text-muted-foreground font-display text-body-2xs font-bold tracking-widest uppercase">
									{column.heading}
								</h2>
								<ul className="mt-4 flex flex-col gap-3">
									{column.links.map((link) => (
										<li key={link.to}>
											<Link
												to={link.to}
												className="hover:text-energon text-[0.9375rem] leading-5 transition-colors"
											>
												{link.label}
											</Link>
										</li>
									))}
								</ul>
							</div>
						))}
					</nav>
				</div>
				<div className="border-border mt-9 flex flex-col items-start justify-between gap-4 border-t pt-8 sm:flex-row sm:items-center">
					<p className="text-muted-foreground text-body-xs">
						&copy; {new Date().getFullYear()} {companyName}. Fan community site,
						not affiliated with Hasbro.
					</p>
					<ThemeSwitch id="theme-switch-footer" userPreference={theme} inline />
				</div>
			</div>
		</footer>
	)
}

export default FooterBasic
