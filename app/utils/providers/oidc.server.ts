import { Cookie, SetCookie } from '@mjackson/headers'
import { createId as cuid } from '@paralleldrive/cuid2'
import { redirect } from 'react-router'
import { Strategy } from 'remix-auth/strategy'
import { z } from 'zod'
import { type Timings } from '../timing.server.ts'
import { MOCK_CODE_HEADER_PREFIX, mockCodeFor } from './constants.ts'
import { type AuthProvider, type ProviderUser } from './provider.ts'

/**
 * A small, dependency-free OpenID Connect sign-in provider (authorization
 * code flow). Google and Microsoft both speak standard OIDC, so one class
 * covers them - each is just a different set of endpoints and env vars.
 *
 * Like the GitHub provider, it runs against local mocks (tests/mocks/oidc.ts)
 * whenever its client id starts with "MOCK_", so the whole flow works in
 * development without registering a real OAuth app.
 */
export type OIDCConfig = {
	/** Our provider name - also the callback path segment and cookie name. */
	name: string
	label: string
	/** Env var prefix, e.g. "GOOGLE" -> GOOGLE_CLIENT_ID / _SECRET / _REDIRECT_URI */
	envPrefix: string
	authorizationEndpoint: string
	tokenEndpoint: string
	userInfoEndpoint: string
	scopes: Array<string>
}

const TokenResponseSchema = z.object({ access_token: z.string() })

const UserInfoSchema = z.object({
	sub: z.string(),
	email: z.string().email(),
	// Google sends a boolean; some providers send the strings "true"/"false";
	// Microsoft's user info endpoint does not send it at all.
	email_verified: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
	name: z.string().optional(),
	preferred_username: z.string().optional(),
	picture: z.string().optional(),
})

type Credentials = {
	clientId: string
	clientSecret: string
	redirectURI: string
}

class OIDCStrategy extends Strategy<ProviderUser, { accessToken: string }> {
	name: string

	constructor(
		private config: OIDCConfig,
		private credentials: Credentials,
	) {
		super(async ({ accessToken }) => {
			const response = await fetch(config.userInfoEndpoint, {
				headers: { Authorization: `Bearer ${accessToken}` },
			})
			if (!response.ok) {
				throw new Error(`${config.label} user info request failed`)
			}
			const profile = UserInfoSchema.parse(await response.json())
			return {
				id: profile.sub,
				email: profile.email,
				// Missing means "not confirmed", never "confirmed".
				emailVerified:
					profile.email_verified === true || profile.email_verified === 'true',
				name: profile.name,
				username:
					profile.preferred_username?.split('@')[0] ??
					profile.email.split('@')[0],
				imageUrl: profile.picture,
			}
		})
		this.name = config.name
	}

	async authenticate(request: Request): Promise<ProviderUser> {
		const url = new URL(request.url)
		const stateFromUrl = url.searchParams.get('state')
		const error = url.searchParams.get('error')
		if (error) {
			throw new Error(
				`${this.config.label} sign-in failed: ${url.searchParams.get('error_description') ?? error}`,
			)
		}

		// Step 1: no state yet, so send the user to the provider's consent page.
		if (!stateFromUrl) {
			const state = cuid()
			const authorizationUrl = new URL(this.config.authorizationEndpoint)
			authorizationUrl.search = new URLSearchParams({
				response_type: 'code',
				client_id: this.credentials.clientId,
				redirect_uri: this.credentials.redirectURI,
				scope: this.config.scopes.join(' '),
				state,
			}).toString()
			const cookie = new SetCookie({
				name: this.config.name,
				value: new URLSearchParams({ state }).toString(),
				httpOnly: true,
				maxAge: 60 * 5,
				path: '/',
				sameSite: 'Lax',
				secure: process.env.NODE_ENV === 'production' || undefined,
			})
			throw redirect(authorizationUrl.toString(), {
				headers: { 'Set-Cookie': cookie.toString() },
			})
		}

		// Step 2: we're back on our callback URL with a code. Check the state
		// matches the one we set (CSRF protection), then swap the code for a
		// token and look the user up.
		const code = url.searchParams.get('code')
		if (!code) throw new ReferenceError('Missing code in the URL')
		const cookie = new Cookie(request.headers.get('cookie') ?? '')
		const stateFromCookie = new URLSearchParams(
			cookie.get(this.config.name) ?? '',
		).get('state')
		if (!stateFromCookie) throw new ReferenceError('Missing state on cookie.')
		if (stateFromCookie !== stateFromUrl) {
			throw new RangeError("State in URL doesn't match state in cookie.")
		}

		const tokenResponse = await fetch(this.config.tokenEndpoint, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
				Accept: 'application/json',
			},
			body: new URLSearchParams({
				grant_type: 'authorization_code',
				code,
				client_id: this.credentials.clientId,
				client_secret: this.credentials.clientSecret,
				redirect_uri: this.credentials.redirectURI,
			}),
		})
		if (!tokenResponse.ok) {
			throw new Error(`${this.config.label} token request failed`)
		}
		const tokens = TokenResponseSchema.parse(await tokenResponse.json())
		return this.verify({ accessToken: tokens.access_token })
	}
}

