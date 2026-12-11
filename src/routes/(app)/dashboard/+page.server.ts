import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { redirect } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw redirect(302, '/login')
	}

	const stats = await db.execute(sql`
		SELECT ls.org_id, o.name AS org_name, o.slug AS org_slug, ls.games_played, ls.total_score, ls.questions_correct, m.role
		FROM leaderboard_snapshots ls
		INNER JOIN organization o ON o.id = ls.org_id
		INNER JOIN member m ON m.organization_id = o.id AND m.user_id = ls.user_id AND m.suspended = false
		WHERE ls.user_id = ${session.user.id}
		ORDER BY ls.total_score DESC
	`)

	return { stats: stats.rows, user: session.user }
}
