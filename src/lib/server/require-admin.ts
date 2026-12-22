import { error } from '@sveltejs/kit'
import { auth } from '$lib/auth'
import { isAdmin } from './admin'

/**
 * For every admin load and action. A layout's check is not enough: SvelteKit lets a request run a
 * page's load without its layouts, and form actions never run them.
 */
export async function requireAdmin(headers: Headers) {
	const session = await auth.api.getSession({ headers })
	if (!session || !isAdmin(session.user) || !session.user.emailVerified) {
		throw error(404, 'Not found')
	}
	return session
}
