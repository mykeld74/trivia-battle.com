import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw error(401, 'Unauthorized')
	}

	const orgResult = await db.execute(sql`
		SELECT o.id, o.name, o.slug
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id}
		LIMIT 1
	`)

	const org = orgResult.rows[0] as { id: string; name: string; slug: string } | undefined
	if (!org) {
		throw error(404, 'Organization not found')
	}

	const leaderboardResult = await db.execute(sql`
		SELECT *
		FROM leaderboard_snapshots
		WHERE org_id = ${org.id}
		ORDER BY total_score DESC
		LIMIT 50
	`)

	const recentGamesResult = await db.execute(sql`
		SELECT g.id, g.created_at, g.category, COUNT(gp.id)::int AS player_count
		FROM games g
		LEFT JOIN game_players gp ON gp.game_id = g.id
		WHERE g.org_id = ${org.id}
		GROUP BY g.id
		ORDER BY g.created_at DESC
		LIMIT 10
	`)

	return {
		org,
		leaderboard: leaderboardResult.rows,
		recentGames: recentGamesResult.rows,
		currentUserId: session.user.id
	}
}
