import { db } from '$lib/db'
import { env } from '$env/dynamic/private'
import { gamePlayers, games } from '$lib/schema'
import { limitsForOrgId } from '$lib/server/group-limits'
import { enrolPlayer } from '$lib/server/game-lobby'
import { getSessionUserByToken } from '$lib/server/session'
import { and, eq, sql } from 'drizzle-orm'
import { json } from '@sveltejs/kit'
import { z } from 'zod'
import type { RequestHandler } from './$types'

const bootstrapSchema = z.object({ token: z.string().min(1), screen: z.boolean().optional() })

export const POST: RequestHandler = async ({ params, request }) => {
	const internalSecret = request.headers.get('x-partykit-secret')
	if (!env.PARTYKIT_INTERNAL_SECRET || internalSecret !== env.PARTYKIT_INTERNAL_SECRET) {
		return json({ error: 'Forbidden' }, { status: 403 })
	}

	const body = await request.json().catch(() => null)
	const parsed = bootstrapSchema.safeParse(body)
	if (!parsed.success) {
		return json({ error: 'Invalid payload' }, { status: 400 })
	}

	const sessionUser = await getSessionUserByToken(parsed.data.token)
	if (!sessionUser) {
		return json({ error: 'Unauthorized' }, { status: 401 })
	}

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game) {
		return json({ error: 'Game not found' }, { status: 404 })
	}

	if (game.status === 'cancelled')
		return json({ error: 'This game was cancelled' }, { status: 410 })

	const membership = await db.execute(sql`
		SELECT role, suspended FROM member
		WHERE organization_id = ${game.orgId} AND user_id = ${sessionUser.userId}
		LIMIT 1
	`)
	if (membership.rows[0]?.suspended) {
		return json({ error: 'Suspended from this group' }, { status: 403 })
	}
	// Anyone in the group may play. Coming back to a game you were already in always works.
	if (!membership.rows[0]) {
		return json({ error: 'Not in this group' }, { status: 403 })
	}
	const role = String(membership.rows[0].role ?? '')

	// A screen only watches: the host or a group owner or admin may open one, and it never
	// joins the game as a player.
	if (parsed.data.screen) {
		const canManage = role === 'owner' || role === 'admin'
		if (!canManage && game.hostUserId !== sessionUser.userId) {
			return json({ error: 'Only the host or a group admin can open the screen' }, { status: 403 })
		}
		return json({
			userId: sessionUser.userId,
			displayName: sessionUser.displayName,
			isHost: game.hostUserId === sessionUser.userId,
			canManage,
			game: {
				id: game.id,
				orgId: game.orgId,
				hostUserId: game.hostUserId,
				timerSeconds: game.timerSeconds,
				totalQuestions: game.totalQuestions,
				rounds: game.rounds,
				questionsPerRound: game.questionsPerRound,
				roundSettings: game.roundSettings ?? [],
				speedScoring: game.speedScoring,
				status: game.status
			}
		})
	}

	const enrolment = await db.query.gamePlayers.findFirst({
		where: and(eq(gamePlayers.gameId, params.gameId), eq(gamePlayers.userId, sessionUser.userId))
	})
	if (!enrolment) {
		if (game.status === 'finished') return json({ error: 'This game is over' }, { status: 403 })
		const [{ total }] = await db
			.select({ total: sql<number>`count(*)::int` })
			.from(gamePlayers)
			.where(eq(gamePlayers.gameId, params.gameId))
		const limits = await limitsForOrgId(game.orgId)
		if (total >= limits.maxPlayers) return json({ error: 'Game is full' }, { status: 403 })
		await enrolPlayer(params.gameId, sessionUser.userId)
	}

	return json({
		userId: sessionUser.userId,
		displayName: sessionUser.displayName,
		isHost: game.hostUserId === sessionUser.userId,
		canManage: role === 'owner' || role === 'admin',
		game: {
			id: game.id,
			orgId: game.orgId,
			hostUserId: game.hostUserId,
			timerSeconds: game.timerSeconds,
			totalQuestions: game.totalQuestions,
			rounds: game.rounds,
			questionsPerRound: game.questionsPerRound,
			roundSettings: game.roundSettings ?? [],
			speedScoring: game.speedScoring,
			status: game.status
		}
	})
}
