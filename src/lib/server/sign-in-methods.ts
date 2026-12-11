import { env } from '$env/dynamic/private'

/** Google sign-in turns on when its keys are set (wrangler secrets in production, .env locally). */
export function enabledSocialProviders() {
	return env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
		? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
		: {}
}

/** Which buttons the sign-in, register and profile pages show. */
export function signInMethods() {
	return { google: 'google' in enabledSocialProviders() }
}
