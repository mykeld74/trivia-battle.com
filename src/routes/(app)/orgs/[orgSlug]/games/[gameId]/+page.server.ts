import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { gamePlayers, games } from '$lib/schema'
import { eq, sql } from 'drizzle-orm'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw error(401, 'Unauthorized')
	}

	const orgResult = await db.execute(sql`
		SELECT o.id, o.name, o.slug, m.role
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id} AND m.suspended = false
		LIMIT 1
	`)
	const org = orgResult.rows[0] as
		| { id: string; name: string; slug: string; role: string }
		| undefined
	if (!org) {
		throw error(403, 'Forbidden')
	}

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game || game.orgId !== org.id) {
		throw error(404, 'Game not found')
	}

	const enrolled = await db.query.gamePlayers.findFirst({
		where: sql`${gamePlayers.gameId} = ${params.gameId} AND ${gamePlayers.userId} = ${session.user.id}`
	})
	if (!enrolled) {
		throw error(403, 'You are not invited to this game')
	}

	const players = await db
		.select({
			userId: gamePlayers.userId,
			score: gamePlayers.score,
			connectionStatus: gamePlayers.connectionStatus
		})
		.from(gamePlayers)
		.where(eq(gamePlayers.gameId, params.gameId))

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		game,
		players,
		currentUser: session.user,
		isHost: game.hostUserId === session.user.id,
		canManage: org.role === 'owner' || org.role === 'admin'
	}
}
