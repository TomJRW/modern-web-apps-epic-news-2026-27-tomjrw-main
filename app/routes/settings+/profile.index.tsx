import {
	getFormProps,
	getInputProps,
	getTextareaProps,
	useForm,
} from '@conform-to/react'
import { getZodConstraint, parseWithZod } from '@conform-to/zod'
import { invariantResponse } from '@epic-web/invariant'
import { type SEOHandle } from '@nasa-gcn/remix-seo'
import { Img } from 'openimg/react'
import { data, Link, useFetcher } from 'react-router'
import { AuthenticityTokenInput } from 'remix-utils/csrf/react'
import { z } from 'zod'
import { ErrorList, Field, TextareaField } from '#app/components/forms.tsx'
import { Button } from '#app/components/ui/button.tsx'
import { Icon, type IconName } from '#app/components/ui/icon.tsx'
import { StatusButton } from '#app/components/ui/status-button.tsx'
import { ThemeSwitch } from '#app/routes/resources+/theme-switch.tsx'
import { requireUserId, sessionKey } from '#app/utils/auth.server.ts'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import { getUserImgSrc, useDoubleCheck } from '#app/utils/misc.tsx'
import { useRequestInfo } from '#app/utils/request-info.ts'
import { authSessionStorage } from '#app/utils/session.server.ts'
import { redirectWithToast } from '#app/utils/toast.server.ts'
import { NameSchema, UsernameSchema } from '#app/utils/user-validation.ts'
import { type Route } from './+types/profile.index.ts'
import { twoFAVerificationType } from './profile.two-factor.tsx'

export const handle: SEOHandle = {
	getSitemapEntries: () => null,
}

// Shown on the public profile and "Meet the team" cards - all optional, and
// blank submissions are stored as null rather than an empty string.
const TeamLinkSchema = z
	.string()
	.trim()
	.max(200, { message: 'Link is too long' })
	.optional()
	.transform((value) => value || null)
	.refine((value) => value === null || /^https?:\/\//i.test(value), {
		message: 'Must start with http:// or https://',
	})

const ProfileFormSchema = z.object({
	name: NameSchema.nullable().default(null),
	username: UsernameSchema,
	title: z
		.string()
		.trim()
		.max(60, { message: 'Title is too long' })
		.optional()
		.transform((value) => value || null),
	bio: z
		.string()
		.trim()
		.max(200, { message: 'Bio is too long' })
		.optional()
		.transform((value) => value || null),
	twitterUrl: TeamLinkSchema,
	instagramUrl: TeamLinkSchema,
	websiteUrl: TeamLinkSchema,
})

