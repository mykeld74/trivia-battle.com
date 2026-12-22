import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { openGamesFor } from '$lib/server/game-lobby'
import { canManageScores, requireOrgMember } from '$lib/server/org-access'
import {
	countGames,
	countSpeedGames,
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

	const [openGames, leaderboard, gameCount, speedGameCount, recentGamesResult] = await Promise.all([
		openGamesFor(session.user.id),
		getLeaderboard(org.id, period),
		countGames(org.id, period),
		countSpeedGames(org.id, period),
		db.execute(sql`
			SELECT g.id, to_char(g.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at, g.status, g.category, g.speed_scoring, COUNT(gp.id)::int AS player_count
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
		openGames: openGames.filter((game) => game.orgSlug === org.slug),
		period: summary(period),
		seasonPeriods: seasonPeriods.map(summary),
		presetPeriods: presets.map(summary),
		leaderboard,
		gameCount,
		speedGameCount,
		recentGames: recentGamesResult.rows as {
			id: string
			created_at: string
			status: string
			category: string | null
			speed_scoring: boolean
			player_count: number
		}[],
		currentUserId: session.user.id
	}
}
