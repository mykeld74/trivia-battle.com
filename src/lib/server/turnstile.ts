/**
 * Cloudflare Turnstile, the "are you a person" check. It's on only when both keys are set
 * (TURNSTILE_SITE_KEY and the TURNSTILE_SECRET_KEY secret), so local development works without.
 */
import { env } from '$env/dynamic/private'

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** The widget's public key, or null when the check is off. */
export function turnstileSiteKey(): string | null {
	return env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null
}

/** True when the check is off, or Cloudflare accepts the token. Each token works only once. */
export async function passedTurnstile(token: string, ip: string | null): Promise<boolean> {
	if (!turnstileSiteKey()) return true
	if (!token) return false
	const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token })
	if (ip) body.set('remoteip', ip)
	try {
		const response = await fetch(VERIFY_URL, { method: 'POST', body })
		const result = (await response.json()) as { success?: boolean }
		return result.success === true
	} catch (cause) {
		console.error('Checking Turnstile failed:', cause)
		return false
	}
}
