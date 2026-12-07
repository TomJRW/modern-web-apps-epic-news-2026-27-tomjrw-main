import { Link } from 'react-router'
import { Icon } from '#app/components/ui/icon.tsx'
import { seoMeta } from '#app/utils/seo.ts'
import { type Route } from './+types/support.ts'

export const meta: Route.MetaFunction = ({ matches }) =>
	seoMeta({
		title: 'Support',
		description: 'Help with your Transformers.Games account.',
		matches,
		path: '/support',
	})

const faqs = [
	{
		q: 'How do I create an account?',
		a: 'Click "Create an account" from the homepage or header, enter your email, and follow the verification code we send you. No password is required until you set one in Settings.',
	},
	{
		q: 'Why is my comment missing after I posted it?',
		a: "New comments are held for review before they're public, so other readers only see them once a moderator approves them. You'll still see your own pending comment when you're logged in - it's just marked \"Awaiting approval\".",
	},
	{
		q: 'How do I change my username, email, or password?',
		a: 'Open the account menu in the header and choose Settings. From there you can update your profile, change your email, set or change your password, and manage connected accounts.',
	},
	{
		q: 'Can I delete my account and data?',
		a: 'Yes. Settings has a "Download your data" option if you want a copy first, and a "Delete all your data" option in the danger zone that permanently removes your account.',
	},
	{
		q: 'How does moderation work?',
		a: 'Admins review pending comments from the moderation queue and approve or reject each one. Rejected comments stay visible only to the person who wrote them, along with a status label explaining why.',
	},
]

export default function SupportRoute() {
	return (
		<main className="container py-10">
			<div className="mb-10 max-w-2xl">
				<h1 className="text-h2">How can we help?</h1>
				<p className="text-muted-foreground mt-3">
					Answers to the most common questions about accounts, comments, and
					moderation. Still stuck? Reach the team through the{' '}
					<Link
						to="/about"
						className="text-foreground underline underline-offset-2"
					>
						About
					</Link>{' '}
					page.
				</p>
			</div>

			<ul className="flex flex-col gap-4">
				{faqs.map((faq) => (
					<li key={faq.q} className="glass rounded-2xl p-6 backdrop-blur-xl">
						<h2 className="flex items-start gap-3 font-bold">
							<Icon
								name="question-mark-circled"
								className="text-energon mt-0.5 shrink-0"
							/>
							{faq.q}
						</h2>
						<p className="text-muted-foreground mt-2 pl-7">{faq.a}</p>
					</li>
				))}
			</ul>
		</main>
	)
}
