/**
 * Calls from the game server to the website's internal API (/api/games/:id/*).
 * Every call carries the shared secret. With an APP service binding configured the calls stay
 * inside Cloudflare; otherwise they go to APP_URL.
 */
import type { LeaderResult, RoundSetting } from '../../src/lib/partykit-events'

export type GameEnv = {
	Main: DurableObjectNamespace
	/** Optional service binding to the website's Worker. */
	APP?: Fetcher
	/** Website origin, used when there is no APP binding (e.g. local dev). */
	APP_URL?: string
	/** "true" on the live game server: http:// and ws:// requests are redirected to https://. */
	HTTPS_ONLY?: string
	PARTYKIT_INTERNAL_SECRET: string
	/** Fewest connected players needed to start (default 2; set 1 for solo testing). */
	MIN_PLAYERS?: string
	/** Pause after each answer reveal, in ms (default 4000). */
	REVEAL_MS?: string
	COUNTDOWN_MS?: string
	/** Standings screen between rounds, in ms (default 30000). */
	ROUND_BREAK_MS?: string
}

export type StoredQuestion = {
	id: string
	question_text: string
	correct_answer: string
	incorrect_answers: string[]
	category: string
	difficulty: string
}

export type BootstrapResponse = {
	userId: string
	displayName: string
	isHost: boolean
	canManage?: boolean
	game: {
		id: string
		orgId: string
		hostUserId: string
		timerSeconds: number
		totalQuestions: number
		rounds?: number
		questionsPerRound?: number
		roundSettings?: RoundSetting[]
		speedScoring?: boolean
		status: string
	}
}

/** Thrown when the website answered but refused, so retrying won't help (e.g. bad token). */
export class Refused extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function call(env: GameEnv, path: string, init: RequestInit = {}): Promise<Response> {
	const headers = {
		'content-type': 'application/json',
		'x-partykit-secret': env.PARTYKIT_INTERNAL_SECRET ?? ''
	}
	if (env.APP) {
		return env.APP.fetch(new Request(`https://app.internal${path}`, { ...init, headers }))
	}
	const base = (env.APP_URL ?? '').replace(/\/$/, '')
	if (!base) throw new Error('Set APP_URL or an APP service binding for the game server')
	return fetch(`${base}${path}`, { ...init, headers })
}

/**
 * Calls the website, retrying network errors and 5xx responses a few times with a short backoff.
 * Throws Refused for 4xx answers and Error when it still fails after the retries.
 */
async function callWithRetry(
	env: GameEnv,
	path: string,
	init: RequestInit = {},
	attempts = 3
): Promise<Response> {
	let lastError: unknown
	for (let attempt = 0; attempt < attempts; attempt += 1) {
		if (attempt > 0) await sleep(250 * 2 ** attempt)
		try {
			const response = await call(env, path, init)
			if (response.ok) return response
			if (response.status < 500) throw new Refused(`${path} -> ${response.status}`)
			lastError = new Error(`${path} -> ${response.status}`)
		} catch (error) {
			if (error instanceof Refused) throw error
			lastError = error
		}
	}
	throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

export async function bootstrap(
	env: GameEnv,
	gameId: string,
	token: string,
	screen = false
): Promise<BootstrapResponse | null> {
	try {
		const response = await callWithRetry(
			env,
			`/api/games/${encodeURIComponent(gameId)}/bootstrap`,
			{
				method: 'POST',
				body: JSON.stringify({ token, screen })
			}
		)
		return (await response.json()) as BootstrapResponse
	} catch {
		return null
	}
}

export async function loadQuestions(env: GameEnv, gameId: string): Promise<StoredQuestion[]> {
	const response = await callWithRetry(env, `/api/games/${encodeURIComponent(gameId)}/questions`)
	const data = (await response.json()) as { questions: StoredQuestion[] }
	return data.questions
}

export async function markActive(env: GameEnv, gameId: string): Promise<void> {
	await callWithRetry(env, `/api/games/${encodeURIComponent(gameId)}/activate`, { method: 'POST' })
}

/** Clears the game's saved scores on the website and draws new questions for it. */
export async function resetGame(env: GameEnv, gameId: string): Promise<void> {
	await callWithRetry(env, `/api/games/${encodeURIComponent(gameId)}/reset`, { method: 'POST' })
}

/** One attempt; the caller schedules retries so they survive restarts. */
export async function saveResults(
	env: GameEnv,
	gameId: string,
	players: LeaderResult[]
): Promise<void> {
	await callWithRetry(
		env,
		`/api/games/${encodeURIComponent(gameId)}/finish`,
		{ method: 'POST', body: JSON.stringify({ players }) },
		2
	)
}
