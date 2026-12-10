import { auth } from '$lib/auth'
import { withRequestDb } from '$lib/db'
import { svelteKitHandler } from 'better-auth/svelte-kit'
import { building } from '$app/environment'
import type { Handle } from '@sveltejs/kit'

export const handle: Handle = async ({ event, resolve }) => {
	// Every request gets its own database connection, closed once the response is ready.
	const ctx = event.platform?.ctx
	return withRequestDb(
		() => svelteKitHandler({ event, resolve, auth, building }),
		ctx ? (promise) => ctx.waitUntil(promise) : undefined
	)
}
