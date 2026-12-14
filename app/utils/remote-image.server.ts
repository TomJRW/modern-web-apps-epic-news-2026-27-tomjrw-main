import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'

/**
 * Lets an editor attach an image by link. The server downloads it once and
 * stores its own copy (like an upload), so articles never hot-link to someone
 * else's server. Because the server makes the request on a user's behalf, it
 * is locked down so it can't be used to reach private services (SSRF):
 *  - only http/https on the normal ports, no login details in the URL
 *  - the address is checked when the connection is made, and every redirect
 *    is checked again (at most 3)
 *  - addresses on private, loopback, link-local and similar ranges are refused
 *  - the answer must be a real image type and no bigger than the upload limit
 *  - 8-second time limit
 */

export const IMAGE_TYPES: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/gif': 'gif',
	'image/webp': 'webp',
	'image/avif': 'avif',
}

export class RemoteImageError extends Error {}

/** True for any address a public website should never be fetched from. */
export function isPrivateAddress(address: string): boolean {
	const family = net.isIP(address)
	if (family === 4) {
		const [a = 0, b = 0, c = 0] = address.split('.').map(Number)
		return (
			a === 0 ||
			a === 10 ||
			a === 127 ||
			(a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
			(a === 169 && b === 254) || // link-local, cloud metadata
			(a === 172 && b >= 16 && b <= 31) ||
			(a === 192 && b === 0 && c === 0) ||
			(a === 192 && b === 168) ||
			(a === 198 && (b === 18 || b === 19)) ||
			a >= 224 // multicast and reserved
		)
	}
	if (family === 6) {
		const lower = address.toLowerCase()
		const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
		if (mapped?.[1]) return isPrivateAddress(mapped[1])
		return (
			lower === '::' ||
			lower === '::1' ||
			lower.startsWith('fc') ||
			lower.startsWith('fd') || // unique local
			/^fe[89ab]/.test(lower) || // link-local
			lower.startsWith('ff') // multicast
		)
	}
	return true // not an IP address at all: refuse
}

/** Checks the URL text itself, before any network call. */
export function checkRemoteImageUrl(raw: string): URL {
	let url: URL
	try {
		url = new URL(raw)
	} catch {
		throw new RemoteImageError('That is not a valid link')
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') {
		throw new RemoteImageError(
			'Image links must start with http:// or https://',
		)
	}
	if (url.username || url.password) {
		throw new RemoteImageError('Image links cannot contain a login')
	}
	const port = url.port || (url.protocol === 'https:' ? '443' : '80')
	if (port !== '80' && port !== '443') {
		throw new RemoteImageError('Image links must use the normal web ports')
	}
	const host = url.hostname.replace(/^\[|\]$/g, '')
	if (host === 'localhost' || host.endsWith('.localhost')) {
		throw new RemoteImageError('That address is not allowed')
	}
	if (net.isIP(host) && isPrivateAddress(host)) {
		throw new RemoteImageError('That address is not allowed')
	}
	return url
}

// Used as the connection's DNS lookup, so the address that is checked is the
// address that is connected to (no gap for DNS tricks).
const safeLookup: net.LookupFunction = (hostname, options, callback) => {
	dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
		if (error) return callback(error, '', 4)
		const list = addresses as dns.LookupAddress[]
		if (list.length === 0 || list.some((a) => isPrivateAddress(a.address))) {
			return callback(
				new RemoteImageError('That address is not allowed'),
				'',
				4,
			)
		}
		if (options.all) {
			return callback(null, list)
		}
		const first = list[0]!
		return callback(null, first.address, first.family)
	})
}

function request(url: URL, maxBytes: number) {
	return new Promise<{
		status: number
		location?: string
		type?: string
		body: Buffer
	}>((resolve, reject) => {
		const client = url.protocol === 'https:' ? https : http
		const req = client.request(
			url,
			{
				method: 'GET',
				lookup: safeLookup,
				headers: {
					accept: 'image/*',
					'user-agent': 'Transformers.Games image import',
				},
				timeout: 8000,
			},
			(res) => {
				const status = res.statusCode ?? 0
				const location = res.headers.location
				const type = res.headers['content-type']
					?.split(';')[0]
					?.trim()
					.toLowerCase()
				if (status >= 300 && status < 400) {
					res.resume()
					return resolve({ status, location, body: Buffer.alloc(0) })
				}
				const declared = Number(res.headers['content-length'] ?? 0)
				if (declared > maxBytes) {
					req.destroy()
					return reject(
						new RemoteImageError('That image is too large (3 MB maximum)'),
					)
				}
				const chunks: Array<Buffer> = []
				let size = 0
				res.on('data', (chunk: Buffer) => {
					size += chunk.length
					if (size > maxBytes) {
						req.destroy()
						return reject(
							new RemoteImageError('That image is too large (3 MB maximum)'),
						)
					}
					chunks.push(chunk)
				})
				res.on('end', () =>
					resolve({ status, type, body: Buffer.concat(chunks) }),
				)
				res.on('error', reject)
			},
		)
		req.on('timeout', () => {
			req.destroy()
			reject(new RemoteImageError('That image took too long to download'))
		})
		req.on('error', (error) =>
			reject(
				error instanceof RemoteImageError
					? error
					: new RemoteImageError('That image could not be downloaded'),
			),
		)
		req.end()
	})
}

/** The first bytes must really look like the image type the server claims. */
function looksLikeImage(type: string, body: Buffer) {
	const starts = (...bytes: Array<number>) =>
		bytes.every((b, i) => body[i] === b)
	switch (type) {
		case 'image/jpeg':
			return starts(0xff, 0xd8, 0xff)
		case 'image/png':
			return starts(0x89, 0x50, 0x4e, 0x47)
		case 'image/gif':
			return starts(0x47, 0x49, 0x46, 0x38)
		case 'image/webp':
			return (
				body.subarray(0, 4).toString() === 'RIFF' &&
				body.subarray(8, 12).toString() === 'WEBP'
			)
		case 'image/avif':
			return body.subarray(4, 8).toString() === 'ftyp'
		default:
			return false
	}
}

/** Downloads an image link and returns it as a File, or throws RemoteImageError. */
export async function fetchRemoteImage(
	raw: string,
	maxBytes: number,
): Promise<File> {
	let url = checkRemoteImageUrl(raw)
	for (let redirects = 0; redirects <= 3; redirects++) {
		const res = await request(url, maxBytes)
		if (res.status >= 300 && res.status < 400) {
			if (!res.location)
				throw new RemoteImageError('That link redirects nowhere')
			url = checkRemoteImageUrl(new URL(res.location, url).toString())
			continue
		}
		if (res.status !== 200) {
			throw new RemoteImageError('That image could not be downloaded')
		}
		const extension = res.type ? IMAGE_TYPES[res.type] : undefined
		if (!extension || !res.type) {
			throw new RemoteImageError(
				'That link is not a JPG, PNG, GIF, WebP or AVIF image',
			)
		}
		if (res.body.length === 0) throw new RemoteImageError('That image is empty')
		if (!looksLikeImage(res.type, res.body)) {
			throw new RemoteImageError('That link is not a real image')
		}
		return new File([new Uint8Array(res.body)], `linked-image.${extension}`, {
			type: res.type,
		})
	}
	throw new RemoteImageError('That link redirects too many times')
}
