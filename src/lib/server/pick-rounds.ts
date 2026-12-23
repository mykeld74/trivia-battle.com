import { selectQuestionsForGame, type CachedQuestion } from '$lib/trivia'
import type { RoundSetting } from '$lib/partykit-events'

/**
 * Picks each round's questions in turn so no question repeats within the game. Stops at the first
 * round that can't be filled and reports it.
 */
export async function pickRounds(
	orgId: string,
	roundSettings: RoundSetting[],
	questionsPerRound: number,
	excludeIds: string[] = []
) {
	const picked: CachedQuestion[] = []
	for (const [index, setting] of roundSettings.entries()) {
		const found = await selectQuestionsForGame({
			orgId,
			count: questionsPerRound,
			category: setting.category ?? undefined,
			mix: setting.mix,
			excludeIds: [...excludeIds, ...picked.map((question) => question.id)]
		})
		if (found.length < questionsPerRound) {
			return { picked, shortRound: { index, found: found.length } }
		}
		picked.push(...found)
	}
	return { picked, shortRound: null }
}
