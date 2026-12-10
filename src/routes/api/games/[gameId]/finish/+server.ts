import { db } from '$lib/db'
import { env } from '$env/dynamic/private'
import { gamePlayers, games, leaderboardSnapshots } from '$lib/schema'
import { and, eq, ne, sql } from 'drizzle-orm'
import { json } from '@sveltejs/kit'
import { z } from 'zod'
import type { RequestHandler } from './$types'

const finishSchema = z.object({
	players: z.array(
		z.object({
			userId: z.string(),
			displayName: z.string(),
			score: z.number().int().nonnegative(),
			correctAnswers: z.number().int().nonnegative()
		})
	)
})

export const POST: RequestHandler = async ({ params, request }) => {
	const internalSecret = request.headers.get('x-partykit-secret')
	if (!env.PARTYKIT_INTERNAL_SECRET || internalSecret !== env.PARTYKIT_INTERNAL_SECRET) {
		return json({ error: 'Forbidden' }, { status: 403 })
	}

	const body = await request.json().catch(() => null)
	const parsed = finishSchema.safeParse(body)
	if (!parsed.success) {
		return json({ error: 'Invalid payload' }, { status: 400 })
	}

	const game = await db.query.games.findFirst({ where: eq(games.id, params.gameId) })
	if (!game) {
		return json({ error: 'Game not found' }, { status: 404 })
	}

	// The game server retries until this succeeds, so it must be safe to call twice: claiming the
	// game (lobby/active -> finished) inside the transaction means only one call ever adds scores.
	const recorded = await db.transaction(async (tx) => {
		const claimed = await tx
			.update(games)
			.set({ status: 'finished', endedAt: new Date() })
			.where(and(eq(games.id, params.gameId), ne(games.status, 'finished')))
			.returning({ id: games.id })
		if (claimed.length === 0) return false

		for (const player of parsed.data.players) {
			await tx
				.update(gamePlayers)
				.set({
					score: player.score,
					correctAnswers: player.correctAnswers,
					connectionStatus: 'disconnected'
				})
				.where(and(eq(gamePlayers.gameId, params.gameId), eq(gamePlayers.userId, player.userId)))

			await tx
				.insert(leaderboardSnapshots)
				.values({
					orgId: game.orgId,
					userId: player.userId,
					displayName: player.displayName,
					gamesPlayed: 1,
					totalScore: player.score,
					questionsCorrect: player.correctAnswers
				})
				.onConflictDoUpdate({
					target: [leaderboardSnapshots.orgId, leaderboardSnapshots.userId],
					set: {
						displayName: player.displayName,
						gamesPlayed: sql`${leaderboardSnapshots.gamesPlayed} + 1`,
						totalScore: sql`${leaderboardSnapshots.totalScore} + ${player.score}`,
						questionsCorrect: sql`${leaderboardSnapshots.questionsCorrect} + ${player.correctAnswers}`,
						updatedAt: new Date()
					}
				})
		}
		return true
	})

	return json({ ok: true, alreadyFinished: !recorded })
}
