import { seoMeta } from '#app/utils/seo.ts'
import { type Route } from './+types/privacy.ts'

export const meta: Route.MetaFunction = ({ matches }) =>
	seoMeta({
		title: 'Privacy Policy',
		description: 'What Transformers.Games stores and why.',
		matches,
		path: '/privacy',
	})

const sections = [
	{
		heading: 'What we collect',
		body: 'An account needs an email address and username. Your profile (name, title, bio, social links, photo) is optional and entirely up to you. Articles and comments you post are stored with your account so they can be attributed and moderated.',
	},
	{
		heading: 'Cookies',
		body: 'We set a session cookie to keep you logged in and a preference cookie to remember your light/dark theme choice. Neither is used for advertising or cross-site tracking, and no third-party analytics or ad scripts run on this site.',
	},
	{
		heading: 'Sign-in options',
		body: 'You can sign in with a password, a passkey, or a GitHub account. If you connect GitHub, we only receive the basic profile information needed to create your account - we never see your GitHub password.',
	},
	{
		heading: 'Who can see your data',
		body: "Your public profile, published articles, and approved comments are visible to anyone. Pending or rejected comments are visible only to you and to admins moderating the queue. We don't sell or share your data with third parties.",
	},
	{
		heading: 'Your control over your data',
		body: 'From Settings you can edit or remove your profile details, download a copy of your data at any time, and permanently delete your account and everything attached to it.',
	},
]

export default function PrivacyRoute() {
	return (
		<main className="container py-10">
			<div className="mb-10 max-w-2xl">
				<h1 className="text-h2">Privacy Policy</h1>
				<p className="text-muted-foreground mt-3">
					Transformers.Games is a small community project. This page explains,
					in plain language, what we store about you and why.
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
