#!/usr/bin/env node
/**
 * Multiplayer test for the game server. Runs the real Worker locally (wrangler dev), a stand-in
 * for the website's /api/games/* endpoints, and a crowd of simulated players, then checks:
 *   - a full game plays through every question and the round break, with correct scoring
 *   - someone who joins mid-round can answer that question and is on the final scoreboard
 *   - a player who drops mid-question reconnects to the same question, timer and answer
 *   - the game server restarting mid-game loses nothing and the game finishes
 *   - saving final scores is retried after failures and lands exactly once
 *   - only the host can pause, resume, stop and restart; pausing freezes the clock
 *
 *   cd game && node test/multiplayer.mjs            (12 players)
 *   PLAYERS=20 node test/multiplayer.mjs
 *   SPEED=1 node test/multiplayer.mjs      (speed scoring: slower answers earn less)
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PartySocket } from 'partysocket'

const PLAYERS = Number(process.env.PLAYERS ?? 12)
const GAME_PORT = 18999
const APP_PORT = 18788
const SECRET = 'test-secret'
const GAME_ID = `test-${Date.now()}`
const ROUNDS = 2
const PER_ROUND = 3
const TIMER_SECONDS = 4
const SPEED = process.env.SPEED === '1'
const FINISH_FAILURES = 2
const POINTS = { easy: 75, medium: 100, hard: 125 }

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const failures = []
const check = (ok, message) => {
	console.log(`${ok ? '  ✓' : '  ✗'} ${message}`)
	if (!ok) failures.push(message)
}

// ---------- Stand-in for the website's internal API ----------

const questions = Array.from({ length: ROUNDS * PER_ROUND }, (_, index) => ({
	id: `q${index}`,
	question_text: `Question ${index + 1}?`,
	correct_answer: `right-${index}`,
	incorrect_answers: [`wrong-a-${index}`, `wrong-b-${index}`, `wrong-c-${index}`],
	category: 'Test',
	difficulty: ['easy', 'medium', 'hard'][index % 3]
}))
const finishCalls = []
let activateCalls = 0
let resetCalls = 0

const app = createServer(async (req, res) => {
	const body = await new Promise((resolve) => {
		let data = ''
		req.on('data', (chunk) => (data += chunk))
		req.on('end', () => resolve(data ? JSON.parse(data) : null))
	})
	const send = (status, payload) => {
		res.writeHead(status, { 'content-type': 'application/json' })
		res.end(JSON.stringify(payload))
	}
	if (req.headers['x-partykit-secret'] !== SECRET) return send(403, { error: 'Forbidden' })
	const path = req.url.replace(/^\/api\/games\/[^/]+/, '')
	if (path === '/bootstrap') {
		const match = /^tok-(\d+)$/.exec(body?.token ?? '')
		if (!match) return send(401, { error: 'Unauthorized' })
		const n = Number(match[1])
		// A screen is for the host or an admin only (players 1 and 2 here).
		if (body?.screen && n > 2) return send(403, { error: 'Only the host or a group admin' })
		return send(200, {
			userId: `u${n}`,
			displayName: `Player ${n}`,
			isHost: n === 1,
			canManage: n <= 2,
			game: {
				id: GAME_ID,
				orgId: 'org-test',
				hostUserId: 'u1',
				timerSeconds: TIMER_SECONDS,
				totalQuestions: questions.length,
				rounds: ROUNDS,
				questionsPerRound: PER_ROUND,
				roundSettings: [],
				speedScoring: SPEED,
				status: 'lobby'
			}
		})
	}
	if (path === '/questions') return send(200, { questions })
	if (path === '/reset') {
		resetCalls += 1
		return send(200, { ok: true })
	}
	if (path === '/activate') {
		activateCalls += 1
		return send(200, { ok: true })
	}
	if (path === '/finish') {
		finishCalls.push(body)
		if (finishCalls.length <= FINISH_FAILURES) return send(503, { error: 'Database unavailable' })
		return send(200, { ok: true })
	}
	send(404, { error: 'Not found' })
})

// ---------- The game server ----------

let worker
let persistDir
async function startWorker() {
	worker = spawn(
		'npx',
		[
			'wrangler',
			'dev',
			'--port',
			String(GAME_PORT),
			'--ip',
			'127.0.0.1',
			'--persist-to',
			persistDir,
			'--var',
			`APP_URL:http://127.0.0.1:${APP_PORT}`,
			'--var',
			'HTTPS_ONLY:false',
			'--var',
			'MIN_PLAYERS:1',
			'--var',
			'REVEAL_MS:1200',
			'--var',
			'COUNTDOWN_MS:1000',
			'--var',
			'ROUND_BREAK_MS:2500'
		],
		{
			cwd: new URL('..', import.meta.url).pathname,
			env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
			stdio: ['ignore', 'pipe', 'pipe'],
			detached: true // own process group, so stopping it also stops workerd
		}
	)
	let log = ''
	const append = (chunk) => {
		log += chunk
		if (process.env.DEBUG) process.stdout.write(`[worker] ${chunk}`)
	}
	worker.stdout.on('data', append)
	worker.stderr.on('data', append)
	for (let i = 0; i < 120; i += 1) {
		try {
			const response = await fetch(`http://127.0.0.1:${GAME_PORT}/health`)
			if (response.ok) return
		} catch {
			// not up yet
		}
		await sleep(500)
	}
	throw new Error(`Game server did not start:\n${log}`)
}
async function stopWorker() {
	if (!worker) return
	const exited = new Promise((resolve) => worker.once('exit', resolve))
	const signalGroup = (signal) => {
		try {
			process.kill(-worker.pid, signal)
		} catch {
			// already gone
		}
	}
	signalGroup('SIGTERM')
	await Promise.race([exited, sleep(5000)])
	signalGroup('SIGKILL')
	// wait until the port is actually free
	for (let i = 0; i < 40; i += 1) {
		try {
			await fetch(`http://127.0.0.1:${GAME_PORT}/health`)
			await sleep(250)
		} catch {
			break
		}
	}
	worker = undefined
}

// ---------- Simulated players ----------

class Player {
	constructor(n, room = GAME_ID) {
		this.n = n
		this.room = room
		this.userId = `u${n}`
		this.events = []
		this.answered = new Map() // questionIndex -> answer
		this.clockOffset = 0
		this.connect()
	}
	connect() {
		this.socket = new PartySocket({
			host: `127.0.0.1:${GAME_PORT}`,
			room: this.room,
			query: { token: `tok-${this.n}` },
			maxRetries: 100,
			minReconnectionDelay: 200,
			maxReconnectionDelay: 1000
		})
		this.socket.addEventListener('message', (event) => this.onMessage(JSON.parse(event.data)))
	}
	onMessage(event) {
		this.events.push(event)
		if (event.serverNow) this.clockOffset = event.serverNow - Date.now()
		if (event.type === 'game:question-start')
			this.maybeAnswer(event.questionIndex, event.question.choices)
		if (
			event.type === 'game:state' &&
			event.liveQuestion &&
			event.phase === 'question' &&
			!event.liveQuestion.yourAnswer
		) {
			this.maybeAnswer(event.liveQuestion.questionIndex, event.liveQuestion.question.choices)
		}
	}
	maybeAnswer(questionIndex, choices) {
		if (this.answered.has(questionIndex)) return
		// Some players miss questions, but not player 5: the reconnect check needs their answer.
		if (this.n !== 5 && Math.random() < 0.1) return
		const answer =
			Math.random() < 0.6 ? `right-${questionIndex}` : choices.find((c) => c.startsWith('wrong'))
		setTimeout(
			() => {
				if (this.answered.has(questionIndex)) return
				this.answered.set(questionIndex, answer)
				this.socket.send(JSON.stringify({ type: 'player:answer', answer }))
			},
			// Player 2 answers at once, player 3 late, so speed scoring has something to tell apart.
			this.n === 2 ? 100 : this.n === 3 ? 3400 : 100 + Math.random() * 1500
		)
	}
	send(event) {
		this.socket.send(JSON.stringify(event))
	}
	last(type) {
		return this.events.filter((event) => event.type === type).at(-1)
	}
	all(type) {
		return this.events.filter((event) => event.type === type)
	}
}

async function waitFor(predicate, label, timeoutMs = 30_000) {
	const start = Date.now()
	while (Date.now() - start < timeoutMs) {
		if (predicate()) return
		await sleep(50)
	}
	throw new Error(`Timed out waiting for: ${label}`)
}

// ---------- Host controls (in a game of their own) ----------

async function hostControls(finishedHost) {
	finishedHost.send({ type: 'host:restart' })
	await sleep(500)
	check(resetCalls === 0, 'a finished game cannot be restarted')

	const room = `${GAME_ID}-controls`
	const host = new Player(1, room)
	const observer = new Player(2, room)
	await waitFor(() => host.last('game:state') && observer.last('game:state'), 'the second lobby')
	const seen = (player, type) => player.all(type).length
	/** Waits for a state sent from now on: call it straight after sending the command. */
	const stateWhere = (predicate, label) => {
		const before = seen(observer, 'game:state')
		return waitFor(
			() => seen(observer, 'game:state') > before && predicate(observer.last('game:state')),
			label
		)
	}
	const nextQuestion = async () => {
		const before = seen(observer, 'game:question-start')
		await waitFor(() => seen(observer, 'game:question-start') > before, 'a new question')
		return observer.last('game:question-start')
	}
	// Nobody answers from here on, so the timing is all the host's.
	const everyone = [host, observer]
	for (const player of everyone) player.maybeAnswer = () => {}

	host.send({ type: 'host:start' })
	await nextQuestion()
	observer.send({ type: 'host:restart' })
	await sleep(300)
	check(resetCalls === 0, 'only the host can restart')
	host.send({ type: 'host:restart' })
	await stateWhere((s) => s.phase === 'lobby', 'the restart')
	check(resetCalls === 1, 'restart clears the saved game on the website')
	check(
		observer.last('game:state').players.every((p) => p.score === 0),
		'restart returns everyone to the lobby with zero points'
	)

	host.send({ type: 'host:start' })
	const question = await nextQuestion()
	observer.send({ type: 'host:pause' })
	await sleep(300)
	check(!observer.last('game:state').paused, 'only the host can pause')
	const reveals = seen(observer, 'game:reveal')
	host.send({ type: 'host:pause' })
	await stateWhere((s) => s.paused, 'the pause')
	const frozen = observer.last('game:state')
	const left = frozen.liveQuestion.endsAt - frozen.serverNow
	await sleep(TIMER_SECONDS * 1000 + 800)
	check(seen(observer, 'game:reveal') === reveals, 'the clock does not run while paused')
	host.send({ type: 'player:answer', answer: 'right-0' })
	await sleep(300)
	host.send({ type: 'host:resume' })
	await stateWhere((s) => !s.paused, 'the resume')
	const resumed = observer.last('game:state')
	check(resumed.liveQuestion.question.id === question.question.id, 'resume keeps the question')
	check(resumed.liveQuestion.answeredCount === 0, 'answers sent while paused are ignored')
	check(
		Math.abs(resumed.liveQuestion.endsAt - resumed.serverNow - left) < 300,
		'resume gives back the time that was left'
	)
	await waitFor(() => seen(observer, 'game:reveal') > reveals, 'the reveal after resuming')

	await nextQuestion()
	const finishedBefore = seen(observer, 'game:finished')
	const savesBefore = finishCalls.length
	observer.send({ type: 'host:stop' })
	await sleep(300)
	check(seen(observer, 'game:finished') === finishedBefore, 'only the host can stop')
	host.send({ type: 'host:stop' })
	await waitFor(() => seen(observer, 'game:finished') > finishedBefore, 'the game to stop')
	await waitFor(() => finishCalls.length > savesBefore, 'the stopped game to be saved')
	check(finishCalls.length === savesBefore + 1, 'stopping saves the scores so far once')

	const resets = resetCalls
	host.send({ type: 'host:restart' })
	await sleep(500)
	check(resetCalls === resets, 'a stopped game cannot be restarted')
	host.socket.close()
	observer.socket.close()

	// A fresh game, stopped before anything is scored.
	const early = new Player(1, `${GAME_ID}-early`)
	early.maybeAnswer = () => {}
	await waitFor(() => early.last('game:state'), 'the third lobby')
	early.send({ type: 'host:start' })
	await waitFor(() => early.last('game:question-start'), 'its first question')
	const states = seen(early, 'game:state')
	early.send({ type: 'host:stop' })
	await waitFor(
		() => seen(early, 'game:state') > states && early.last('game:state').phase === 'lobby',
		'the early stop'
	)
	check(
		resetCalls === resets + 1 && finishCalls.length === savesBefore + 1,
		'stopping before anything is scored goes back to the lobby and records nothing'
	)
	early.socket.close()
}

