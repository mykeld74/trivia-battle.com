/**
 * One Durable Object per game. It is the referee: it runs the clock, takes answers, scores them
 * and decides what happens next. Every change is saved to storage and every timer is a storage
 * alarm, so a restart in the middle of a game (a deploy, or Cloudflare moving the room) loses
 * nothing: the room reloads its state, players' browsers reconnect and the game carries on.
 */
import { Server, type Connection, type ConnectionContext, type WSMessage } from 'partyserver'
import type {
	ClientEvent,
	LeaderResult,
	PlayerResult,
	ServerEvent
} from '../../src/lib/partykit-events'
import {
	bootstrap,
	loadQuestions,
	markActive,
	Refused,
	resetGame,
	saveResults,
	type GameEnv
} from './app-api'
import {
	newGameState,
	pointsForDifficulty,
	saveRetryDelay,
	shuffle,
	speedPoints,
	STORAGE_KEY,
	type GameState,
	type PendingAction
} from './state'

/** A screen (TV) connection has no userId: it watches and never counts as a player. */
type ConnState = { userId?: string; screen?: boolean }

/** Answers that arrive this long after the deadline still count (network lag). */
const ANSWER_GRACE_MS = 500
/** Stop retrying a failed results save after this many tries (about 8 hours). */
const MAX_SAVE_ATTEMPTS = 50

export class TriviaGame extends Server {
	static options = { hibernate: true }

	/** Typed view of the Worker's bindings and vars (some are optional, e.g. the APP binding). */
	private get settings(): GameEnv {
		return this.env as unknown as GameEnv
	}

	game!: GameState

	/** True while a restart is waiting on the website, so the host can't change the game under it. */
	private restarting = false

	private get countdownMs() {
		return Number(this.settings.COUNTDOWN_MS ?? 10_000)
	}

	private get revealMs() {
		return Number(this.settings.REVEAL_MS ?? 4000)
	}

	private get roundBreakMs() {
		return Number(this.settings.ROUND_BREAK_MS ?? 30_000)
	}

	private get minPlayers() {
		return Math.max(1, Number(this.settings.MIN_PLAYERS ?? 2))
	}

	// ---------- Lifecycle ----------

	async onStart() {
		// Spread over a new state so games saved by an earlier version get the newer fields.
		this.game = {
			...newGameState(this.name),
			...(await this.ctx.storage.get<GameState>(STORAGE_KEY))
		}
		// After a restart nobody is connected until their browser reconnects; after hibernation
		// the sockets are still open. Either way, the open connections are the truth.
		const online = new Set(this.onlineUserIds())
		for (const player of Object.values(this.game.players))
			player.connected = online.has(player.userId)
		if (this.game.pending && (await this.ctx.storage.getAlarm()) === null) {
			await this.ctx.storage.setAlarm(Math.max(Date.now(), this.game.pending.at))
		}
	}

	async onConnect(connection: Connection<ConnState>, ctx: ConnectionContext) {
		const params = new URL(ctx.request.url).searchParams
		const token = params.get('token') ?? ''
		const isScreen = params.get('view') === 'screen'
		const result = token ? await bootstrap(this.settings, this.game.gameId, token, isScreen) : null
		if (!result) {
			connection.close(4001, 'Not allowed in this game')
			return
		}

		const { game } = this
		if (!game.orgId) {
			game.orgId = result.game.orgId
			game.timerSeconds = result.game.timerSeconds
			game.rounds = Math.max(1, result.game.rounds ?? 1)
			game.questionsPerRound = Math.max(
				1,
				result.game.questionsPerRound ?? result.game.totalQuestions
			)
			game.roundSettings = result.game.roundSettings ?? []
			game.speedScoring = result.game.speedScoring ?? false
			game.hostUserId = result.game.hostUserId
		}

		if (isScreen) {
			// Only the host or a group owner or admin may open a screen (the website checks).
			connection.setState({ screen: true })
			await this.save()
			this.sendTo(connection, this.snapshotFor(''))
			return
		}

		connection.setState({ userId: result.userId })

		const existing = game.players[result.userId]
		if (existing) {
			const wasOnline = existing.connected
			existing.connected = true
			existing.displayName = result.displayName
			existing.canManage = Boolean(result.canManage)
			if (!wasOnline)
				this.broadcast(this.json({ type: 'game:player-reconnected', userId: result.userId }))
		} else {
			// Late arrivals can watch a game in progress but start with zero points.
			game.players[result.userId] = {
				userId: result.userId,
				displayName: result.displayName,
				score: 0,
				correctAnswers: 0,
				connected: true,
				canManage: Boolean(result.canManage)
			}
			this.broadcast(
				this.json({
					type: 'game:player-joined',
					userId: result.userId,
					displayName: result.displayName
				})
			)
		}
		await this.save()
		this.sendTo(connection, this.snapshotFor(result.userId))
	}

