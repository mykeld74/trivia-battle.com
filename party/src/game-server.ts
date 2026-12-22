import type * as Party from 'partykit/server'
import type {
	ClientEvent,
	LeaderResult,
	PlayerResult,
	QuestionPayload,
	RoundBreak,
	RoundSetting,
	ServerEvent
} from '../../src/lib/partykit-events'

type StoredQuestion = {
	id: string
	question_text: string
	correct_answer: string
	incorrect_answers: string[]
	category: string
	difficulty: string
}

type PlayerState = {
	userId: string
	displayName: string
	score: number
	connected: boolean
	connectionId: string
	correctAnswers: number
	/** Group owner or admin: may take over hosting. */
	canManage: boolean
}

type RoomState = {
	gameId: string
	orgId: string
	hostUserId: string
	timerSeconds: number
	rounds: number
	questionsPerRound: number
	roundSettings: RoundSetting[]
	/** Each player's score when the current round began, for "+N this round". */
	roundStartScores: Map<string, number>
	roundBreak: RoundBreak | null
	breakHandle?: ReturnType<typeof setTimeout>
	questions: StoredQuestion[]
	currentQuestionIndex: number
	phase: 'lobby' | 'question' | 'reveal' | 'break' | 'finished'
	players: Map<string, PlayerState>
	answers: Map<string, string>
	timerHandle?: ReturnType<typeof setTimeout>
	revealHandle?: ReturnType<typeof setTimeout>
	finished: boolean
}

type BootstrapResponse = {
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
		status: string
	}
}

const REVEAL_DELAY_MS = 4000
/** How long the standings stay up between rounds before the next round starts by itself. */
const ROUND_BREAK_MS = 30_000
const MIN_PLAYERS_TO_START = process.env.NODE_ENV === 'production' ? 2 : 1
const DIFFICULTY_POINTS: Record<string, number> = {
	hard: 125,
	medium: 100,
	easy: 75
}

function shuffle<T>(items: T[]): T[] {
	const copy = [...items]
	for (let index = copy.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(Math.random() * (index + 1))
		;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
	}
	return copy
}

function internalUrl(path: string): string {
	const base = process.env.SVELTEKIT_INTERNAL_URL ?? ''
	return `${base.replace(/\/$/, '')}${path}`
}

function internalHeaders(): HeadersInit {
	return {
		'content-type': 'application/json',
		'x-partykit-secret': process.env.PARTYKIT_INTERNAL_SECRET ?? ''
	}
}

function pointsForDifficulty(difficulty: string): number {
	return DIFFICULTY_POINTS[difficulty.toLowerCase()] ?? DIFFICULTY_POINTS.easy
}

export default class TriviaGameServer implements Party.Server {
	state: RoomState = {
		gameId: '',
		orgId: '',
		hostUserId: '',
		timerSeconds: 10,
		rounds: 1,
		questionsPerRound: 10,
		roundSettings: [],
		roundStartScores: new Map(),
		roundBreak: null,
		questions: [],
		currentQuestionIndex: 0,
		phase: 'lobby',
		players: new Map(),
		answers: new Map(),
		finished: false
	}

	constructor(readonly room: Party.Room) {
		this.state.gameId = room.id
	}

	private broadcast(event: ServerEvent) {
		this.room.broadcast(JSON.stringify(event))
	}

	private send(connection: Party.Connection, event: ServerEvent) {
		connection.send(JSON.stringify(event))
	}

	private async bootstrap(token: string): Promise<BootstrapResponse | null> {
		try {
			const response = await fetch(internalUrl(`/api/games/${this.room.id}/bootstrap`), {
				method: 'POST',
				headers: internalHeaders(),
				body: JSON.stringify({ token })
			})
			if (!response.ok) return null
			return (await response.json()) as BootstrapResponse
		} catch {
			return null
		}
	}

