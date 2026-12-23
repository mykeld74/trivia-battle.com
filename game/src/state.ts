/**
 * The whole game, as plain JSON so it can be saved to Durable Object storage after every change
 * and restored if the room restarts (a deploy, or Cloudflare moving it) in the middle of a game.
 */
import type {
	GamePhase,
	LeaderResult,
	RevealResult,
	RoundBreak,
	RoundSetting
} from '../../src/lib/partykit-events'
import type { StoredQuestion } from './app-api'

export type PlayerState = {
	userId: string
	displayName: string
	score: number
	correctAnswers: number
	connected: boolean
	/** Group owner or admin: may take over hosting. */
	canManage: boolean
}

/** What happens when the room's alarm next fires. */
export type PendingAction =
	| 'first-question' // the opening countdown is over
	| 'reveal' // answers close
	| 'advance' // reveal is over: next question, round break or finish
	| 'next-round' // round break is over
	| 'save-results' // retry saving final scores

export type GameState = {
	gameId: string
	orgId: string
	hostUserId: string
	timerSeconds: number
	rounds: number
	questionsPerRound: number
	roundSettings: RoundSetting[]
	/** Correct answers are worth less the longer they take. */
	speedScoring: boolean
	phase: GamePhase
	countdownEndsAt: number
	questions: StoredQuestion[]
	currentQuestionIndex: number
	/** Shuffled answer order for the current question, kept so reconnecting players see the same. */
	currentChoices: string[]
	questionEndsAt: number
	players: Record<string, PlayerState>
	/** userId -> answer for the current question */
	answers: Record<string, string>
	/** userId -> ms from the question opening to their answer arriving, by this server's clock */
	answerTimes: Record<string, number>
	roundStartScores: Record<string, number>
	roundBreak: RoundBreak | null
	lastReveal: RevealResult | null
	leaderboard: LeaderResult[] | null
	pending: { action: PendingAction; at: number } | null
	/** Set while the host has paused: what was scheduled, and how long it still had. */
	paused: { action: PendingAction; remainingMs: number } | null
	/** Final results waiting to be saved; cleared once the website has them. */
	unsavedResults: LeaderResult[] | null
	saveAttempts: number
	resultsSaved: boolean
}

export function newGameState(gameId: string): GameState {
	return {
		gameId,
		orgId: '',
		hostUserId: '',
		timerSeconds: 10,
		rounds: 1,
		questionsPerRound: 10,
		roundSettings: [],
		speedScoring: false,
		phase: 'lobby',
		countdownEndsAt: 0,
		questions: [],
		currentQuestionIndex: 0,
		currentChoices: [],
		questionEndsAt: 0,
		players: {},
		answers: {},
		answerTimes: {},
		roundStartScores: {},
		roundBreak: null,
		lastReveal: null,
		leaderboard: null,
		pending: null,
		paused: null,
		unsavedResults: null,
		saveAttempts: 0,
		resultsSaved: false
	}
}

export const STORAGE_KEY = 'game'

/** Wait before the n-th retry of saving results: 5s, 15s, 45s … capped at 10 minutes. */
export function saveRetryDelay(attempt: number): number {
	return Math.min(10 * 60_000, 5_000 * 3 ** Math.max(0, attempt - 1))
}

export function shuffle<T>(items: T[]): T[] {
	const copy = [...items]
	for (let index = copy.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(Math.random() * (index + 1))
		;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
	}
	return copy
}

// Keep in step with DIFFICULTIES in the website's src/lib/game-setup.ts.
const DIFFICULTY_POINTS: Record<string, number> = { hard: 125, medium: 100, easy: 75 }

export function pointsForDifficulty(difficulty: string): number {
	return DIFFICULTY_POINTS[difficulty.toLowerCase()] ?? DIFFICULTY_POINTS.easy
}

/** With speed scoring, answers this quick still earn everything: time to read and tap. */
export const FULL_POINTS_MS = 2000
/** With speed scoring, the share of the points a correct answer at the buzzer still earns. */
export const SLOWEST_SHARE = 0.5

/**
 * Points for a correct answer under speed scoring: all of them for the first two seconds, then
 * falling in a straight line to half when the timer runs out.
 */
export function speedPoints(base: number, elapsedMs: number, timerSeconds: number): number {
	const window = timerSeconds * 1000 - FULL_POINTS_MS
	const late = Math.min(1, Math.max(0, (elapsedMs - FULL_POINTS_MS) / window))
	return Math.round(base * (1 - (1 - SLOWEST_SHARE) * late))
}
