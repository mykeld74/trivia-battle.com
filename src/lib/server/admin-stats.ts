import { sql, type SQL } from 'drizzle-orm'
import { db } from '$lib/db'
import { ownerPlan } from './owner-plan'

/** Timestamps go out as ISO strings so the driver never guesses the time zone. */
const iso = (column: string) => sql.raw(`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`)

export type AdminOverview = {
	users: number
	newUsers7d: number
	activeUsers7d: number
	activeUsers30d: number
	groups: number
	games7d: number
	games30d: number
	gamesAllTime: number
}

export async function getOverview(): Promise<AdminOverview> {
	const result = await db.execute(sql`
		SELECT
			(SELECT COUNT(*)::int FROM "user") AS users,
			(SELECT COUNT(*)::int FROM "user" WHERE created_at > now() - interval '7 days') AS new_users_7d,
			(SELECT COUNT(DISTINCT user_id)::int FROM session WHERE updated_at > now() - interval '7 days') AS active_7d,
			(SELECT COUNT(DISTINCT user_id)::int FROM session WHERE updated_at > now() - interval '30 days') AS active_30d,
			(SELECT COUNT(*)::int FROM organization) AS groups,
			(SELECT COUNT(*)::int FROM games WHERE status = 'finished' AND ended_at > now() - interval '7 days') AS games_7d,
			(SELECT COUNT(*)::int FROM games WHERE status = 'finished' AND ended_at > now() - interval '30 days') AS games_30d,
			(SELECT COUNT(*)::int FROM games WHERE status = 'finished') AS games_all
	`)
	const row = result.rows[0] as Record<string, number>
	return {
		users: row.users,
		newUsers7d: row.new_users_7d,
		activeUsers7d: row.active_7d,
		activeUsers30d: row.active_30d,
		groups: row.groups,
		games7d: row.games_7d,
		games30d: row.games_30d,
		gamesAllTime: row.games_all
	}
}

export type AdminUserRow = {
	id: string
	name: string
	email: string
	emailVerified: boolean
	role: string
	plan: string
	banned: boolean
	createdAt: string
	lastSeenAt: string | null
	groups: number
	gamesPlayed: number
	gamesPlayed30d: number
	gamesHosted: number
	signInMethods: string[]
}

export function listUsers(search = ''): Promise<AdminUserRow[]> {
	const pattern = `%${search.trim()}%`
	return listUsersWhere(
		search.trim() ? sql`(u.name ILIKE ${pattern} OR u.email ILIKE ${pattern})` : sql`true`
	)
}

async function listUsersWhere(filter: SQL): Promise<AdminUserRow[]> {
	const result = await db.execute(sql`
		SELECT u.id, u.name, u.email, u.email_verified, COALESCE(u.role, 'user') AS role, u.plan,
			COALESCE(u.banned, false) AS banned,
			${iso('u.created_at')} AS created_at,
			${iso('s.last_seen')} AS last_seen,
			(SELECT COUNT(*)::int FROM member m WHERE m.user_id = u.id) AS groups,
			(SELECT COUNT(*)::int FROM game_players gp INNER JOIN games g ON g.id = gp.game_id
				WHERE gp.user_id = u.id AND g.status = 'finished') AS games_played,
			(SELECT COUNT(*)::int FROM game_players gp INNER JOIN games g ON g.id = gp.game_id
				WHERE gp.user_id = u.id AND g.status = 'finished'
				AND g.ended_at > now() - interval '30 days') AS games_played_30d,
			(SELECT COUNT(*)::int FROM games g WHERE g.host_user_id = u.id) AS games_hosted,
			(SELECT COALESCE(array_agg(DISTINCT a.provider_id), '{}') FROM account a
				WHERE a.user_id = u.id) AS providers,
			(SELECT COUNT(*)::int FROM passkey p WHERE p.user_id = u.id) AS passkeys
		FROM "user" u
		LEFT JOIN LATERAL (SELECT MAX(updated_at) AS last_seen FROM session WHERE user_id = u.id) s ON true
		WHERE ${filter}
		ORDER BY s.last_seen DESC NULLS LAST, u.created_at DESC
		LIMIT 500
	`)
	return result.rows.map((row) => {
		const methods = (row.providers as string[]).map((id) => (id === 'credential' ? 'password' : id))
		if ((row.passkeys as number) > 0) methods.push('passkey')
		return {
			id: row.id as string,
			name: row.name as string,
			email: row.email as string,
			emailVerified: row.email_verified as boolean,
			role: row.role as string,
			plan: row.plan as string,
			banned: row.banned as boolean,
			createdAt: row.created_at as string,
			lastSeenAt: (row.last_seen as string | null) ?? null,
			groups: row.groups as number,
			gamesPlayed: row.games_played as number,
			gamesPlayed30d: row.games_played_30d as number,
			gamesHosted: row.games_hosted as number,
			signInMethods: methods
		}
	})
}

