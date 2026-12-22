/** How pre-built rounds are made up. Weighted to medium, with one hard so a game has only a few. */
export const PREBUILT_MIX = { easy: 4, medium: 10, hard: 1 } as const

export const PREBUILT_SIZE = PREBUILT_MIX.easy + PREBUILT_MIX.medium + PREBUILT_MIX.hard

/** Easy can fill in for medium, but never so far that medium stops being the majority. */
export const MIN_MEDIUM = 8

export type PoolQuestion = {
	id: string
	difficulty: string
	correctAnswer: string
}

function shuffled<T>(items: T[]): T[] {
	const copy = [...items]
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[copy[i], copy[j]] = [copy[j], copy[i]]
	}
	return copy
}

/**
 * Splits one category's questions into rounds, taking them in the order given. When easy runs out
 * medium fills in, and the other way round; a round never gets extra hard questions.
 */
export function buildRounds(pool: PoolQuestion[], maxRounds: number): string[][] {
	const remaining = [...pool]
	const rounds: string[][] = []

	while (rounds.length < maxRounds) {
		const picked: PoolQuestion[] = []
		const answers = new Set<string>()

		const take = (difficulty: string, wanted: number) => {
			for (const question of remaining) {
				if (wanted <= 0) break
				if (question.difficulty !== difficulty || picked.includes(question)) continue
				// Two questions with the same answer give each other away. True/False is exempt.
				const answer = question.correctAnswer.trim().toLowerCase()
				if (answers.has(answer)) continue
				if (answer !== 'true' && answer !== 'false') answers.add(answer)
				picked.push(question)
				wanted -= 1
			}
		}

		take('hard', PREBUILT_MIX.hard)
		if (picked.length < PREBUILT_MIX.hard) break
		take('easy', PREBUILT_MIX.easy)
		take('medium', PREBUILT_SIZE - picked.length)
		take('easy', PREBUILT_SIZE - picked.length)
		const mediums = picked.filter((question) => question.difficulty === 'medium').length
		if (picked.length < PREBUILT_SIZE || mediums < MIN_MEDIUM) break

		for (const question of picked) remaining.splice(remaining.indexOf(question), 1)
		rounds.push(shuffled(picked).map((question) => question.id))
	}

	return rounds
}