export class OIDCProvider implements AuthProvider {
	constructor(private config: OIDCConfig) {}

	private get credentials(): Credentials | null {
		const clientId = process.env[`${this.config.envPrefix}_CLIENT_ID`]
		const clientSecret = process.env[`${this.config.envPrefix}_CLIENT_SECRET`]
		const redirectURI = process.env[`${this.config.envPrefix}_REDIRECT_URI`]
		if (!clientId || !clientSecret || !redirectURI) return null
		return { clientId, clientSecret, redirectURI }
	}

	private get shouldMock() {
		return (
			this.credentials?.clientId.startsWith('MOCK_') ||
			process.env.NODE_ENV === 'test'
		)
	}

	getAuthStrategy() {
		const credentials = this.credentials
		if (!credentials) {
			console.log(
				`${this.config.label} sign-in not available because environment variables are not set`,
			)
			return null
		}
		return new OIDCStrategy(this.config, credentials)
	}

	// OIDC has no public "look up a user by id" endpoint, so the Connections
	// page just names the provider.
	async resolveConnectionData(
		_providerId: string,
		_options: { timings?: Timings } = {},
	) {
		return { displayName: `${this.config.label} account`, link: null } as const
	}

	// In mock mode skip the trip to the real consent screen and come straight
	// back to our callback with a known code (see tests/mocks/oidc.ts).
	async handleMockAction(request: Request) {
		if (!this.shouldMock) return

		const state = cuid()
		const code =
			request.headers.get(`${MOCK_CODE_HEADER_PREFIX}${this.config.name}`) ||
			mockCodeFor(this.config.name)
		const searchParams = new URLSearchParams({ code, state })
		const cookie = new SetCookie({
			name: this.config.name,
			value: searchParams.toString(),
			path: '/',
			sameSite: 'Lax',
			httpOnly: true,
			maxAge: 60 * 10,
			secure: process.env.NODE_ENV === 'production' || undefined,
		})
		throw redirect(`/auth/${this.config.name}/callback?${searchParams}`, {
			headers: { 'Set-Cookie': cookie.toString() },
		})
	}
}

export const googleConfig: OIDCConfig = {
	name: 'google',
	label: 'Google',
	envPrefix: 'GOOGLE',
	authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
	tokenEndpoint: 'https://oauth2.googleapis.com/token',
	userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
	scopes: ['openid', 'email', 'profile'],
}

// "common" accepts both work/school (Entra ID) and personal Microsoft accounts.
export const microsoftConfig: OIDCConfig = {
	name: 'microsoft',
	label: 'Microsoft',
	envPrefix: 'MICROSOFT',
	authorizationEndpoint:
		'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
	tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
	userInfoEndpoint: 'https://graph.microsoft.com/oidc/userinfo',
	scopes: ['openid', 'email', 'profile'],
}
