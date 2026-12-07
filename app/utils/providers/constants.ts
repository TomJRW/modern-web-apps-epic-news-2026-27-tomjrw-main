export const MOCK_CODE_GITHUB = 'MOCK_CODE_GITHUB_KODY'

export const MOCK_CODE_GITHUB_HEADER = 'x-mock-code-github'

// Generic OIDC providers (Google, Microsoft) - see providers/oidc.server.ts.
export const MOCK_CODE_HEADER_PREFIX = 'x-mock-code-'
export const mockCodeFor = (providerName: string) =>
	`MOCK_CODE_${providerName.toUpperCase()}_DEMO`
