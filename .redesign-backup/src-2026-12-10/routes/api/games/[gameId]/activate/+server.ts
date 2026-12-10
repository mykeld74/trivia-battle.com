import { db } from '$lib/db'
import { env } from '$env/dynamic/private'
import { games } from '$lib/schema'
import { eq } from 'drizzle-orm'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ params, request }) => {
	const internalSecret = request.headers.get('x-partykit-secret')
	if (!env.PARTYKIT_INTERNAL_SECRET || internalSecret !== env.PARTYKIT_INTERNAL_SECRET) {
		return json({ error: 'Forbidden' }, { status: 403 })
	}

	await db
		.update(games)
		.set({ status: 'active', startedAt: new Date() })
		.where(eq(games.id, params.gameId))

	return json({ ok: true })
}
