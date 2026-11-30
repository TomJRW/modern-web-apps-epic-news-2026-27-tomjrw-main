import { Link } from 'react-router'

export interface FooterProps {
	companyName?: string
	// Unused here, but shared with the other Footer variants in this folder.
	altText?: string
}

const links = [
	{ to: '/about', label: 'About' },
	{ to: '/support', label: 'Support' },
	{ to: '/privacy', label: 'Privacy' },
	{ to: '/tos', label: 'Terms' },
]

const FooterBasic = ({ companyName = 'Epic News' }: FooterProps) => {
	return (
		<footer className="border-border bg-background relative border-t">
			<div className="from-primary via-energon to-primary absolute inset-x-0 top-0 h-px bg-gradient-to-r" />
			<div className="container flex flex-col items-center justify-between gap-4 py-6 sm:flex-row">
				<Link
					to="/"
					className="chamfer border-border/60 bg-muted/30 text-body-sm font-display border px-3 py-1 font-bold tracking-wide uppercase"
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
				<p className="text-muted-foreground text-body-2xs">
					&copy; {new Date().getFullYear()} {companyName}
				</p>
			</div>
		</footer>
	)
}

export default FooterBasic