	async onClose(connection: Connection<ConnState>) {
		const userId = connection.state?.userId
		const player = userId ? this.game.players[userId] : undefined
		if (!player) return
		// The same person may still be connected from another tab.
		if (this.onlineUserIds(connection.id).includes(player.userId)) return

		player.connected = false
		this.broadcast(this.json({ type: 'game:player-left', userId: player.userId }))

		if (player.userId === this.game.hostUserId) {
			const others = this.connectedPlayers()
			// Hand off to an owner or admin first, then anyone still here.
			const nextHost = others.find((other) => other.canManage) ?? others[0]
			if (nextHost) this.setHost(nextHost.userId)
		}
		if (this.everyoneAnswered()) await this.reveal()
		else await this.save()
	}

	async onMessage(connection: Connection<ConnState>, message: WSMessage) {
		if (typeof message !== 'string') return
		let payload: ClientEvent
		try {
			payload = JSON.parse(message) as ClientEvent
		} catch {
			return
		}
		const senderId = connection.state?.userId
		const sender = senderId ? this.game.players[senderId] : undefined
		if (!sender || this.restarting) return
		const isHost = sender.userId === this.game.hostUserId

		switch (payload.type) {
			case 'player:answer':
				return this.recordAnswer(sender.userId, payload.answer)
			case 'host:start':
				if (isHost) await this.startGame(connection)
				return
			case 'host:next-round':
				if (isHost && this.game.phase === 'break' && !this.game.paused) await this.nextRound()
				return
			case 'host:pause':
				if (isHost && (await this.pause())) this.broadcastState()
				return
			case 'host:resume':
				if (isHost) await this.resume()
				return
			case 'host:stop':
				if (isHost) await this.stop(connection)
				return
			case 'host:restart':
				if (isHost) await this.restart(connection)
				return
			case 'host:claim':
				// Owners and admins can step in only when the host isn't connected.
				if (sender.canManage && !isHost && !this.game.players[this.game.hostUserId]?.connected) {
					this.setHost(sender.userId)
					await this.save()
				}
				return
			case 'host:kick':
				if (isHost && payload.userId !== sender.userId) await this.kick(payload.userId)
				return
		}
	}

	async onAlarm() {
		const pending = this.game.pending
		if (!pending) return
		if (pending.at > Date.now() + 50) {
			await this.ctx.storage.setAlarm(pending.at)
			return
		}
		this.game.pending = null
		await this.run(pending.action)
	}

	// ---------- Game flow ----------

	private async run(action: PendingAction) {
		switch (action) {
			case 'first-question':
				if (this.game.phase === 'countdown') await this.startQuestion(0)
				return
			case 'reveal':
				return this.reveal()
			case 'advance':
				return this.advance()
			case 'next-round':
				return this.nextRound()
			case 'save-results':
				return this.trySaveResults()
		}
	}

	private async startGame(connection: Connection) {
		const { game } = this
		if (game.phase !== 'lobby') return
		if (this.connectedPlayers().length < this.minPlayers) {
			this.sendTo(connection, {
				type: 'game:error',
				message: `Need at least ${this.minPlayers} connected players to start`
			})
			return
		}
		if (game.questions.length === 0) {
			try {
				game.questions = await loadQuestions(this.settings, game.gameId)
			} catch {
				this.sendTo(connection, {
					type: 'game:error',
					message: 'Could not load the questions. Try again.'
				})
				return
			}
			if (game.questions.length === 0) {
				this.sendTo(connection, { type: 'game:error', message: 'This game has no questions.' })
				return
			}
		}
		if (game.phase !== 'lobby') return // someone else started it while we were loading
		// Marks the questions as used for this group; the game can still go ahead if it fails.
		await markActive(this.settings, game.gameId).catch(() => undefined)
		game.phase = 'countdown'
		game.countdownEndsAt = Date.now() + this.countdownMs
		this.broadcast(
			this.json({ type: 'game:countdown', endsAt: game.countdownEndsAt, serverNow: Date.now() })
		)
		await this.schedule('first-question', game.countdownEndsAt)
	}

	// ---------- Host controls ----------

