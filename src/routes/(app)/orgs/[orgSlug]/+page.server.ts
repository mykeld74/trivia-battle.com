import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { canManageScores, requireOrgMember } from '$lib/server/org-access'
import {
	countGames,
	getLeaderboard,
	listSeasons,
	presetPeriods,
	resolvePeriod,
	seasonPeriod,
	type Period
} from '$lib/server/leaderboard'
import type { PeriodSummary } from '$lib/leaderboard'
import type { PageServerLoad } from './$types'

function summary({ key, label, kind, rangeLabel, isHidden, isCurrent }: Period): PeriodSummary {
	return { key, label, kind, rangeLabel, isHidden, isCurrent }
}

export const load: PageServerLoad = async ({ params, request, url }) => {
	const { session, org } = await requireOrgMember(request, params.orgSlug)
	const canManage = canManageScores(org.role)

	const now = new Date()
	const seasons = await listSeasons(org.id, canManage)
	const seasonPeriods = seasons.map((season) => seasonPeriod(season, now))
	const presets = presetPeriods(now)
	const period = resolvePeriod(url.searchParams.get('period'), [...seasonPeriods, ...presets])

	const [leaderboard, gameCount, recentGamesResult] = await Promise.all([
		getLeaderboard(org.id, period),
		countGames(org.id, period),
		db.execute(sql`
			SELECT g.id, to_char(g.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at, g.status, g.category, COUNT(gp.id)::int AS player_count
			FROM games g
			LEFT JOIN game_players gp ON gp.game_id = g.id
			WHERE g.org_id = ${org.id}
			GROUP BY g.id
			ORDER BY g.created_at DESC
			LIMIT 10
		`)
	])

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		canManage,
		period: summary(period),
		seasonPeriods: seasonPeriods.map(summary),
		presetPeriods: presets.map(summary),
		leaderboard,
		gameCount,
		recentGames: recentGamesResult.rows as {
			id: string
			created_at: string
			status: string
			category: string | null
			player_count: number
		}[],
		currentUserId: session.user.id
	}
}
