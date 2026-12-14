import { Outlet, useLoaderData } from 'react-router'
import { ParallaxProvider } from 'react-scroll-parallax'
import { AuthenticityTokenProvider } from 'remix-utils/csrf/react'
import { type Route } from './+types/root.ts'
import { type loader } from './__root.server.tsx'
import { GeneralErrorBoundary } from './components/error-boundary.tsx'
import FooterBasic from './components/organisms/Footer/FooterBasic.tsx'
import HeaderWithSearch from './components/organisms/HeaderWithSearch/index.tsx'
import TrendingTicker from './components/organisms/TrendingTicker.tsx'
import Document from './components/shared-layout/Document.tsx'
import { useToast } from './components/toaster.tsx'
import { EpicToaster } from './components/ui/sonner.tsx'
import { useNonce } from './utils/nonce-provider.ts'
import rootLinkElements from './utils/providers/rootLinkElements.ts'

export const links: Route.LinksFunction = () => {
	return rootLinkElements
}
export { meta } from './__root.client.tsx'
export { headers, loader } from './__root.server.tsx'

export default function App() {
	const data = useLoaderData<typeof loader | null>()
	const nonce = useNonce()
	useToast(data?.toast)

	return (
		<AuthenticityTokenProvider token={data?.csrfToken ?? ''}>
			<ParallaxProvider>
				<Document
					nonce={nonce}
					honeyProps={data?.honeyProps}
					theme={
						data?.requestInfo.userPrefs.theme ??
						data?.requestInfo.hints.theme ??
						'dark'
					}
				>
					<div className="flex min-h-screen flex-col justify-between">
						<div className="sticky top-0 z-50">
							<TrendingTicker articles={data?.trending ?? []} />
							<HeaderWithSearch />
						</div>
						<div className="flex-1">
							<Outlet />
						</div>
						<FooterBasic
							companyName="Transformers.Games"
							theme={data?.requestInfo.userPrefs.theme}
						/>
					</div>
					<EpicToaster theme={data?.requestInfo.userPrefs.theme ?? 'dark'} />
				</Document>
			</ParallaxProvider>
		</AuthenticityTokenProvider>
	)
}

export const ErrorBoundary = GeneralErrorBoundary