	/** Stops the clock, remembering what was due and how long it had left. */
	private async pause() {
		const { game } = this
		if (game.paused || !game.pending || game.phase === 'finished') return false
		game.paused = {
			action: game.pending.action,
			remainingMs: Math.max(0, game.pending.at - Date.now())
		}
		game.pending = null
		await this.ctx.storage.deleteAlarm()
		await this.save()
		return true
	}

	private async resume() {
		const { game } = this
		if (!game.paused) return
		const { action, remainingMs } = game.paused
		const at = Date.now() + remainingMs
		// Move the deadlines too: speed scoring measures from them, so paused time doesn't count.
		if (game.phase === 'countdown') game.countdownEndsAt = at
		if (game.phase === 'question') game.questionEndsAt = at
		if (game.phase === 'break' && game.roundBreak) game.roundBreak.autoStartAt = at
		game.paused = null
		await this.schedule(action, at)
		this.broadcastState()
		// Whoever was still thinking may have left during the pause.
		if (this.everyoneAnswered()) await this.reveal()
	}

	/** Ends the game where it is. The question on screen isn't scored. */
	private async stop(connection: Connection) {
		const { game } = this
		if (game.phase === 'lobby' || game.phase === 'finished') return
		// Nothing has been scored yet, so there is no result worth recording.
		if (!game.lastReveal && game.currentQuestionIndex === 0) return this.restart(connection)
		await this.ctx.storage.deleteAlarm()
		await this.finish()
	}

	/** Back to the lobby with zero scores and new questions. Not once the game has finished. */
	private async restart(connection: Connection) {
		if (this.game.phase === 'lobby' || this.game.phase === 'finished') return
		this.restarting = true
		try {
			if (await this.pause()) this.broadcastState()
			try {
				await resetGame(this.settings, this.game.gameId)
			} catch (error) {
				console.error(`Restarting game ${this.game.gameId} failed:`, error)
				this.sendTo(connection, {
					type: 'game:error',
					message: 'Could not restart the game. Try again, or resume.'
				})
				return
			}
			const old = this.game
			this.game = {
				...newGameState(old.gameId),
				orgId: old.orgId,
				hostUserId: old.hostUserId,
				timerSeconds: old.timerSeconds,
				rounds: old.rounds,
				questionsPerRound: old.questionsPerRound,
				roundSettings: old.roundSettings,
				speedScoring: old.speedScoring,
				players: Object.fromEntries(
					this.connectedPlayers().map((player) => [
						player.userId,
						{ ...player, score: 0, correctAnswers: 0 }
					])
				)
			}
			await this.save()
			this.broadcastState()
		} finally {
			this.restarting = false
		}
	}

	private async startQuestion(index: number) {
		const { game } = this
		const question = game.questions[index]
		if (!question) return this.finish()

		if (index % game.questionsPerRound === 0) {
			game.roundStartScores = Object.fromEntries(
				Object.values(game.players).map((player) => [player.userId, player.score])
			)
		}
		game.phase = 'question'
		game.currentQuestionIndex = index
		game.answers = {}
		game.answerTimes = {}
		game.lastReveal = null
		game.roundBreak = null
		game.currentChoices = shuffle([question.correct_answer, ...question.incorrect_answers])
		game.questionEndsAt = Date.now() + game.timerSeconds * 1000

		this.broadcast(
			this.json({
				type: 'game:question-start',
				question: this.publicQuestion(),
				questionIndex: index,
				totalQuestions: game.questions.length,
				timerSeconds: game.timerSeconds,
				roundNumber: this.roundNumberFor(index),
				questionInRound: index % game.questionsPerRound,
				endsAt: game.questionEndsAt,
				serverNow: Date.now()
			})
		)
		await this.schedule('reveal', game.questionEndsAt)
	}

	private async recordAnswer(userId: string, answer: string) {
		const { game } = this
		if (game.phase !== 'question' || game.paused) return
		if (game.answers[userId] !== undefined) return
		if (!game.currentChoices.includes(answer)) return
		if (Date.now() > game.questionEndsAt + ANSWER_GRACE_MS) return

		game.answers[userId] = answer
		// Timed here, on arrival: nothing the player's browser says about time is used.
		const openedAt = game.questionEndsAt - game.timerSeconds * 1000
		game.answerTimes[userId] = Date.now() - openedAt
		this.broadcast(
			this.json({
				type: 'game:answer-received',
				userId,
				answeredCount: this.answeredCount(),
				totalPlayers: this.connectedPlayers().length
			})
		)
		if (this.everyoneAnswered()) await this.reveal()
		else await this.save()
	}

