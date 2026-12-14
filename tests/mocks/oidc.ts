import { HttpResponse, passthrough, http, type HttpHandler } from 'msw'
import {
	googleConfig,
	microsoftConfig,
	type OIDCConfig,
} from '#app/utils/providers/oidc.server.ts'

// Local stand-ins for the Google and Microsoft sign-in APIs, used whenever
// the matching *_CLIENT_ID env var starts with "MOCK_" (the default in
// .env.example). Google's mock confirms its email like the real one does; the
// Microsoft mock leaves email_verified out, like Microsoft's real endpoint. Each provider hands back one fixed demo person so the
// "sign in with ..." flow can be exercised end to end without real OAuth apps.
const mockPeople: Record<
	string,
	{
		sub: string
		email: string
		email_verified?: boolean
		name: string
		preferred_username: string
	}
> = {
	google: {
		sub: 'mock-google-1001',
		email: 'gia.google@example.com',
		email_verified: true,
		name: 'Gia Google',
		preferred_username: 'gia_google',
	},
	microsoft: {
		sub: 'mock-microsoft-2002',
		email: 'miles.microsoft@example.com',
		name: 'Miles Microsoft',
		preferred_username: 'miles_microsoft',
	},
}

function handlersFor(config: OIDCConfig): Array<HttpHandler> {
	const isMocked = () =>
		process.env[`${config.envPrefix}_CLIENT_ID`]?.startsWith('MOCK_') ||
		process.env.NODE_ENV === 'test'
	const token = `mock_${config.name}_access_token`
	return [
		http.post(config.tokenEndpoint, async () => {
			if (!isMocked()) return passthrough()
			return HttpResponse.json({ access_token: token, token_type: 'Bearer' })
		}),
		http.get(config.userInfoEndpoint, async ({ request }) => {
			if (!isMocked()) return passthrough()
			if (request.headers.get('authorization') !== `Bearer ${token}`) {
				return new HttpResponse('Unauthorized', { status: 401 })
			}
			return HttpResponse.json(mockPeople[config.name])
		}),
	]
}

export const handlers: Array<HttpHandler> = [
	...handlersFor(googleConfig),
	...handlersFor(microsoftConfig),
]