export async function loader({ request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const user = await prisma.user.findUniqueOrThrow({
		where: { id: userId },
		select: {
			id: true,
			name: true,
			username: true,
			email: true,
			title: true,
			bio: true,
			twitterUrl: true,
			instagramUrl: true,
			websiteUrl: true,
			image: {
				select: { objectKey: true },
			},
			_count: {
				select: {
					sessions: {
						where: {
							expirationDate: { gt: new Date() },
						},
					},
				},
			},
		},
	})

	const twoFactorVerification = await prisma.verification.findUnique({
		select: { id: true },
		where: { target_type: { type: twoFAVerificationType, target: userId } },
	})

	const password = await prisma.password.findUnique({
		select: { userId: true },
		where: { userId },
	})

	return {
		user,
		hasPassword: Boolean(password),
		isTwoFactorEnabled: Boolean(twoFactorVerification),
	}
}

type ProfileActionArgs = {
	request: Request
	userId: string
	formData: FormData
}
const profileUpdateActionIntent = 'update-profile'
const signOutOfSessionsActionIntent = 'sign-out-of-sessions'
const deleteDataActionIntent = 'delete-data'

export async function action({ request }: Route.ActionArgs) {
	const userId = await requireUserId(request)
	const formData = await request.formData()
	await validateCSRF(formData, request.headers)
	const intent = formData.get('intent')
	switch (intent) {
		case profileUpdateActionIntent: {
			return profileUpdateAction({ request, userId, formData })
		}
		case signOutOfSessionsActionIntent: {
			return signOutOfSessionsAction({ request, userId, formData })
		}
		case deleteDataActionIntent: {
			return deleteDataAction({ request, userId, formData })
		}
		default: {
			throw new Response(`Invalid intent "${intent}"`, { status: 400 })
		}
	}
}

function SettingsRow({
	icon,
	children,
	to,
	action,
}: {
	icon: IconName
	children: React.ReactNode
	to?: string
	action?: React.ReactNode
}) {
	const content = (
		<>
			<span className="bg-glass-strong text-energon flex size-9 shrink-0 items-center justify-center rounded-full">
				<Icon name={icon} size="sm" />
			</span>
			<span className="text-body-sm flex-1 font-semibold">{children}</span>
			{action ?? (to ? <Icon name="arrow-right" size="sm" className="text-muted-foreground" /> : null)}
		</>
	)
	const rowClassName =
		'glass flex items-center gap-3 rounded-2xl px-4 py-3 backdrop-blur-xl transition-colors hover:border-energon/40'

	if (to) {
		return (
			<Link to={to} className={rowClassName}>
				{content}
			</Link>
		)
	}
	return <div className={rowClassName}>{content}</div>
}

export default function EditUserProfile({ loaderData }: Route.ComponentProps) {
	const requestInfo = useRequestInfo()
	return (
		<div className="flex flex-col gap-12">
			<div className="flex justify-center">
				<div className="relative size-40 sm:size-52">
					<Img
						src={getUserImgSrc(loaderData.user.image?.objectKey)}
						alt={loaderData.user.name ?? loaderData.user.username}
						className="border-glass-border h-full w-full rounded-full border object-cover"
						width={832}
						height={832}
						isAboveFold
					/>
					<Button
						asChild
						variant="outline"
						className="absolute top-2 -right-2 flex size-10 items-center justify-center rounded-full p-0"
					>
						<Link
							preventScrollReset
							to="photo"
							title="Change profile photo"
							aria-label="Change profile photo"
						>
							<Icon name="camera" className="size-4" />
						</Link>
					</Button>
				</div>
			</div>

			<section>
				<h2 className="font-display text-body-xs text-muted-foreground mb-4 font-bold tracking-wide uppercase">
					Profile
				</h2>
				<UpdateProfile loaderData={loaderData} />
			</section>

			<section>
				<div className="mb-4 flex items-center justify-between">
					<h2 className="font-display text-body-xs text-muted-foreground font-bold tracking-wide uppercase">
						Appearance
					</h2>
					<ThemeSwitch userPreference={requestInfo.userPrefs.theme} />
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-display text-body-xs text-muted-foreground font-bold tracking-wide uppercase">
					Account &amp; security
				</h2>
				<SettingsRow icon="envelope-closed" to="change-email">
					Change email from {loaderData.user.email}
				</SettingsRow>
				<SettingsRow icon={loaderData.isTwoFactorEnabled ? 'lock-closed' : 'lock-open-1'} to="two-factor">
					{loaderData.isTwoFactorEnabled ? '2FA is enabled' : 'Enable 2FA'}
				</SettingsRow>
				<SettingsRow icon="dots-horizontal" to={loaderData.hasPassword ? 'password' : 'password/create'}>
					{loaderData.hasPassword ? 'Change password' : 'Create a password'}
				</SettingsRow>
				<SettingsRow icon="link-2" to="connections">
					Manage connections
				</SettingsRow>
				<SettingsRow icon="passkey" to="passkeys">
					Manage passkeys
				</SettingsRow>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-display text-body-xs text-muted-foreground font-bold tracking-wide uppercase">
					Data
				</h2>
				<Link
					reloadDocument
					download="my-epic-news-data.json"
					to="/resources/download-user-data"
					className="glass hover:border-energon/40 flex items-center gap-3 rounded-2xl px-4 py-3 backdrop-blur-xl transition-colors"
				>
					<span className="bg-glass-strong text-energon flex size-9 shrink-0 items-center justify-center rounded-full">
						<Icon name="download" size="sm" />
					</span>
					<span className="text-body-sm flex-1 font-semibold">
						Download your data
					</span>
				</Link>
				<SettingsRow icon="avatar" action={<SignOutOfSessions loaderData={loaderData} />}>
					Sessions
				</SettingsRow>
			</section>

			<section className="border-destructive/30 flex flex-col gap-3 rounded-2xl border border-dashed p-4">
				<h2 className="font-display text-body-xs text-foreground-destructive font-bold tracking-wide uppercase">
					Danger zone
				</h2>
				<DeleteData />
			</section>
		</div>
	)
}

async function profileUpdateAction({ userId, formData }: ProfileActionArgs) {
	const submission = await parseWithZod(formData, {
		async: true,
		schema: ProfileFormSchema.superRefine(async ({ username }, ctx) => {
			const existingUsername = await prisma.user.findUnique({
				where: { username },
				select: { id: true },
			})
			if (existingUsername && existingUsername.id !== userId) {
				ctx.addIssue({
					path: ['username'],
					code: z.ZodIssueCode.custom,
					message: 'A user already exists with this username',
				})
			}
		}),
	})
	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 },
		)
	}

	const { username, name, title, bio, twitterUrl, instagramUrl, websiteUrl } =
		submission.value

	await prisma.user.update({
		select: { username: true },
		where: { id: userId },
		data: {
			name,
			username,
			title,
			bio,
			twitterUrl,
			instagramUrl,
			websiteUrl,
		},
	})

	return {
		result: submission.reply(),
	}
}

