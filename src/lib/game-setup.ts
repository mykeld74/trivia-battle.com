/** Limits for setting up a game, shared by the setup form and the server. */
export const GAME_LIMITS = {
	maxRounds: 5,
	minQuestionsPerRound: 3,
	maxQuestionsPerRound: 15,
	maxTotalQuestions: 50,
	minTimerSeconds: 10,
	maxTimerSeconds: 30,
	maxPlayers: 20
} as const

export const DIFFICULTIES = [
	{ value: 'easy', label: 'Easy', points: 5 },
	{ value: 'medium', label: 'Medium', points: 7 },
	{ value: 'hard', label: 'Hard', points: 10 }
] as const

export type RoundDraft = {
	category: string
	/** Selected difficulties; all three (or none) means any. */
	difficulties: string[]
}

export const ALL_DIFFICULTIES: string[] = DIFFICULTIES.map((option) => option.value)

export function newRoundDraft(): RoundDraft {
	return { category: '', difficulties: [...ALL_DIFFICULTIES] }
}

/** Stable key for "same filters" comparisons. */
export function roundKey(round: RoundDraft): string {
	return `${round.category}|${[...round.difficulties].sort().join(',')}`
}

export type Availability = {
	category: string
	difficulty: string
	available: number
}

/** Unused questions matching a round's filters ('' means any). */
export function availableFor(availability: Availability[], round: RoundDraft): number {
	return availability
		.filter(
			(row) =>
				(!round.category || row.category === round.category) &&
				(round.difficulties.length === 0 || round.difficulties.includes(row.difficulty))
		)
		.reduce((sum, row) => sum + row.available, 0)
}

export function difficultyLabel(difficulties: string[] | null | undefined): string {
	const chosen = DIFFICULTIES.filter((option) => difficulties?.includes(option.value))
	if (chosen.length === 0 || chosen.length === DIFFICULTIES.length) return 'Any difficulty'
	return chosen.map((option) => option.label).join(' + ')
}

export function roundSettingLabel(setting: {
	category: string | null
	difficulties?: string[] | null
}): string {
	return `${setting.category ?? 'Any category'} · ${difficultyLabel(setting.difficulties)}`
}

/** Everything the setup form starts from. */
export type GameSetupDefaults = {
	rounds: number
	questionsPerRound: number
	timerSeconds: number
	sameForAll: boolean
	roundDrafts: RoundDraft[]
	playerIds: string[]
	/** True when these came from the admin's previous game rather than the house defaults. */
	fromLastGame: boolean
}

export const DEFAULT_SETUP: GameSetupDefaults = {
	rounds: 3,
	questionsPerRound: 15,
	timerSeconds: 15,
	sameForAll: false,
	roundDrafts: [newRoundDraft(), newRoundDraft(), newRoundDraft()],
	playerIds: [],
	fromLastGame: false
}
