import { auth } from '$lib/auth'
import { withRequestDb } from '$lib/db'
import { secureRedirect, STRICT_TRANSPORT_SECURITY } from '$lib/server/https'
import { emailLimitKey, tooManyRequests, withinLimit } from '$lib/server/rate-limit'
import { svelteKitHandler } from 'better-auth/svelte-kit'
import { building } from '$app/environment'
import { env } from '$env/dynamic/private'
import type { Handle } from '@sveltejs/kit'

export const handle: Handle = async ({ event, resolve }) => {
	// On the live site (HTTPS_ONLY in wrangler.jsonc), http:// visits go to https:// before anything else.
	const httpsOnly = env.HTTPS_ONLY === 'true'
	const redirect = httpsOnly ? secureRedirect(event.request) : null
	if (redirect) return redirect

	const emailKey = emailLimitKey(event.request, event.url)
	if (emailKey && !(await withinLimit(event.platform?.env.EMAIL_LIMITER, emailKey))) {
		return tooManyRequests('Too many attempts. Wait a minute and try again.')
	}

	// Every request gets its own database connection, closed once the response is ready.
	const ctx = event.platform?.ctx
	const response = await withRequestDb(
		() => svelteKitHandler({ event, resolve, auth, building }),
		ctx ? (promise) => ctx.waitUntil(promise) : undefined
	)
	if (httpsOnly && event.url.protocol === 'https:') {
		try {
			response.headers.set('strict-transport-security', STRICT_TRANSPORT_SECURITY)
		} catch {
			// A response with read-only headers (e.g. one passed through from fetch) keeps them as is.
		}
	}
	return response
}
