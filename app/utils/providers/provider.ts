import { type Strategy } from 'remix-auth/strategy'
import { type Timings } from '../timing.server.ts'

// Define a user type for cleaner typing
export type ProviderUser = {
	id: string | number
	email: string
	username?: string
	name?: string
	imageUrl?: string
	/**
	 * True only when the provider has confirmed the user controls this email
	 * address. An existing account is only linked to a sign-in by email when
	 * this is true, so an unverified email can't be used to take over an account.
	 */
	emailVerified?: boolean
}

export interface AuthProvider {
	getAuthStrategy(): Strategy<ProviderUser, any> | null
	handleMockAction(request: Request): Promise<void>
	resolveConnectionData(
		providerId: string,
		options?: { timings?: Timings },
	): Promise<{
		displayName: string
		link?: string | null
	}>
}

export const normalizeEmail = (s: string) => s.toLowerCase()

export const normalizeUsername = (s: string) =>
	s.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()