function UpdateProfile({
	loaderData,
}: {
	loaderData: Route.ComponentProps['loaderData']
}) {
	const fetcher = useFetcher<typeof profileUpdateAction>()

	const [form, fields] = useForm({
		id: 'edit-profile',
		constraint: getZodConstraint(ProfileFormSchema),
		lastResult: fetcher.data?.result,
		onValidate({ formData }) {
			return parseWithZod(formData, { schema: ProfileFormSchema })
		},
		defaultValue: {
			username: loaderData.user.username,
			name: loaderData.user.name,
			title: loaderData.user.title,
			bio: loaderData.user.bio,
			twitterUrl: loaderData.user.twitterUrl,
			instagramUrl: loaderData.user.instagramUrl,
			websiteUrl: loaderData.user.websiteUrl,
		},
	})

	return (
		<fetcher.Form method="POST" {...getFormProps(form)}>
			<AuthenticityTokenInput />
			<div className="grid grid-cols-6 gap-x-10">
				<Field
					className="col-span-3"
					labelProps={{
						htmlFor: fields.username.id,
						children: 'Username',
					}}
					inputProps={getInputProps(fields.username, { type: 'text' })}
					errors={fields.username.errors}
				/>
				<Field
					className="col-span-3"
					labelProps={{ htmlFor: fields.name.id, children: 'Name' }}
					inputProps={getInputProps(fields.name, { type: 'text' })}
					errors={fields.name.errors}
				/>
				<Field
					className="col-span-3"
					labelProps={{
						htmlFor: fields.title.id,
						children: 'Title (shown on your profile and team card)',
					}}
					inputProps={getInputProps(fields.title, { type: 'text' })}
					errors={fields.title.errors}
				/>
				<Field
					className="col-span-3"
					labelProps={{ htmlFor: fields.twitterUrl.id, children: 'X / Twitter link' }}
					inputProps={getInputProps(fields.twitterUrl, { type: 'url' })}
					errors={fields.twitterUrl.errors}
				/>
				<Field
					className="col-span-3"
					labelProps={{
						htmlFor: fields.instagramUrl.id,
						children: 'Instagram link',
					}}
					inputProps={getInputProps(fields.instagramUrl, { type: 'url' })}
					errors={fields.instagramUrl.errors}
				/>
				<Field
					className="col-span-3"
					labelProps={{ htmlFor: fields.websiteUrl.id, children: 'Website link' }}
					inputProps={getInputProps(fields.websiteUrl, { type: 'url' })}
					errors={fields.websiteUrl.errors}
				/>
				<TextareaField
					className="col-span-6"
					labelProps={{ htmlFor: fields.bio.id, children: 'Short bio' }}
					textareaProps={getTextareaProps(fields.bio)}
					errors={fields.bio.errors}
				/>
			</div>

			<ErrorList errors={form.errors} id={form.errorId} />

			<div className="mt-8 flex justify-center">
				<StatusButton
					type="submit"
					size="wide"
					name="intent"
					value={profileUpdateActionIntent}
					status={
						fetcher.state !== 'idle' ? 'pending' : (form.status ?? 'idle')
					}
				>
					Save changes
				</StatusButton>
			</div>
		</fetcher.Form>
	)
}

