import { json } from '@sveltejs/kit'
import { auth } from '$lib/auth'
import { openGamesFor, touchPresence } from '$lib/server/game-lobby'
import type { RequestHandler } from './$types'

/** Polled by the signed-in app: marks the person as present and lists their open games. */
export const GET: RequestHandler = async ({ request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) return json({ games: [] }, { status: 401 })
	await touchPresence(session.user.id)
	return json(
		{ games: await openGamesFor(session.user.id) },
		{ headers: { 'cache-control': 'no-store' } }
	)
}