	private applyGameMetadata(meta: BootstrapResponse['game']) {
		this.state.orgId = meta.orgId
		this.state.timerSeconds = meta.timerSeconds
		this.state.rounds = Math.max(1, meta.rounds ?? 1)
		this.state.questionsPerRound = Math.max(1, meta.questionsPerRound ?? meta.totalQuestions)
		this.state.roundSettings = meta.roundSettings ?? []
		if (!this.state.hostUserId) {
			this.state.hostUserId = meta.hostUserId
		}
	}

	async onConnect(connection: Party.Connection) {
		const url = new URL(connection.uri)
		const token = url.searchParams.get('token') ?? ''
		if (!token) {
			connection.close()
			return
		}

		const result = await this.bootstrap(token)
		if (!result) {
			connection.close()
			return
		}

		this.applyGameMetadata(result.game)

		const existing = this.state.players.get(result.userId)
		if (existing) {
			existing.connected = true
			existing.connectionId = connection.id
			existing.displayName = result.displayName
			existing.canManage = Boolean(result.canManage)
			this.broadcast({ type: 'game:player-reconnected', userId: result.userId })
		} else {
			this.state.players.set(result.userId, {
				userId: result.userId,
				displayName: result.displayName,
				score: 0,
				connected: true,
				connectionId: connection.id,
				correctAnswers: 0,
				canManage: Boolean(result.canManage)
			})
			this.broadcast({
				type: 'game:player-joined',
				userId: result.userId,
				displayName: result.displayName
			})
		}

		this.send(connection, this.snapshotForPlayer(result.userId))
	}

	private isHostPresent(): boolean {
		return Boolean(this.state.players.get(this.state.hostUserId)?.connected)
	}

	private setHost(userId: string) {
		this.state.hostUserId = userId
		this.broadcast({ type: 'game:host-changed', userId })
	}

	private snapshotForPlayer(userId: string): ServerEvent {
		const players = [...this.state.players.values()].map((player) => ({
			userId: player.userId,
			displayName: player.displayName,
			connected: player.connected,
			score: player.score
		}))
		return {
			type: 'game:state',
			phase: this.state.phase,
			hostUserId: this.state.hostUserId,
			currentQuestionIndex: this.state.currentQuestionIndex,
			totalQuestions: this.state.questions.length,
			timerSeconds: this.state.timerSeconds,
			youAreHost: userId === this.state.hostUserId,
			youCanHost: Boolean(this.state.players.get(userId)?.canManage),
			rounds: {
				roundNumber: this.roundNumberFor(this.state.currentQuestionIndex),
				totalRounds: this.totalRounds(),
				questionsPerRound: this.state.questionsPerRound
			},
			roundBreak: this.state.phase === 'break' ? this.state.roundBreak : null,
			players
		}
	}

	async onMessage(message: string, connection: Party.Connection) {
		let payload: ClientEvent
		try {
			payload = JSON.parse(message) as ClientEvent
		} catch {
			return
		}

		const sender = [...this.state.players.values()].find(
			(player) => player.connectionId === connection.id
		)
		if (!sender) return

		if (payload.type === 'player:answer') {
			if (this.state.phase !== 'question') return
			if (this.state.answers.has(sender.userId)) return
			this.state.answers.set(sender.userId, payload.answer)

			const connectedPlayers = [...this.state.players.values()].filter((player) => player.connected)
			const answeredCount = this.state.answers.size
			this.broadcast({
				type: 'game:answer-received',
				userId: sender.userId,
				answeredCount,
				totalPlayers: connectedPlayers.length
			})

			if (connectedPlayers.length > 0 && answeredCount >= connectedPlayers.length) {
				this.revealQuestion()
			}
			return
		}

		if (payload.type === 'host:start') {
			if (sender.userId !== this.state.hostUserId) return
			if (this.state.phase !== 'lobby') return

			const connectedCount = [...this.state.players.values()].filter((p) => p.connected).length
			if (connectedCount < MIN_PLAYERS_TO_START) {
				this.send(connection, {
					type: 'game:error',
					message: `Need at least ${MIN_PLAYERS_TO_START} connected players`
				})
				return
			}

			if (this.state.questions.length === 0) {
				const ok = await this.loadQuestions()
				if (!ok) {
					this.send(connection, { type: 'game:error', message: 'Failed to load questions' })
					return
				}
			}

			await this.markGameActive()
			this.broadcast({ type: 'game:started' })
			this.startQuestion(0)
			return
		}

		if (payload.type === 'host:next-round') {
			if (sender.userId !== this.state.hostUserId) return
			if (this.state.phase !== 'break') return
			this.beginNextRound()
			return
		}

		if (payload.type === 'host:claim') {
			if (!sender.canManage || sender.userId === this.state.hostUserId) return
			// Owners and admins can step in only when the host isn't connected.
			if (this.isHostPresent()) return
			this.setHost(sender.userId)
			return
		}

		if (payload.type === 'host:kick') {
			if (sender.userId !== this.state.hostUserId) return
			if (sender.userId === payload.userId) return
			this.state.players.delete(payload.userId)
			this.broadcast({ type: 'game:player-kicked', userId: payload.userId })
			return
		}
	}