export type AdminGroupRow = {
	id: string
	name: string
	slug: string
	plan: string
	createdAt: string
	members: number
	owner: string | null
	games: number
	games30d: number
	lastGameAt: string | null
}

export async function listGroups(): Promise<AdminGroupRow[]> {
	const result = await db.execute(sql`
		SELECT o.id, o.name, o.slug, ${ownerPlan} AS plan, ${iso('o.created_at')} AS created_at,
			(SELECT COUNT(*)::int FROM member m WHERE m.organization_id = o.id) AS members,
			(SELECT COALESCE(NULLIF(TRIM(u.name), ''), u.email) FROM member m
				INNER JOIN "user" u ON u.id = m.user_id
				WHERE m.organization_id = o.id AND m.role = 'owner' LIMIT 1) AS owner,
			COALESCE(g.total, 0)::int AS games,
			COALESCE(g.recent, 0)::int AS games_30d,
			${iso('g.last_game')} AS last_game
		FROM organization o
		LEFT JOIN LATERAL (
			SELECT COUNT(*) AS total,
				COUNT(*) FILTER (WHERE ended_at > now() - interval '30 days') AS recent,
				MAX(ended_at) AS last_game
			FROM games WHERE org_id = o.id AND status = 'finished'
		) g ON true
		ORDER BY g.last_game DESC NULLS LAST, o.created_at DESC
	`)
	return result.rows.map((row) => ({
		id: row.id as string,
		name: row.name as string,
		slug: row.slug as string,
		plan: String(row.plan ?? 'free'),
		createdAt: row.created_at as string,
		members: row.members as number,
		owner: (row.owner as string | null) ?? null,
		games: row.games as number,
		games30d: row.games_30d as number,
		lastGameAt: (row.last_game as string | null) ?? null
	}))
}

/** Finished games per day for the last 30 days, oldest first, with empty days filled in. */
export async function gamesPerDay(): Promise<Array<{ day: string; games: number }>> {
	const result = await db.execute(sql`
		SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(g.id)::int AS games
		FROM generate_series(current_date - 29, current_date, interval '1 day') AS d(day)
		LEFT JOIN games g ON g.status = 'finished' AND g.ended_at::date = d.day::date
		GROUP BY d.day ORDER BY d.day
	`)
	return result.rows.map((row) => ({ day: row.day as string, games: row.games as number }))
}

export type AdminUserDetail = {
	user: AdminUserRow & { phone: string | null; image: string | null; banReason: string | null }
	memberships: Array<{ name: string; slug: string; role: string; joinedAt: string }>
	recentGames: Array<{ id: string; groupName: string; endedAt: string; score: number }>
	activeSessions: number
}

export async function getUserDetail(userId: string): Promise<AdminUserDetail | null> {
	const [rows, extra, memberships, recentGames] = await Promise.all([
		listUsersWhere(sql`u.id = ${userId}`),
		db.execute(sql`
			SELECT u.phone, u.image, u.ban_reason,
				(SELECT COUNT(*)::int FROM session s WHERE s.user_id = u.id AND s.expires_at > now()) AS sessions
			FROM "user" u WHERE u.id = ${userId}
		`),
		db.execute(sql`
			SELECT o.name, o.slug, m.role, ${iso('m.created_at')} AS joined_at
			FROM member m INNER JOIN organization o ON o.id = m.organization_id
			WHERE m.user_id = ${userId} ORDER BY m.created_at
		`),
		db.execute(sql`
			SELECT g.id, o.name AS group_name, ${iso('g.ended_at')} AS ended_at, gp.score
			FROM game_players gp
			INNER JOIN games g ON g.id = gp.game_id
			INNER JOIN organization o ON o.id = g.org_id
			WHERE gp.user_id = ${userId} AND g.status = 'finished'
			ORDER BY g.ended_at DESC LIMIT 10
		`)
	])
	const base = rows[0]
	const more = extra.rows[0]
	if (!base || !more) return null
	return {
		user: {
			...base,
			phone: (more.phone as string | null) ?? null,
			image: (more.image as string | null) ?? null,
			banReason: (more.ban_reason as string | null) ?? null
		},
		activeSessions: more.sessions as number,
		memberships: memberships.rows.map((row) => ({
			name: row.name as string,
			slug: row.slug as string,
			role: row.role as string,
			joinedAt: row.joined_at as string
		})),
		recentGames: recentGames.rows.map((row) => ({
			id: row.id as string,
			groupName: row.group_name as string,
			endedAt: row.ended_at as string,
			score: Number(row.score ?? 0)
		}))
	}
}
