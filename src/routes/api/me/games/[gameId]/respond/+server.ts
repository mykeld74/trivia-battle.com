import { error, json } from '@sveltejs/kit'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { gameInvites } from '$lib/schema'
import type { RequestHandler } from './$types'

const bodySchema = z.object({ accept: z.boolean() })

/** Accept or decline a pending game invitation. Accepting also happens by joining the game. */
export const POST: RequestHandler = async ({ params, request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) throw error(401, 'Sign in again')
	const parsed = bodySchema.safeParse(await request.json().catch(() => null))
	if (!parsed.success) throw error(400, 'Bad request')

	await db
		.update(gameInvites)
		.set({ status: parsed.data.accept ? 'accepted' : 'declined' })
		.where(
			and(
				eq(gameInvites.gameId, params.gameId),
				eq(gameInvites.userId, session.user.id),
				eq(gameInvites.status, 'pending')
			)
		)
	return json({ ok: true })
}
