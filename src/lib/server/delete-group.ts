import { APIError } from 'better-auth/api'
import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import {
	gameInvites,
	games,
	groupExclusion,
	leaderboardSnapshots,
	questionUsage,
	seasons
} from '$lib/schema'
import { OPEN_GAME_HOURS } from './game-lobby'

/**
 * Clears what a group leaves behind before it is deleted. Finished game records stay, so deleting
 * a group never gives anyone back part of their daily games.
 */
export async function clearGroupData(orgId: string): Promise<void> {
	const [playing] = await db
		.select({ id: games.id })
		.from(games)
		.where(
			and(
				eq(games.orgId, orgId),
				eq(games.status, 'active'),
				gt(games.createdAt, sql`now() - make_interval(hours => ${OPEN_GAME_HOURS})`)
			)
		)
		.limit(1)
	if (playing) {
		throw new APIError('BAD_REQUEST', {
			message: 'A game is in progress. Finish it before deleting the group.'
		})
	}

	await db.transaction(async (tx) => {
		const unplayed = await tx
			.update(games)
			.set({ status: 'cancelled', endedAt: new Date() })
			.where(and(eq(games.orgId, orgId), eq(games.status, 'lobby')))
			.returning({ id: games.id })
		if (unplayed.length) {
			await tx.delete(questionUsage).where(
				inArray(
					questionUsage.gameId,
					unplayed.map((game) => game.id)
				)
			)
		}
		await tx
			.delete(gameInvites)
			.where(
				inArray(
					gameInvites.gameId,
					tx.select({ id: games.id }).from(games).where(eq(games.orgId, orgId))
				)
			)
		await tx.delete(leaderboardSnapshots).where(eq(leaderboardSnapshots.orgId, orgId))
		await tx.delete(seasons).where(eq(seasons.orgId, orgId))
		await tx.delete(groupExclusion).where(eq(groupExclusion.organizationId, orgId))
	})
}