	onClose(connection: Party.Connection) {
		const user = [...this.state.players.values()].find(
			(player) => player.connectionId === connection.id
		)
		if (!user) return

		user.connected = false
		this.broadcast({ type: 'game:player-left', userId: user.userId })

		if (user.userId === this.state.hostUserId) {
			const others = [...this.state.players.values()].filter(
				(player) => player.connected && player.userId !== user.userId
			)
			// Hand off to an owner or admin first, then anyone still here.
			const nextHost = others.find((player) => player.canManage) ?? others[0]
			if (nextHost) {
				this.setHost(nextHost.userId)
			}
		}

		if (this.state.phase === 'question') {
			const connectedPlayers = [...this.state.players.values()].filter((p) => p.connected)
			const answeredCount = [...this.state.answers.keys()].filter((id) =>
				connectedPlayers.some((p) => p.userId === id)
			).length
			if (connectedPlayers.length > 0 && answeredCount >= connectedPlayers.length) {
				this.revealQuestion()
			}
		}
	}

	private async loadQuestions(): Promise<boolean> {
		try {
			const response = await fetch(internalUrl(`/api/games/${this.room.id}/questions`), {
				headers: internalHeaders()
			})
			if (!response.ok) return false
			const data = (await response.json()) as { questions: StoredQuestion[] }
			this.state.questions = data.questions
			return data.questions.length > 0
		} catch {
			return false
		}
	}

	private async markGameActive() {
		try {
			await fetch(internalUrl(`/api/games/${this.room.id}/activate`), {
				method: 'POST',
				headers: internalHeaders()
			})
		} catch {
			// best-effort; gameplay continues
		}
	}

	private totalRounds(): number {
		const total = this.state.questions.length || this.state.rounds * this.state.questionsPerRound
		return Math.max(1, Math.ceil(total / this.state.questionsPerRound))
	}

	private roundNumberFor(index: number): number {
		return Math.floor(index / this.state.questionsPerRound) + 1
	}

	private roundSettingFor(roundNumber: number): RoundSetting {
		return this.state.roundSettings[roundNumber - 1] ?? { category: null, difficulties: [] }
	}

	/** Pause between rounds: standings, what's next, then the host (or a timer) carries on. */
	private startRoundBreak(nextIndex: number) {
		this.state.phase = 'break'
		const completedRound = this.roundNumberFor(nextIndex - 1)
		const standings = [...this.state.players.values()]
			.map((player) => ({
				userId: player.userId,
				displayName: player.displayName,
				score: player.score,
				roundPoints: player.score - (this.state.roundStartScores.get(player.userId) ?? 0)
			}))
			.sort((left, right) => right.score - left.score)

		const nextRoundNumber = completedRound + 1
		this.state.roundBreak = {
			roundNumber: completedRound,
			totalRounds: this.totalRounds(),
			questionsPerRound: this.state.questionsPerRound,
			standings,
			nextRound: { roundNumber: nextRoundNumber, ...this.roundSettingFor(nextRoundNumber) },
			autoStartAt: Date.now() + ROUND_BREAK_MS
		}
		this.broadcast({ type: 'game:round-break', ...this.state.roundBreak })

		if (this.state.breakHandle) clearTimeout(this.state.breakHandle)
		this.state.breakHandle = setTimeout(() => this.beginNextRound(), ROUND_BREAK_MS)
	}