async function signOutOfSessionsAction({ request, userId }: ProfileActionArgs) {
	const authSession = await authSessionStorage.getSession(
		request.headers.get('cookie'),
	)
	const sessionId = authSession.get(sessionKey)
	invariantResponse(
		sessionId,
		'You must be authenticated to sign out of other sessions',
	)
	await prisma.session.deleteMany({
		where: {
			userId,
			id: { not: sessionId },
		},
	})
	return { status: 'success' } as const
}

function SignOutOfSessions({
	loaderData,
}: {
	loaderData: Route.ComponentProps['loaderData']
}) {
	const dc = useDoubleCheck()

	const fetcher = useFetcher<typeof signOutOfSessionsAction>()
	const otherSessionsCount = loaderData.user._count.sessions - 1
	return (
		<div>
			{otherSessionsCount ? (
				<fetcher.Form method="POST">
					<AuthenticityTokenInput />
					<StatusButton
						{...dc.getButtonProps({
							type: 'submit',
							name: 'intent',
							value: signOutOfSessionsActionIntent,
						})}
						variant={dc.doubleCheck ? 'destructive' : 'default'}
						status={
							fetcher.state !== 'idle'
								? 'pending'
								: (fetcher.data?.status ?? 'idle')
						}
					>
						<Icon name="avatar">
							{dc.doubleCheck
								? `Are you sure?`
								: `Sign out of ${otherSessionsCount} other sessions`}
						</Icon>
					</StatusButton>
				</fetcher.Form>
			) : (
				<Icon name="avatar">This is your only session</Icon>
			)}
		</div>
	)
}

async function deleteDataAction({ userId }: ProfileActionArgs) {
	await prisma.user.delete({ where: { id: userId } })
	return redirectWithToast('/', {
		type: 'success',
		title: 'Data Deleted',
		description: 'All of your data has been deleted',
	})
}

function DeleteData() {
	const dc = useDoubleCheck()

	const fetcher = useFetcher<typeof deleteDataAction>()
	return (
		<div>
			<fetcher.Form method="POST">
				<AuthenticityTokenInput />
				<StatusButton
					{...dc.getButtonProps({
						type: 'submit',
						name: 'intent',
						value: deleteDataActionIntent,
					})}
					variant={dc.doubleCheck ? 'destructive' : 'default'}
					status={fetcher.state !== 'idle' ? 'pending' : 'idle'}
				>
					<Icon name="trash">
						{dc.doubleCheck ? `Are you sure?` : `Delete all your data`}
					</Icon>
				</StatusButton>
			</fetcher.Form>
		</div>
	)
}
