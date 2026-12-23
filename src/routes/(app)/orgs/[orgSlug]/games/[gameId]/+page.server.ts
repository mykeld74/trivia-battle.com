import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { gameInvites, gamePlayers, games, questionUsage } from '$lib/schema'
import { limitsFor } from '$lib/game-setup'
import { enrolPlayer, ONLINE_WINDOW_SECONDS } from '$lib/server/game-lobby'
import { ownerPlan } from '$lib/server/owner-plan'
import { and, eq, sql } from 'drizzle-orm'
import { error, fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export type InviteCandidate = {
	userId: string
	name: string
	online: boolean
	/** 'pending' | 'declined' | 'accepted' once invited, else null. */
	invite: string | null
}

async function requireMember(request: Request, orgSlug: string) {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) throw error(401, 'Unauthorized')
	const orgResult = await db.execute(sql`
		SELECT o.id, o.name, o.slug, ${ownerPlan} AS plan, m.role
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${orgSlug} AND m.user_id = ${session.user.id} AND m.suspended = false
		LIMIT 1
	`)
	const org = orgResult.rows[0] as
		| { id: string; name: string; slug: string; role: string; plan: string }
		| undefined
	if (!org) throw error(403, 'Forbidden')
	return { session, org }
}

export const load: PageServerLoad = async ({ params, request, depends }) => {
	depends('app:game-members')
	const { session, org } = await requireMember(request, params.orgSlug)

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game || game.orgId !== org.id) {
		throw error(404, 'Game not found')
	}
	if (game.status === 'cancelled') throw error(410, 'This game was cancelled')

	const isHost = game.hostUserId === session.user.id
	const canManage = org.role === 'owner' || org.role === 'admin'

	// Anyone in the group can take part; a finished game is only open to those who played.
	const roster = await db
		.select({
			userId: gamePlayers.userId,
			score: gamePlayers.score,
			connectionStatus: gamePlayers.connectionStatus
		})
		.from(gamePlayers)
		.where(eq(gamePlayers.gameId, params.gameId))
	if (!roster.some((player) => player.userId === session.user.id)) {
		if (game.status === 'finished') throw error(403, 'This game is over')
		const { maxPlayers } = limitsFor(org)
		if (roster.length >= maxPlayers) {
			throw error(
				403,
				`This game is full. This group's plan allows ${maxPlayers} players in a game.`
			)
		}
		await enrolPlayer(params.gameId, session.user.id)
		roster.push({ userId: session.user.id, score: 0, connectionStatus: 'invited' })
	}

	// Hosts and admins invite from a list of the group's members who are around right now.
	let candidates: InviteCandidate[] = []
	if ((isHost || canManage) && game.status !== 'finished') {
		const result = await db.execute(sql`
			SELECT u.id AS "userId", COALESCE(NULLIF(TRIM(u.name), ''), u.email) AS name,
				COALESCE(p.seen_at > now() - make_interval(secs => ${ONLINE_WINDOW_SECONDS}), false) AS online,
				gi.status AS invite
			FROM member m
			INNER JOIN "user" u ON u.id = m.user_id
			LEFT JOIN user_presence p ON p.user_id = u.id
			LEFT JOIN game_invites gi ON gi.game_id = ${params.gameId} AND gi.user_id = u.id
			WHERE m.organization_id = ${org.id} AND m.suspended = false AND u.id <> ${session.user.id}
			ORDER BY online DESC, name ASC
		`)
		candidates = result.rows as unknown as InviteCandidate[]
	}

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		game,
		players: roster,
		candidates,
		currentUser: session.user,
		isHost,
		canManage
	}
}

export const actions: Actions = {
	/** Ends a game nobody has started, so it stops counting as open and its questions can be used again. */
	cancel: async ({ request, params }) => {
		const { session, org } = await requireMember(request, params.orgSlug)
		const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
		if (!game || game.orgId !== org.id) throw error(404, 'Game not found')
		const isHost = game.hostUserId === session.user.id
		if (!isHost && org.role !== 'owner' && org.role !== 'admin') {
			throw error(403, 'Only the host or a group admin can cancel a game')
		}

		const cancelled = await db.transaction(async (tx) => {
			const claimed = await tx
				.update(games)
				.set({ status: 'cancelled', endedAt: new Date() })
				.where(and(eq(games.id, params.gameId), eq(games.status, 'lobby')))
				.returning({ id: games.id })
			if (claimed.length === 0) return false
			await tx.delete(questionUsage).where(eq(questionUsage.gameId, params.gameId))
			await tx.delete(gameInvites).where(eq(gameInvites.gameId, params.gameId))
			return true
		})
		if (!cancelled)
			return fail(400, { message: 'Only a game that hasn’t started can be cancelled.' })

		throw redirect(303, `/orgs/${org.slug}`)
	},
	invite: async ({ request, params }) => {
		const { session, org } = await requireMember(request, params.orgSlug)
		const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
		if (!game || game.orgId !== org.id) throw error(404, 'Game not found')
		const isHost = game.hostUserId === session.user.id
		if (!isHost && org.role !== 'owner' && org.role !== 'admin') {
			throw error(403, 'Only the host or a group admin can invite players')
		}
		if (game.status === 'finished') return fail(400, { message: 'This game is already over.' })

		const wanted = [...new Set((await request.formData()).getAll('userId').map(String))]
		if (wanted.length === 0) return fail(400, { message: 'Pick at least one player.' })

		// Only people who are signed in and around right now, and still in the group.
		const eligible = await db.execute(sql`
			SELECT u.id FROM member m
			INNER JOIN "user" u ON u.id = m.user_id
			INNER JOIN user_presence p ON p.user_id = u.id
			WHERE m.organization_id = ${org.id} AND m.suspended = false
				AND u.id IN (${sql.join(
					wanted.map((id) => sql`${id}`),
					sql`, `
				)})
				AND p.seen_at > now() - make_interval(secs => ${ONLINE_WINDOW_SECONDS})
		`)
		const ids = (eligible.rows as { id: string }[]).map((row) => row.id)
		if (ids.length === 0) return fail(400, { message: 'Those players aren’t signed in right now.' })

		await db
			.insert(gameInvites)
			.values(ids.map((userId) => ({ gameId: params.gameId, userId, invitedBy: session.user.id })))
			.onConflictDoUpdate({
				target: [gameInvites.gameId, gameInvites.userId],
				set: { status: 'pending', invitedBy: session.user.id, createdAt: new Date() }
			})
		return { invited: ids.length }
	}
}