	private beginNextRound() {
		if (this.state.phase !== 'break') return
		if (this.state.breakHandle) {
			clearTimeout(this.state.breakHandle)
			this.state.breakHandle = undefined
		}
		this.state.roundBreak = null
		this.startQuestion(this.state.currentQuestionIndex + 1)
	}

	private startQuestion(index: number) {
		const question = this.state.questions[index]
		if (!question) {
			void this.finishGame()
			return
		}

		if (index % this.state.questionsPerRound === 0) {
			this.state.roundStartScores = new Map(
				[...this.state.players.values()].map((player) => [player.userId, player.score])
			)
		}

		this.state.phase = 'question'
		this.state.currentQuestionIndex = index
		this.state.answers.clear()

		const choices = shuffle([question.correct_answer, ...question.incorrect_answers])
		const publicQuestion: QuestionPayload = {
			id: question.id,
			text: question.question_text,
			choices,
			category: question.category,
			difficulty: question.difficulty
		}

		this.broadcast({
			type: 'game:question-start',
			question: publicQuestion,
			questionIndex: index,
			totalQuestions: this.state.questions.length,
			timerSeconds: this.state.timerSeconds,
			roundNumber: this.roundNumberFor(index),
			questionInRound: index % this.state.questionsPerRound
		})

		if (this.state.timerHandle) clearTimeout(this.state.timerHandle)
		this.state.timerHandle = setTimeout(() => {
			this.revealQuestion()
		}, this.state.timerSeconds * 1000)
	}

	private revealQuestion() {
		if (this.state.phase !== 'question') return

		if (this.state.timerHandle) {
			clearTimeout(this.state.timerHandle)
			this.state.timerHandle = undefined
		}

		this.state.phase = 'reveal'
		const current = this.state.questions[this.state.currentQuestionIndex]
		if (!current) return

		const playerResults: PlayerResult[] = []
		const pointsForQuestion = pointsForDifficulty(current.difficulty)
		for (const player of this.state.players.values()) {
			const answer = this.state.answers.get(player.userId)
			const answeredCorrectly = !!answer && answer === current.correct_answer
			const pointsEarned = answeredCorrectly ? pointsForQuestion : 0
			if (answeredCorrectly) {
				player.score += pointsEarned
				player.correctAnswers += 1
			}

			playerResults.push({
				userId: player.userId,
				displayName: player.displayName,
				answeredCorrectly,
				pointsEarned,
				score: player.score
			})
		}

		this.broadcast({
			type: 'game:reveal',
			correctAnswer: current.correct_answer,
			playerResults
		})

		if (this.state.revealHandle) clearTimeout(this.state.revealHandle)
		this.state.revealHandle = setTimeout(() => {
			const nextIndex = this.state.currentQuestionIndex + 1
			if (nextIndex < this.state.questions.length) {
				if (nextIndex % this.state.questionsPerRound === 0) {
					this.startRoundBreak(nextIndex)
				} else {
					this.startQuestion(nextIndex)
				}
			} else {
				void this.finishGame()
			}
		}, REVEAL_DELAY_MS)
	}

	private async finishGame() {
		if (this.state.finished) return
		this.state.finished = true
		this.state.phase = 'finished'

		const leaderboard = [...this.state.players.values()]
			.sort((left, right) => right.score - left.score)
			.map(
				(player): LeaderResult => ({
					userId: player.userId,
					displayName: player.displayName,
					score: player.score,
					correctAnswers: player.correctAnswers
				})
			)

		this.broadcast({ type: 'game:finished', leaderboard })

		try {
			await fetch(internalUrl(`/api/games/${this.room.id}/finish`), {
				method: 'POST',
				headers: internalHeaders(),
				body: JSON.stringify({ players: leaderboard })
			})
		} catch {
			// already broadcast to clients; persistence will be retried on next host start
			this.state.finished = false
		}
	}
}
