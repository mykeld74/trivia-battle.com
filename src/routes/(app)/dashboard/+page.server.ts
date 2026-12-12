import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { openGamesFor } from '$lib/server/game-lobby'
import { redirect } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw redirect(302, '/login')
	}

	const stats = await db.execute(sql`
		SELECT o.id AS org_id, o.name AS org_name, o.slug AS org_slug, m.role,
			COALESCE(ls.games_played, 0) AS games_played,
			COALESCE(ls.total_score, 0) AS total_score,
			COALESCE(ls.questions_correct, 0) AS questions_correct
		FROM member m
		INNER JOIN organization o ON o.id = m.organization_id
		LEFT JOIN leaderboard_snapshots ls ON ls.org_id = o.id AND ls.user_id = m.user_id
		WHERE m.user_id = ${session.user.id} AND m.suspended = false
		ORDER BY total_score DESC, o.name
	`)

	return { stats: stats.rows, user: session.user, openGames: await openGamesFor(session.user.id) }
}
