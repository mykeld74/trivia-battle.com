import { db } from '$lib/db'
import { answers, gamePlayers, games, questionUsage } from '$lib/schema'
import { pickRounds } from '$lib/server/pick-rounds'
import { and, eq, inArray } from 'drizzle-orm'

type Game = typeof games.$inferSelect

/** New questions for every round, or null to keep the old ones when the bank can't fill them. */
async function redraw(game: Game) {
	const rounds =
		game.roundSettings ??
		Array.from({ length: game.rounds }, () => ({
			category: game.category,
			difficulties: game.difficulty ? [game.difficulty] : []
		}))
	const current = await db
		.select({ id: questionUsage.questionId })
		.from(questionUsage)
		.where(eq(questionUsage.gameId, game.id))
	const { picked, shortRound } = await pickRounds(
		game.orgId,
		rounds,
		game.questionsPerRound,
		current.map((row) => row.id)
	)
	return shortRound ? null : picked
}

/**
 * Puts an unfinished game back to how it was before it started: no scores, no answers, fresh
 * questions. Returns false, changing nothing, once the game has finished. Safe to call twice.
 */
export async function resetGameData(game: Game): Promise<boolean> {
	if (game.status === 'finished') return false
	const picked = await redraw(game)

	return db.transaction(async (tx) => {
		const claimed = await tx
			.update(games)
			.set({ status: 'lobby', startedAt: null, endedAt: null })
			.where(and(eq(games.id, game.id), inArray(games.status, ['lobby', 'active'])))
			.returning({ id: games.id })
		if (claimed.length === 0) return false

		await tx
			.update(gamePlayers)
			.set({ score: 0, correctAnswers: null, connectionStatus: 'invited' })
			.where(eq(gamePlayers.gameId, game.id))
		await tx.delete(answers).where(eq(answers.gameId, game.id))

		if (picked) {
			await tx.delete(questionUsage).where(eq(questionUsage.gameId, game.id))
			await tx.insert(questionUsage).values(
				picked.map((question, index) => ({
					gameId: game.id,
					questionId: question.id,
					orgId: game.orgId,
					questionOrder: index
				}))
			)
		}

		return true
	})
}
