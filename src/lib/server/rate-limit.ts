/**
 * Cloudflare rate limiting (wrangler.jsonc "ratelimits"). Limits are counted per Cloudflare
 * location, so they stop floods rather than enforcing an exact count. Without the binding
 * (plain `vite dev`) everything is allowed.
 */
export async function withinLimit(limiter: RateLimit | undefined, key: string): Promise<boolean> {
	if (!limiter) return true
	const { success } = await limiter.limit({ key })
	return success
}

/** Auth endpoints that send an email, so each request can use up Resend's free quota. */
const EMAIL_SENDING_PATHS = new Set([
	'/api/auth/sign-up/email',
	'/api/auth/request-password-reset',
	'/api/auth/send-verification-email'
])

export function emailLimitKey(request: Request, url: URL): string | null {
	if (request.method !== 'POST' || !EMAIL_SENDING_PATHS.has(url.pathname)) return null
	const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
	return `${url.pathname}:${ip}`
}

/** Sign-in guesses and group invitations (which send email), per IP address. */
export function guardedLimit(
	request: Request,
	url: URL
): { binding: 'LOGIN_LIMITER' | 'INVITE_LIMITER'; key: string } | null {
	if (request.method !== 'POST') return null
	const binding =
		url.pathname === '/api/auth/sign-in/email'
			? 'LOGIN_LIMITER'
			: url.pathname === '/api/auth/organization/invite-member'
				? 'INVITE_LIMITER'
				: null
	if (!binding) return null
	return { binding, key: request.headers.get('cf-connecting-ip') ?? 'unknown' }
}

export function tooManyRequests(message: string): Response {
	return new Response(JSON.stringify({ code: 'TOO_MANY_REQUESTS', message }), {
		status: 429,
		headers: { 'content-type': 'application/json', 'retry-after': '60' }
	})
}