// ---------- The test ----------

async function main() {
	persistDir = await mkdtemp(join(tmpdir(), 'trivia-game-'))
	await writeFile(new URL('../.dev.vars', import.meta.url), `PARTYKIT_INTERNAL_SECRET=${SECRET}\n`)
	await new Promise((resolve) => app.listen(APP_PORT, '127.0.0.1', resolve))
	await startWorker()
	console.log(`Game server up. ${PLAYERS} players joining game ${GAME_ID}…`)

	const players = Array.from({ length: PLAYERS }, (_, i) => new Player(i + 1))
	const [host, observer] = players
	await waitFor(() => players.every((p) => p.last('game:state')), 'everyone to get the lobby state')
	check(host.last('game:state').youAreHost, 'player 1 is the host')

	// --- A screen (TV) watches without becoming a player ---
	const screenEvents = []
	const screen = new PartySocket({
		host: `127.0.0.1:${GAME_PORT}`,
		room: GAME_ID,
		query: { token: 'tok-1', view: 'screen' },
		maxRetries: 100,
		minReconnectionDelay: 200,
		maxReconnectionDelay: 1000
	})
	screen.addEventListener('message', (event) => screenEvents.push(JSON.parse(event.data)))
	await waitFor(() => screenEvents.some((e) => e.type === 'game:state'), 'the screen to get state')
	const screenState = screenEvents.find((e) => e.type === 'game:state')
	check(screenState.phase === 'lobby', 'the screen sees the lobby')
	check(
		screenState.players.length === PLAYERS && !screenState.youAreHost,
		'the screen is not counted as a player and is not the host'
	)
	let refusedCode = 0
	const stranger = new PartySocket({
		host: `127.0.0.1:${GAME_PORT}`,
		room: GAME_ID,
		query: { token: 'tok-5', view: 'screen' },
		maxRetries: 0
	})
	stranger.addEventListener('close', (event) => (refusedCode = event.code))
	await waitFor(() => refusedCode !== 0, 'a regular player to be refused a screen')
	check(refusedCode === 4001, 'a regular player cannot open the screen')
	// The host's own account on a screen must not be able to start the game.
	screen.send(JSON.stringify({ type: 'host:start' }))
	await sleep(500)
	check(!observer.last('game:countdown'), 'a screen cannot start the game')

	host.send({ type: 'host:start' })
	await waitFor(() => observer.last('game:countdown'), 'countdown')
	const countdown = observer.last('game:countdown')
	check(
		Math.abs(countdown.endsAt - countdown.serverNow - 1000) < 300,
		'everyone is told when the countdown ends'
	)
	await waitFor(() => observer.all('game:question-start').length >= 1, 'first question')
	const q0 = observer.last('game:question-start')
	const lead = q0.endsAt - q0.serverNow
	check(
		Math.abs(lead - TIMER_SECONDS * 1000) < 300,
		`question carries its closing time (${lead} ms ahead of server clock)`
	)
	check(activateCalls >= 1, 'game marked active on the website')

	// --- Reconnect mid-question ---
	await waitFor(() => observer.all('game:question-start').length >= 2, 'second question')
	const dropper = players[4]
	// Drop only once the server has their answer, so we can check it is remembered.
	const q1 = observer.last('game:question-start')
	const q1At = observer.events.indexOf(q1)
	await waitFor(
		() =>
			observer.events
				.slice(q1At)
				.some((e) => e.type === 'game:answer-received' && e.userId === dropper.userId),
		"the server to receive player 5's answer to question 2"
	)
	const answerBefore = dropper.answered.get(1)
	dropper.socket.close()
	await sleep(400)
	const eventsBefore = dropper.events.length
	dropper.connect()
	await waitFor(
		() =>
			dropper.events.length > eventsBefore &&
			dropper.events.slice(eventsBefore).some((e) => e.type === 'game:state'),
		'reconnect snapshot'
	)
	const snap = dropper.events.slice(eventsBefore).find((e) => e.type === 'game:state')
	if (snap.phase === 'question') {
		check(
			snap.liveQuestion?.question.id === q1.question.id,
			'reconnected player gets the same question back'
		)
		check(snap.liveQuestion?.endsAt === q1.endsAt, 'reconnected player gets the same closing time')
		check(
			JSON.stringify(snap.liveQuestion?.question.choices) === JSON.stringify(q1.question.choices),
			'answer order is unchanged'
		)
		check(
			snap.liveQuestion?.yourAnswer === answerBefore,
			`their earlier answer is remembered ("${answerBefore}")`
		)
	} else {
		check(
			snap.phase === 'reveal' && snap.reveal?.correctAnswer === 'right-1',
			'reconnected during the reveal and got the reveal'
		)
	}

	// --- Round break ---
	await waitFor(() => observer.last('game:round-break'), 'round break', 40_000)
	const rb = observer.last('game:round-break')
	check(
		rb.roundNumber === 1 && rb.nextRound.roundNumber === 2,
		'round break after round 1, announcing round 2'
	)
	check(rb.standings.length === PLAYERS, 'round break standings include every player')

	// --- Restart the game server mid-question in round 2 ---
	await waitFor(
		() => observer.all('game:question-start').length >= 4,
		'first question of round 2',
		40_000
	)
	const q3 = observer.last('game:question-start')

	// --- Join mid-round ---
	const late = new Player(PLAYERS + 1)
	late.alwaysAnswer = true
	await waitFor(() => late.last('game:state'), 'the late player to get the game state')
	const joined = late.last('game:state')
	check(
		joined.phase === 'question' && joined.liveQuestion?.question.id === q3.question.id,
		'a player joining mid-round gets the current question'
	)
	check(joined.liveQuestion?.endsAt === q3.endsAt, "they share everyone else's closing time")
	await waitFor(
		() => observer.all('game:answer-received').some((e) => e.userId === late.userId),
		"the server to take the late player's answer"
	)
	check(
		observer.all('game:player-joined').some((e) => e.userId === late.userId),
		'everyone else is told they joined'
	)
	console.log('  … restarting the game server mid-question')
	await stopWorker()
	await startWorker()
	await waitFor(
		() =>
			observer.events.some((e, i) => i > observer.events.indexOf(q3) && e.type === 'game:state'),
		'players to reconnect after the restart',
		40_000
	)
	const after = observer.events
		.slice(observer.events.indexOf(q3) + 1)
		.find((e) => e.type === 'game:state')
	check(
		after.liveQuestion?.question.id === q3.question.id || after.phase !== 'question',
		'after the restart the game resumes at the same question'
	)

	// --- Finish ---
	await waitFor(
		() => players.every((p) => p.last('game:finished') || p.last('game:state')?.leaderboard),
		'everyone to see final scores',
		60_000
	)
	const reveals = observer.all('game:reveal')
	const revealedAnswers = reveals.map((r) => r.correctAnswer)
	check(
		new Set(revealedAnswers).size === questions.length,
		`all ${questions.length} questions were revealed`
	)
	check(revealedAnswers.length === questions.length, 'no question was revealed twice')

	const final = (observer.last('game:finished') ?? observer.last('game:state')).leaderboard
	let scoresAddUp = true
	for (const row of final) {
		// Each player's total is the sum of the points shown at each reveal (the last reveal per question).
		const byQuestion = new Map()
		for (const r of reveals)
			byQuestion.set(
				r.correctAnswer,
				r.playerResults.find((p) => p.userId === row.userId)?.pointsEarned ?? 0
			)
		const sum = [...byQuestion.values()].reduce((a, b) => a + b, 0)
		if (sum !== row.score) scoresAddUp = false
	}
	check(
		final.some((row) => row.userId === late.userId),
		'the late player is on the final scoreboard'
	)
	check(scoresAddUp, 'every final score equals the points awarded question by question')
	// What each correct answer earned, against the question's full value.
	const correct = reveals.flatMap((r) => {
		const question = questions.find((q) => q.correct_answer === r.correctAnswer)
		return r.playerResults
			.filter((p) => p.answeredCorrectly)
			.map((p) => ({ userId: p.userId, share: p.pointsEarned / POINTS[question.difficulty] }))
	})
	const sharesOf = (userId) => correct.filter((c) => c.userId === userId).map((c) => c.share)
	if (SPEED) {
		check(
			correct.every((c) => c.share >= 0.5 && c.share <= 1),
			'speed scoring: every correct answer earns between half and all the points'
		)
		check(
			sharesOf('u2').every((share) => share === 1),
			'speed scoring: an immediate answer earns full points'
		)
		check(
			sharesOf('u3').every((share) => share < 0.8),
			`speed scoring: a late answer earns less (${sharesOf('u3').map((s) => s.toFixed(2))})`
		)
	} else {
		check(
			correct.every((c) => c.share === 1),
			'standard scoring: every correct answer earns full points, however late'
		)
	}
	const maxPossible = questions.reduce((total, q) => total + POINTS[q.difficulty], 0)
	check(
		final.every((row) => row.score <= maxPossible),
		'no score exceeds the maximum possible'
	)

	await waitFor(
		() => finishCalls.length > FINISH_FAILURES,
		'results to be saved after retries',
		60_000
	)
	check(
		finishCalls.length === FINISH_FAILURES + 1,
		`results saved on attempt ${finishCalls.length} after ${FINISH_FAILURES} failures, and only once`
	)
	check(
		JSON.stringify(finishCalls.at(-1).players) === JSON.stringify(final),
		'saved results match the final scoreboard'
	)

	await waitFor(
		() => screenEvents.some((e) => e.type === 'game:finished' || e.leaderboard),
		'the screen to see final scores',
		30_000
	)
	const screenTypes = new Set(screenEvents.map((e) => e.type))
	check(
		['game:countdown', 'game:question-start', 'game:reveal', 'game:round-break'].every((type) =>
			screenTypes.has(type)
		),
		'the screen saw the countdown, questions, reveals and the round break'
	)
	check(
		screenEvents
			.filter((e) => e.type === 'game:answer-received')
			.every((e) => e.totalPlayers <= PLAYERS + 1),
		'the screen never inflated the player count'
	)

	await hostControls(host)

	screen.close()
	for (const p of [...players, late]) p.socket.close()
	await stopWorker()
	app.close()
	await rm(persistDir, { recursive: true, force: true })
	await rm(new URL('../.dev.vars', import.meta.url), { force: true })
	console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll checks passed.')
	process.exit(failures.length ? 1 : 0)
}

main().catch(async (error) => {
	console.error(`\nTest error: ${error.message}`)
	await stopWorker()
	process.exit(1)
})
