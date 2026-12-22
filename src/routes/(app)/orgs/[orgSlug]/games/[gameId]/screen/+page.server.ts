import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { games } from '$lib/schema'
import { eq, sql } from 'drizzle-orm'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

/** The big-screen view: the host or a group owner or admin only. It never enrols a player. */
export const load: PageServerLoad = async ({ params, request, url }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) throw error(401, 'Unauthorized')

	const result = await db.execute(sql`
		SELECT o.id, o.name, o.slug, m.role
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id} AND m.suspended = false
		LIMIT 1
	`)
	const org = result.rows[0] as { id: string; name: string; slug: string; role: string } | undefined
	if (!org) throw error(403, 'Forbidden')

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game || game.orgId !== org.id) throw error(404, 'Game not found')
	if (game.status === 'cancelled') throw error(410, 'This game was cancelled')

	const canManage = org.role === 'owner' || org.role === 'admin'
	if (!canManage && game.hostUserId !== session.user.id) {
		throw error(403, 'Only the host or a group admin can open the screen')
	}

	return {
		org: { name: org.name, slug: org.slug },
		game: {
			id: game.id,
			rounds: game.rounds ?? 1,
			questionsPerRound: game.questionsPerRound ?? game.totalQuestions,
			totalQuestions: game.totalQuestions,
			speedScoring: game.speedScoring
		},
		joinUrl: `${url.origin}/orgs/${org.slug}/games/${game.id}`
	}
}
