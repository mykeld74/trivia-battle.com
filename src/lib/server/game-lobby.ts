import { and, eq, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import type { OpenGame } from '$lib/open-games'
import { gameInvites, gamePlayers } from '$lib/schema'

/** Someone who polled in the last minute counts as signed in and around. */
export const ONLINE_WINDOW_SECONDS = 60
/** Games left in the lobby or half-played for longer than this are treated as abandoned. */
export const OPEN_GAME_HOURS = 6

/** Records that this person has the app open (at most one write every 20 seconds). */
export async function touchPresence(userId: string): Promise<void> {
	await db.execute(sql`
		INSERT INTO user_presence (user_id, seen_at) VALUES (${userId}, now())
		ON CONFLICT (user_id) DO UPDATE SET seen_at = now()
		WHERE user_presence.seen_at < now() - interval '20 seconds'
	`)
}

/** Games in this person's groups that are waiting or under way, newest first. */
export async function openGamesFor(userId: string): Promise<OpenGame[]> {
	const result = await db.execute(sql`
		SELECT g.id AS "gameId", o.slug AS "orgSlug", o.name AS "orgName", g.status,
			COALESCE(NULLIF(TRIM(h.name), ''), h.email) AS "hostName",
			COALESCE(NULLIF(TRIM(inv.name), ''), inv.email) AS "invitedBy"
		FROM games g
		INNER JOIN organization o ON o.id = g.org_id
		INNER JOIN member m ON m.organization_id = o.id AND m.user_id = ${userId} AND m.suspended = false
		INNER JOIN "user" h ON h.id = g.host_user_id
		LEFT JOIN game_invites gi ON gi.game_id = g.id AND gi.user_id = ${userId} AND gi.status = 'pending'
		LEFT JOIN "user" inv ON inv.id = gi.invited_by
		WHERE g.status IN ('lobby', 'active')
			AND g.created_at > now() - make_interval(hours => ${OPEN_GAME_HOURS})
		ORDER BY g.created_at DESC
	`)
	return result.rows as unknown as OpenGame[]
}

/** Puts a group member on the game's roster (once) and settles any invitation they had. */
export async function enrolPlayer(gameId: string, userId: string): Promise<void> {
	await db
		.insert(gamePlayers)
		.values({ gameId, userId, connectionStatus: 'invited' })
		.onConflictDoNothing()
	await db
		.update(gameInvites)
		.set({ status: 'accepted' })
		.where(
			and(
				eq(gameInvites.gameId, gameId),
				eq(gameInvites.userId, userId),
				eq(gameInvites.status, 'pending')
			)
		)
}
