import { db } from '$lib/db'
import { env } from '$env/dynamic/private'
import { games } from '$lib/schema'
import { resetGameData } from '$lib/server/reset-game'
import { eq } from 'drizzle-orm'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ params, request }) => {
	const internalSecret = request.headers.get('x-partykit-secret')
	if (!env.PARTYKIT_INTERNAL_SECRET || internalSecret !== env.PARTYKIT_INTERNAL_SECRET) {
		return json({ error: 'Forbidden' }, { status: 403 })
	}

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game) return json({ error: 'Game not found' }, { status: 404 })
	if (game.status === 'cancelled')
		return json({ error: 'This game was cancelled' }, { status: 410 })

	if (!(await resetGameData(game))) {
		return json({ error: 'This game has already finished' }, { status: 409 })
	}
	return json({ ok: true })
}
