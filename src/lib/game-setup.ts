import type { Mix } from './question-mix'
/** Limits for one group, set by its owner's plan. */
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

/** Limits on what one person can do, across all their groups. */
export type UserLimits = {
	/** Groups a person can own at once. Deleting one frees its place. */
	maxGroups: number
	/** Games a person can set up in any 24 hours. */
	maxGamesPerDay: number
}

/**
 * A plan belongs to a person. It sets what they can do, and the limits of every group they own.
 * Add a plan here and it shows up for site admins to assign.
 */
export const PLANS = {
	free: {
		label: 'Free',
		user: { maxGroups: 3, maxGamesPerDay: 3 },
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
		user: { maxGroups: 20, maxGamesPerDay: 50 },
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
} as const satisfies Record<string, { label: string; user: UserLimits; limits: GroupLimits }>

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

/** The plan's name, or the default's when this code doesn't know the plan. */
export function planLabel(plan: string | null | undefined): string {
	return PLANS[isPlanId(plan) ? plan : DEFAULT_PLAN].label
}

export function userLimitsFor(plan: string | null | undefined): UserLimits {
	return PLANS[isPlanId(plan) ? plan : DEFAULT_PLAN].user
}

/** A group's limits come from its owner's plan. An unknown plan falls back to the default. */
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
	/** The host's own counts, or null for the standard mix. */
	mix: Mix | null
}

export const ALL_DIFFICULTIES: string[] = DIFFICULTIES.map((option) => option.value)

export function newRoundDraft(): RoundDraft {
	return { category: '', mix: null }
}

export type Availability = {
	category: string
	difficulty: string
	available: number
}

/** Unused questions matching a category ('' means any) and difficulties (none means any). */
export function availableFor(
	availability: Availability[],
	round: { category: string; difficulties: string[] }
): number {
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
	mix?: Mix
}): string {
	const difficulty = setting.mix ? mixLabel(setting.mix) : difficultyLabel(setting.difficulties)
	return `${setting.category ?? 'Any category'} · ${difficulty}`
}

export function mixLabel(mix: Mix): string {
	return DIFFICULTIES.filter((option) => mix[option.value] > 0)
		.map((option) => `${mix[option.value]} ${option.value}`)
		.join(', ')
}

/** Everything the setup form starts from. */
export type GameSetupDefaults = {
	rounds: number
	questionsPerRound: number
	timerSeconds: number
	roundDrafts: RoundDraft[]
	playerIds: string[]
	/** True when these came from the admin's previous game rather than the house defaults. */
	fromLastGame: boolean
}

export const DEFAULT_SETUP: GameSetupDefaults = {
	rounds: 3,
	questionsPerRound: 5,
	timerSeconds: 15,
	roundDrafts: [newRoundDraft()],
	playerIds: [],
	fromLastGame: false
}

/** House defaults, trimmed to what this group's limits allow. */
export function defaultSetupFor(limits: GroupLimits): GameSetupDefaults {
	// One round to start with; hosts add more.
	return {
		...DEFAULT_SETUP,
		rounds: 1,
		questionsPerRound: maxQuestionsForRound(limits, 1),
		roundDrafts: [newRoundDraft()]
	}
}
