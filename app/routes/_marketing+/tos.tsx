import { seoMeta } from '#app/utils/seo.ts'
import { type Route } from './+types/tos.ts'

export const meta: Route.MetaFunction = ({ matches }) =>
	seoMeta({
		title: 'Terms of Service',
		description: 'The rules for using Transformers.Games.',
		matches,
		path: '/tos',
	})

const sections = [
	{
		heading: 'A fan project',
		body: 'Transformers.Games is an unofficial fan site about Transformers. It is not affiliated with, endorsed by, or sponsored by Hasbro. Transformers and related names, logos, and likenesses belong to their respective owners and are used here for commentary and fan discussion only.',
	},
	{
		heading: 'Your account',
		body: "You're responsible for the security of your own account and for anything posted from it. Don't impersonate anyone, share your login, or use the service to do something illegal.",
	},
	{
		heading: 'Your content',
		body: 'Articles and comments you post are still yours. By publishing them here you give Transformers.Games permission to display them on the site. You can edit or delete your own content, or delete your account entirely, at any time from Settings.',
	},
	{
		heading: 'Moderation',
		body: 'Comments are reviewed before they appear publicly. We can reject or remove content that is abusive, spam, off-topic, or otherwise breaks these terms, and can suspend accounts that repeatedly do so.',
	},
	{
		heading: 'No warranty',
		body: 'Transformers.Games is provided "as is", as a community and learning project, without any warranty of uptime, accuracy, or fitness for a particular purpose.',
	},
]

export default function TermsOfServiceRoute() {
	return (
		<main className="container py-10">
			<div className="mb-10 max-w-2xl">
				<h1 className="text-h2">Terms of Service</h1>
				<p className="text-muted-foreground mt-3">
					The short version: be respectful, your content stays yours, and this
					is a fan project with no official ties to Hasbro.
				</p>
			</div>

			<div className="glass flex flex-col divide-y divide-[var(--glass-border)] rounded-3xl px-8 backdrop-blur-xl">
				{sections.map((section) => (
					<section key={section.heading} className="py-6 first:pt-6 last:pb-6">
						<h2 className="text-h6">{section.heading}</h2>
						<p className="text-muted-foreground mt-2">{section.body}</p>
					</section>
				))}
			</div>
		</main>
	)
}