	private async reveal() {
		const { game } = this
		if (game.phase !== 'question' || game.paused) return
		const current = game.questions[game.currentQuestionIndex]
		if (!current) return

		game.phase = 'reveal'
		const points = pointsForDifficulty(current.difficulty)
		const playerResults: PlayerResult[] = Object.values(game.players).map((player) => {
			const answeredCorrectly = game.answers[player.userId] === current.correct_answer
			let pointsEarned = 0
			if (answeredCorrectly) {
				pointsEarned = game.speedScoring
					? speedPoints(points, game.answerTimes[player.userId] ?? 0, game.timerSeconds)
					: points
				player.score += pointsEarned
				player.correctAnswers += 1
			}
			return {
				userId: player.userId,
				displayName: player.displayName,
				answeredCorrectly,
				pointsEarned,
				score: player.score
			}
		})
		game.lastReveal = { correctAnswer: current.correct_answer, playerResults }
		this.broadcast(this.json({ type: 'game:reveal', ...game.lastReveal }))
		await this.schedule('advance', Date.now() + this.revealMs)
	}

	private async advance() {
		const { game } = this
		if (game.phase !== 'reveal') return
		const next = game.currentQuestionIndex + 1
		if (next >= game.questions.length) return this.finish()
		if (next % game.questionsPerRound === 0) return this.startRoundBreak(next)
		return this.startQuestion(next)
	}

	/** Standings between rounds; the host (or the alarm) starts the next round. */
	private async startRoundBreak(nextIndex: number) {
		const { game } = this
		game.phase = 'break'
		const completedRound = this.roundNumberFor(nextIndex - 1)
		const nextRound = completedRound + 1
		game.roundBreak = {
			roundNumber: completedRound,
			totalRounds: this.totalRounds(),
			questionsPerRound: game.questionsPerRound,
			standings: Object.values(game.players)
				.map((player) => ({
					userId: player.userId,
					displayName: player.displayName,
					score: player.score,
					roundPoints: player.score - (game.roundStartScores[player.userId] ?? 0)
				}))
				.sort((left, right) => right.score - left.score),
			nextRound: {
				roundNumber: nextRound,
				...(game.roundSettings[nextRound - 1] ?? { category: null, difficulties: [] })
			},
			autoStartAt: Date.now() + this.roundBreakMs
		}
		this.broadcast(
			this.json({ type: 'game:round-break', ...game.roundBreak, serverNow: Date.now() })
		)
		await this.schedule('next-round', game.roundBreak.autoStartAt)
	}

	private async nextRound() {
		if (this.game.phase !== 'break') return
		await this.startQuestion(this.game.currentQuestionIndex + 1)
	}

	private async finish() {
		const { game } = this
		if (game.phase === 'finished') return
		game.phase = 'finished'
		game.pending = null
		game.paused = null
		game.leaderboard = Object.values(game.players)
			.sort((left, right) => right.score - left.score)
			.map(
				(player): LeaderResult => ({
					userId: player.userId,
					displayName: player.displayName,
					score: player.score,
					correctAnswers: player.correctAnswers
				})
			)
		game.unsavedResults = game.leaderboard
		this.broadcast(this.json({ type: 'game:finished', leaderboard: game.leaderboard }))
		await this.save()
		await this.trySaveResults()
	}

	/** Saves final scores to the website, retrying with backoff (via alarms) until it works. */
	private async trySaveResults() {
		const { game } = this
		if (!game.unsavedResults) return
		game.saveAttempts += 1
		try {
			await saveResults(this.settings, game.gameId, game.unsavedResults)
			game.unsavedResults = null
			game.resultsSaved = true
			await this.save()
		} catch (error) {
			const giveUp = error instanceof Refused || game.saveAttempts >= MAX_SAVE_ATTEMPTS
			console.error(
				`Saving results for game ${game.gameId} failed (attempt ${game.saveAttempts})${giveUp ? '; giving up' : ''}:`,
				error
			)
			if (giveUp) await this.save()
			else await this.schedule('save-results', Date.now() + saveRetryDelay(game.saveAttempts))
		}
	}

	private async kick(userId: string) {
		delete this.game.players[userId]
		delete this.game.answers[userId]
		delete this.game.answerTimes[userId]
		for (const connection of this.getConnections<ConnState>()) {
			if (connection.state?.userId === userId) connection.close(4003, 'Removed by the host')
		}
		this.broadcast(this.json({ type: 'game:player-kicked', userId }))
		if (this.everyoneAnswered()) await this.reveal()
		else await this.save()
	}

