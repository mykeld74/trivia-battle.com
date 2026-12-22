import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { formatDate, type LeaderboardRow, type PeriodSummary } from '$lib/leaderboard'

export type Season = {
	id: string
	name: string
	startsAt: Date
	endsAt: Date | null
	isPublic: boolean
	gameCount: number
}

export type Period = PeriodSummary & {
	from: Date | null
	to: Date | null
}

const DAY_MS = 86_400_000

function startOfWeek(now: Date): Date {
	const day = (now.getUTCDay() + 6) % 7 // Monday = 0
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day))
}

function rangeLabel(from: Date | null, to: Date | null): string {
	if (!from && !to) return 'Every game ever played'
	const start = from ? formatDate(from) : 'The beginning'
	if (!to) return `${start} – now`
	return `${start} – ${formatDate(new Date(to.getTime() - 1))}`
}

function toDate(value: unknown): Date | null {
	if (value === null || value === undefined) return null
	if (value instanceof Date) return value
	// Accepts ISO strings and Postgres text such as '2026-12-10 14:13:35.68' or '…+00'
	let text = String(value).trim().replace(' ', 'T')
	if (/[+-]\d\d$/.test(text)) text += ':00'
	else if (!/(Z|[+-]\d\d:?\d\d)$/i.test(text)) text += 'Z'
	const date = new Date(text)
	return Number.isNaN(date.getTime()) ? null : date
}

export function presetPeriods(now = new Date()): Period[] {
	const presets: [string, string, Date | null][] = [
		['week', 'This week', startOfWeek(now)],
		['month', 'This month', new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))],
		['year', 'This year', new Date(Date.UTC(now.getUTCFullYear(), 0, 1))],
		['all', 'All time', null]
	]
	return presets.map(([key, label, from]) => ({
		key,
		label,
		kind: 'preset',
		from,
		to: null,
		rangeLabel: rangeLabel(from, null)
	}))
}

export function seasonPeriod(season: Season, now = new Date()): Period {
	const isCurrent = season.startsAt <= now && (!season.endsAt || season.endsAt > now)
	return {
		key: `season-${season.id}`,
		label: season.name,
		kind: 'season',
		from: season.startsAt,
		to: season.endsAt,
		rangeLabel: rangeLabel(season.startsAt, season.endsAt),
		isHidden: !season.isPublic,
		isCurrent
	}
}

/** yyyy-mm-dd → Date at 00:00 UTC, or null when blank/invalid. */
export function parseDay(value: string | null | undefined): Date | null {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
	const date = new Date(`${value}T00:00:00Z`)
	return Number.isNaN(date.getTime()) ? null : date
}

/** Custom range; `toDay` is inclusive, so the exclusive bound is the next midnight. */
export function customPeriod(fromDay: string | null, toDay: string | null): Period | null {
	const from = parseDay(fromDay)
	const toStart = parseDay(toDay)
	if (!from && !toStart) return null
	const to = toStart ? new Date(toStart.getTime() + DAY_MS) : null
	return {
		key: 'custom',
		label: 'Custom range',
		kind: 'custom',
		from,
		to,
		rangeLabel: rangeLabel(from, to)
	}
}

/** Picks the requested period, falling back to the current season, then all time. */
export function resolvePeriod(key: string | null, periods: Period[]): Period {
	return (
		periods.find((period) => period.key === key) ??
		periods.find((period) => period.kind === 'season' && period.isCurrent && !period.isHidden) ??
		periods.find((period) => period.key === 'all')!
	)
}

export async function listSeasons(orgId: string, includeHidden: boolean): Promise<Season[]> {
	const result = await db.execute(sql`
		SELECT s.id, s.name, s.is_public,
			-- stored as UTC: return ISO strings so the driver never guesses the zone
			to_char(s.starts_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS starts_at,
			to_char(s.ends_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS ends_at,
			(SELECT COUNT(*)::int FROM games g
				WHERE g.org_id = s.org_id AND g.status = 'finished'
					AND g.ended_at >= s.starts_at
					AND (s.ends_at IS NULL OR g.ended_at < s.ends_at)) AS game_count
		FROM seasons s
		WHERE s.org_id = ${orgId} ${includeHidden ? sql`` : sql`AND s.is_public = true`}
		ORDER BY s.starts_at DESC
	`)
	return result.rows.map((row) => ({
		id: String(row.id),
		name: String(row.name),
		startsAt: toDate(row.starts_at)!,
		endsAt: toDate(row.ends_at),
		isPublic: Boolean(row.is_public),
		gameCount: Number(row.game_count) || 0
	}))
}

function rangeFilter(from: Date | null, to: Date | null) {
	const fromSql = from
		? sql`AND g.ended_at >= ${from.toISOString()}::timestamptz AT TIME ZONE 'UTC'`
		: sql``
	const toSql = to
		? sql`AND g.ended_at < ${to.toISOString()}::timestamptz AT TIME ZONE 'UTC'`
		: sql``
	return sql`${fromSql} ${toSql}`
}

export async function getLeaderboard(orgId: string, period: Period): Promise<LeaderboardRow[]> {
	const result = await db.execute(sql`
		SELECT gp.user_id,
			COALESCE(NULLIF(TRIM(u.name), ''), u.email, 'Unknown player') AS display_name,
			COUNT(*)::int AS games_played,
			COALESCE(SUM(gp.score), 0)::int AS total_score,
			SUM(gp.correct_answers)::int AS correct_answers,
			COALESCE(SUM(CASE WHEN gp.correct_answers IS NOT NULL THEN g.total_questions END), 0)::int
				AS questions_tracked
		FROM game_players gp
		INNER JOIN games g ON g.id = gp.game_id
		LEFT JOIN "user" u ON u.id = gp.user_id
		WHERE g.org_id = ${orgId}
			AND g.status = 'finished'
			AND gp.connection_status IS DISTINCT FROM 'invited'
			${rangeFilter(period.from, period.to)}
		GROUP BY gp.user_id, u.name, u.email
		ORDER BY total_score DESC, games_played ASC, display_name ASC
		LIMIT 100
	`)
	return result.rows.map((row) => ({
		userId: String(row.user_id),
		displayName: String(row.display_name),
		gamesPlayed: Number(row.games_played) || 0,
		totalScore: Number(row.total_score) || 0,
		correctAnswers: row.correct_answers === null ? null : Number(row.correct_answers),
		questionsTracked: Number(row.questions_tracked) || 0
	}))
}

export async function countGames(orgId: string, period: Period): Promise<number> {
	const result = await db.execute(sql`
		SELECT COUNT(*)::int AS count FROM games g
		WHERE g.org_id = ${orgId} AND g.status = 'finished' ${rangeFilter(period.from, period.to)}
	`)
	return Number(result.rows[0]?.count) || 0
}

/** How many of the period's games used speed scoring, so the totals can be read fairly. */
export async function countSpeedGames(orgId: string, period: Period): Promise<number> {
	const result = await db.execute(sql`
		SELECT COUNT(*)::int AS count FROM games g
		WHERE g.org_id = ${orgId} AND g.status = 'finished' AND g.speed_scoring
			${rangeFilter(period.from, period.to)}
	`)
	return Number(result.rows[0]?.count) || 0
}
