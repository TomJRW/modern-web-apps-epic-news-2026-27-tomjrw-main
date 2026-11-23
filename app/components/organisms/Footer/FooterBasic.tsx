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
		<footer className="border-border bg-background border-t">
			<div className="container flex flex-col items-center justify-between gap-4 py-6 sm:flex-row">
				<Link
					to="/"
					className="text-body-sm font-bold tracking-tight uppercase"
				>
					{companyName}
				</Link>
				<nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
					{links.map((link) => (
						<Link
							key={link.to}
							to={link.to}
							className="text-muted-foreground hover:text-foreground text-body-2xs"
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