	private setHost(userId: string) {
		this.game.hostUserId = userId
		this.broadcast(this.json({ type: 'game:host-changed', userId }))
	}

	// ---------- Helpers ----------

	private async save() {
		await this.ctx.storage.put(STORAGE_KEY, this.game)
	}

	/** One alarm per room: the next thing that should happen, and when. */
	private async schedule(action: PendingAction, at: number) {
		this.game.pending = { action, at }
		await this.save()
		await this.ctx.storage.setAlarm(at)
	}

	private onlineUserIds(exceptConnectionId?: string): string[] {
		const ids: string[] = []
		for (const connection of this.getConnections<ConnState>()) {
			if (connection.id !== exceptConnectionId && connection.state?.userId) {
				ids.push(connection.state.userId)
			}
		}
		return ids
	}

	private connectedPlayers() {
		return Object.values(this.game.players).filter((player) => player.connected)
	}

	private answeredCount() {
		return this.connectedPlayers().filter(
			(player) => this.game.answers[player.userId] !== undefined
		).length
	}

	private everyoneAnswered() {
		const connected = this.connectedPlayers()
		if (this.game.phase !== 'question' || this.game.paused) return false
		return connected.length > 0 && this.answeredCount() >= connected.length
	}

	private totalRounds() {
		const total = this.game.questions.length || this.game.rounds * this.game.questionsPerRound
		return Math.max(1, Math.ceil(total / this.game.questionsPerRound))
	}

	private roundNumberFor(index: number) {
		return Math.floor(index / this.game.questionsPerRound) + 1
	}

	private publicQuestion() {
		const question = this.game.questions[this.game.currentQuestionIndex]
		return {
			id: question.id,
			text: question.question_text,
			choices: this.game.currentChoices,
			category: question.category,
			difficulty: question.difficulty
		}
	}

	private snapshotFor(userId: string): ServerEvent {
		const { game } = this
		const live = game.phase === 'question' || game.phase === 'reveal'
		// While paused, deadlines are reported as the time left counted from now.
		const frozenEndsAt = game.paused ? Date.now() + game.paused.remainingMs : null
		return {
			type: 'game:state',
			phase: game.phase,
			paused: Boolean(game.paused),
			hostUserId: game.hostUserId,
			currentQuestionIndex: game.currentQuestionIndex,
			totalQuestions: game.questions.length,
			timerSeconds: game.timerSeconds,
			youAreHost: userId === game.hostUserId,
			youCanHost: Boolean(game.players[userId]?.canManage),
			players: Object.values(game.players).map((player) => ({
				userId: player.userId,
				displayName: player.displayName,
				connected: player.connected,
				score: player.score
			})),
			rounds: {
				roundNumber: this.roundNumberFor(game.currentQuestionIndex),
				totalRounds: this.totalRounds(),
				questionsPerRound: game.questionsPerRound
			},
			roundBreak:
				game.phase === 'break' && game.roundBreak
					? { ...game.roundBreak, autoStartAt: frozenEndsAt ?? game.roundBreak.autoStartAt }
					: null,
			countdownEndsAt: game.phase === 'countdown' ? (frozenEndsAt ?? game.countdownEndsAt) : null,
			liveQuestion: live
				? {
						question: this.publicQuestion(),
						questionIndex: game.currentQuestionIndex,
						roundNumber: this.roundNumberFor(game.currentQuestionIndex),
						questionInRound: game.currentQuestionIndex % game.questionsPerRound,
						endsAt: frozenEndsAt ?? game.questionEndsAt,
						timerSeconds: game.timerSeconds,
						answeredCount: this.answeredCount(),
						totalPlayers: this.connectedPlayers().length,
						yourAnswer: game.answers[userId] ?? null
					}
				: null,
			reveal: game.phase === 'reveal' ? game.lastReveal : null,
			leaderboard: game.phase === 'finished' ? game.leaderboard : null,
			serverNow: Date.now()
		}
	}

	/** Sends everyone, screens included, the whole current picture. */
	private broadcastState() {
		for (const connection of this.getConnections<ConnState>()) {
			const { userId, screen } = connection.state ?? {}
			if (userId || screen) this.sendTo(connection, this.snapshotFor(userId ?? ''))
		}
	}

	private json(event: ServerEvent) {
		return JSON.stringify(event)
	}

	private sendTo(connection: Connection, event: ServerEvent) {
		connection.send(this.json(event))
	}
}
