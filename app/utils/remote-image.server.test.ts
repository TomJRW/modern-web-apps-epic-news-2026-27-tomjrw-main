import http from 'node:http'
import { type AddressInfo } from 'node:net'
import { expect, test } from 'vitest'
import {
	checkRemoteImageUrl,
	fetchRemoteImage,
	isPrivateAddress,
	RemoteImageError,
} from './remote-image.server.ts'

test.each([
	'127.0.0.1',
	'10.1.2.3',
	'172.16.0.5',
	'172.31.255.255',
	'192.168.1.1',
	'169.254.169.254', // cloud metadata
	'100.64.0.1',
	'0.0.0.0',
	'224.0.0.1',
	'::1',
	'::',
	'fd12:3456::1',
	'fe80::1',
	'::ffff:127.0.0.1',
	'not-an-ip',
])('%s is treated as a private address', (address) => {
	expect(isPrivateAddress(address)).toBe(true)
})

test.each(['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111'])(
	'%s is a public address',
	(address) => {
		expect(isPrivateAddress(address)).toBe(false)
	},
)

test.each([
	['a word, not a link', 'not a url'],
	['a non-web scheme', 'ftp://example.com/a.png'],
	['a file link', 'file:///etc/passwd'],
	['login details', 'https://user:pass@example.com/a.png'],
	['an odd port', 'https://example.com:8080/a.png'],
	['localhost', 'http://localhost/a.png'],
	['a loopback address', 'http://127.0.0.1/a.png'],
	['the cloud metadata address', 'http://169.254.169.254/latest/meta-data'],
	['an IPv6 loopback', 'http://[::1]/a.png'],
])('refuses %s before making any request', (_name, link) => {
	expect(() => checkRemoteImageUrl(link)).toThrow(RemoteImageError)
})

test('accepts a normal https image link', () => {
	expect(checkRemoteImageUrl('https://example.com/pic.png').hostname).toBe(
		'example.com',
	)
})

test('will not download from a server on this machine', async () => {
	const server = http.createServer((_req, res) => {
		res.writeHead(200, { 'content-type': 'image/png' })
		res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
	})
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
	const { port } = server.address() as AddressInfo
	try {
		// Port is not 80/443, and the address is loopback: refused either way.
		await expect(
			fetchRemoteImage(`http://127.0.0.1:${port}/a.png`, 3_000_000),
		).rejects.toThrow(RemoteImageError)
	} finally {
		server.close()
	}
})
