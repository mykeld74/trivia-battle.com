/** Limits for one group, set by its plan. */
export type GroupLimits = {
	maxRounds: number
	minQuestionsPerRound: number
	maxQuestionsPerRound: number
	maxTotalQuestions: number
	minTimerSeconds: number
	maxTimerSeconds: number
	maxPlayers: number
	maxMembers: number
	/** Games a group can have waiting or under way at once. */
	maxActiveGames: number
	/** Owner plus admins; everyone else is a player. */
	maxAdmins: number
}

const SHARED_LIMITS = {
	minQuestionsPerRound: 3,
	maxQuestionsPerRound: 15,
	minTimerSeconds: 10,
	maxTimerSeconds: 30
} as const

/** Each plan is a set of limits. Add a plan here and it shows up for site admins to assign. */
export const PLANS = {
	free: {
		label: 'Free',
		limits: {
			...SHARED_LIMITS,
			maxRounds: 3,
			maxTotalQuestions: 45,
			maxPlayers: 20,
			maxMembers: 20,
			maxActiveGames: 3,
			maxAdmins: 2
		}
	},
	pro: {
		label: 'Pro',
		limits: {
			...SHARED_LIMITS,
			maxRounds: 10,
			maxTotalQuestions: 100,
			maxPlayers: 100,
			maxMembers: 100,
			maxActiveGames: 25,
			maxAdmins: 10
		}
	}
} as const satisfies Record<string, { label: string; limits: GroupLimits }>

export type PlanId = keyof typeof PLANS

export const DEFAULT_PLAN: PlanId = 'free'

export const PLAN_IDS = Object.keys(PLANS) as PlanId[]

export function isPlanId(value: unknown): value is PlanId {
	return typeof value === 'string' && Object.hasOwn(PLANS, value)
}

/** Limits for a new game and a group on the default plan. */
export const GAME_LIMITS: GroupLimits = PLANS[DEFAULT_PLAN].limits

/** The biggest group any plan allows, for libraries that want one fixed number. */
export const LARGEST_GROUP = Math.max(...PLAN_IDS.map((id) => PLANS[id].limits.maxMembers))

/** A group's limits come from its plan. A plan this code doesn't know falls back to the default. */
export function limitsFor(org: { plan?: string | null }): GroupLimits {
	return isPlanId(org.plan) ? PLANS[org.plan].limits : GAME_LIMITS
}

/** The most questions one round can hold without passing the game's total. */
export function maxQuestionsForRound(limits: GroupLimits, rounds: number): number {
	const room = Math.floor(limits.maxTotalQuestions / Math.max(1, rounds))
	return Math.max(limits.minQuestionsPerRound, Math.min(limits.maxQuestionsPerRound, room))
}

export const DIFFICULTIES = [
	{ value: 'easy', label: 'Easy', points: 75 },
	{ value: 'medium', label: 'Medium', points: 100 },
	{ value: 'hard', label: 'Hard', points: 125 }
] as const

export type RoundDraft = {
	category: string
	/** Selected difficulties; all three (or none) means any. */
	difficulties: string[]
	/** A pre-built round; its category and questions are already fixed. */
	presetId?: string
}

export type PrebuiltOption = {
	id: string
	category: string
	number: number
	/** This group has already played it within the question reuse window. */
	played: boolean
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
	prebuilt?: number
}): string {
	if (setting.prebuilt) return `${setting.category} #${setting.prebuilt} · Pre-built`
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
	questionsPerRound: 5,
	timerSeconds: 15,
	sameForAll: false,
	roundDrafts: [newRoundDraft(), newRoundDraft(), newRoundDraft()],
	playerIds: [],
	fromLastGame: false
}

/** House defaults, trimmed to what this group's limits allow. */
export function defaultSetupFor(limits: GroupLimits): GameSetupDefaults {
	const rounds = Math.min(3, limits.maxRounds)
	const questionsPerRound = Math.min(15, maxQuestionsForRound(limits, rounds))
	return {
		...DEFAULT_SETUP,
		rounds,
		questionsPerRound,
		roundDrafts: Array.from({ length: rounds }, () => newRoundDraft())
	}
}
