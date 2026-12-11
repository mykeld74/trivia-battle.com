/** Browsers remember for a year to use HTTPS only, on trivia-battle.com and its subdomains. */
export const STRICT_TRANSPORT_SECURITY = 'max-age=31536000; includeSubDomains'

/**
 * For a plain http:// request, the redirect to the same address on https://. GET and HEAD get a 301; other methods get a 308 so the browser repeats them as they were.
 */
export function secureRedirect(request: Request): Response | null {
	const url = new URL(request.url)
	if (url.protocol !== 'http:') return null
	url.protocol = 'https:'
	const status = request.method === 'GET' || request.method === 'HEAD' ? 301 : 308
	return new Response(null, { status, headers: { location: url.href } })
}
