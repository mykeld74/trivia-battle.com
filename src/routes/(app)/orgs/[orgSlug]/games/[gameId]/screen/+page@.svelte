<script lang="ts">
	import { onMount } from 'svelte'
	import PartySocket from 'partysocket'
	import { PUBLIC_PARTYKIT_HOST } from '$env/static/public'
	import { authClient } from '$lib/auth-client'
	import { keepScreenAwake } from '$lib/keep-awake.svelte'
	import Countdown from '$lib/components/game/Countdown.svelte'
	import PausedNotice from '$lib/components/game/PausedNotice.svelte'
	import ScreenLobby from '$lib/components/screen/ScreenLobby.svelte'
	import ScreenQuestion from '$lib/components/screen/ScreenQuestion.svelte'
	import ScreenStandings from '$lib/components/screen/ScreenStandings.svelte'
	import { playCorrect, playGong, playWrong, unlockSounds } from '$lib/game-sounds'
	import type {
		GamePhase,
		LeaderResult,
		PlayerResult,
		QuestionPayload,
		RoomPlayerSummary,
		RoundBreak,
		ServerEvent
	} from '$lib/partykit-events'

	let { data } = $props()

	let phase = $state<GamePhase>('lobby')
	let players = $state<RoomPlayerSummary[]>([])
	let question = $state<QuestionPayload | null>(null)
	let timeLeft = $state(0)
	let durationSeconds = $state(0)
	let answeredCount = $state(0)
	let revealAnswer = $state<string | null>(null)
	let revealResults = $state<PlayerResult[]>([])
	let leaderboard = $state<LeaderResult[]>([])
	let roundBreak = $state<RoundBreak | null>(null)
	let roundNumber = $state(1)
	let totalRounds = $state(1)
	let questionInRound = $state(0)
	let questionsPerRound = $state(0)
	let questionEndsAt = $state(0)
	let countdownEndsAt = $state(0)
	let breakEndsAt = $state(0)
	let connectionError = $state('')
	let connectionLost = $state(false)
	let soundOn = $state(false)
	let paused = $state(false)
	/** Server clock minus this browser's clock, so the TV counts down with the phones. */
	let clockOffset = 0

	const toLocalTime = (serverTime: number) => serverTime - clockOffset
	const totalConnected = $derived(players.filter((player) => player.connected).length)
	const secondsUntil = (endsAt: number) => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
	const roundLabel = $derived(
		`Round ${roundNumber} of ${totalRounds} · Question ${questionInRound + 1} of ${questionsPerRound}`
	)
	const breakRows = $derived(
		(roundBreak?.standings ?? []).map((row) => ({
			userId: row.userId,
			displayName: row.displayName,
			score: row.score,
			extra: `+${row.roundPoints}`
		}))
	)
	const finalRows = $derived(leaderboard.map((row) => ({ ...row, extra: '' })))

	keepScreenAwake(() => phase !== 'finished')

	function tick() {
		if (paused) return
		if (phase === 'countdown') timeLeft = secondsUntil(countdownEndsAt)
		else if (phase === 'question') timeLeft = secondsUntil(questionEndsAt)
		else if (phase === 'break') timeLeft = secondsUntil(breakEndsAt)
		else timeLeft = 0
	}

	function upsertPlayer(userId: string, partial: Partial<RoomPlayerSummary>) {
		const exists = players.some((player) => player.userId === userId)
		players = exists
			? players.map((player) => (player.userId === userId ? { ...player, ...partial } : player))
			: [
					...players,
					{
						userId,
						displayName: partial.displayName ?? userId,
						connected: partial.connected ?? true,
						score: partial.score ?? 0
					}
				]
	}

	function startQuestion(next: QuestionPayload, endsAt: number, seconds: number) {
		question = next
		questionEndsAt = toLocalTime(endsAt)
		durationSeconds = seconds
		revealAnswer = null
		revealResults = []
	}

	/** One sound for the whole room: cheers if anyone got it, the buzzer if nobody did. */
	function playRoomVerdict(results: PlayerResult[]) {
		if (results.some((result) => result.answeredCorrectly)) playCorrect()
		else playWrong()
	}

	function handleEvent(payload: ServerEvent) {
		switch (payload.type) {
			case 'game:state': {
				clockOffset = payload.serverNow - Date.now()
				phase = payload.phase
				paused = false // so the clock below is worked out once before freezing
				players = payload.players
				totalRounds = payload.rounds.totalRounds
				questionsPerRound = payload.rounds.questionsPerRound
				roundNumber = payload.rounds.roundNumber
				questionInRound = payload.currentQuestionIndex % payload.rounds.questionsPerRound
				if (payload.countdownEndsAt) countdownEndsAt = toLocalTime(payload.countdownEndsAt)
				if (payload.roundBreak) {
					roundBreak = payload.roundBreak
					breakEndsAt = toLocalTime(payload.roundBreak.autoStartAt)
				}
				const live = payload.liveQuestion
				if (live) {
					startQuestion(live.question, live.endsAt, live.timerSeconds)
					roundNumber = live.roundNumber
					questionInRound = live.questionInRound
					answeredCount = live.answeredCount
				}
				revealAnswer = payload.reveal?.correctAnswer ?? null
				revealResults = payload.reveal?.playerResults ?? []
				if (payload.leaderboard) leaderboard = payload.leaderboard
				tick()
				paused = payload.paused
				return
			}
			case 'game:countdown':
				clockOffset = payload.serverNow - Date.now()
				countdownEndsAt = toLocalTime(payload.endsAt)
				phase = 'countdown'
				tick()
				playGong()
				return
			case 'game:question-start':
				clockOffset = payload.serverNow - Date.now()
				phase = 'question'
				totalRounds = Math.max(1, Math.ceil(payload.totalQuestions / (questionsPerRound || 1)))
				roundNumber = payload.roundNumber
				questionInRound = payload.questionInRound
				answeredCount = 0
				roundBreak = null
				startQuestion(payload.question, payload.endsAt, payload.timerSeconds)
				tick()
				return
			case 'game:answer-received':
				answeredCount = payload.answeredCount
				return
			case 'game:reveal':
				phase = 'reveal'
				revealAnswer = payload.correctAnswer
				revealResults = payload.playerResults
				tick()
				playRoomVerdict(payload.playerResults)
				return
			case 'game:round-break': {
				clockOffset = payload.serverNow - Date.now()
				phase = 'break'
				roundBreak = payload
				breakEndsAt = toLocalTime(payload.autoStartAt)
				tick()
				return
			}
			case 'game:finished':
				phase = 'finished'
				paused = false
				leaderboard = payload.leaderboard
				return
			case 'game:player-joined':
				upsertPlayer(payload.userId, { displayName: payload.displayName, connected: true })
				return
			case 'game:player-reconnected':
				upsertPlayer(payload.userId, { connected: true })
				return
			case 'game:player-left':
				upsertPlayer(payload.userId, { connected: false })
				return
			case 'game:player-kicked':
				players = players.filter((player) => player.userId !== payload.userId)
				return
		}
	}

	async function connect(): Promise<PartySocket | null> {
		const session = await authClient.getSession()
		const token = session.data?.session?.token
		if (!token) {
			connectionError = 'No active session'
			return null
		}
		if (!PUBLIC_PARTYKIT_HOST) {
			connectionError = 'The game server address (PUBLIC_PARTYKIT_HOST) is not configured'
			return null
		}
		const socket = new PartySocket({
			host: PUBLIC_PARTYKIT_HOST,
			room: data.game.id,
			query: { token, view: 'screen' }
		})
		socket.addEventListener('message', (event) => {
			try {
				handleEvent(JSON.parse(event.data) as ServerEvent)
			} catch {
				// ignore malformed payloads
			}
		})
		socket.addEventListener('open', () => (connectionLost = false))
		socket.addEventListener('close', (event) => {
			if (event.code === 4001) {
				connectionError = 'The screen is only for the host or a group admin.'
				socket.close()
				return
			}
			connectionLost = true
		})
		return socket
	}

	function enableSound() {
		unlockSounds()
		soundOn = true
	}

	onMount(() => {
		let socket: PartySocket | null = null
		void connect().then((opened) => (socket = opened))
		const timerHandle = setInterval(tick, 250)
		return () => {
			socket?.close()
			clearInterval(timerHandle)
		}
	})
</script>

<svelte:head>
	<title>Screen · {data.org.name} · Trivia Battle</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="screen">
	{#if connectionError}
		<p class="notice" role="alert">{connectionError}</p>
	{:else}
		{#if connectionLost}<p class="notice" role="status">Reconnecting…</p>{/if}

		{#if paused && phase !== 'question'}
			<PausedNotice compact />
		{/if}

		{#if phase === 'lobby'}
			<ScreenLobby
				orgName={data.org.name}
				joinUrl={data.joinUrl}
				{players}
				speedScoring={data.game.speedScoring}
			/>
		{:else if phase === 'countdown'}
			<Countdown secondsLeft={timeLeft} />
		{:else if phase === 'question' && paused}
			<PausedNotice />
		{:else if (phase === 'question' || phase === 'reveal') && question}
			<ScreenQuestion
				{question}
				revealing={phase === 'reveal'}
				{revealAnswer}
				results={revealResults}
				{timeLeft}
				{durationSeconds}
				{answeredCount}
				{totalConnected}
				{roundLabel}
				speedScoring={data.game.speedScoring}
			/>
		{:else if phase === 'break' && roundBreak}
			<ScreenStandings
				title="Round {roundBreak.roundNumber} complete"
				subtitle={paused ? undefined : `Next round starts in ${timeLeft}s`}
				rows={breakRows}
			/>
		{:else if phase === 'finished'}
			<ScreenStandings title="Final scores" rows={finalRows} footer={data.org.name} />
		{/if}
	{/if}

	{#if !soundOn && !connectionError}
		<button type="button" class="sound" onclick={enableSound}>Turn on sound</button>
	{/if}
</main>

<style>
	.screen {
		min-height: 100dvh;
		padding: clamp(1rem, 3vw, 3rem);
		display: grid;
		align-content: center;
		background: var(--bg);
		color: var(--text);
	}

	.notice {
		position: fixed;
		inset: 1rem auto auto 50%;
		translate: -50% 0;
		margin: 0;
		padding: 0.5rem 1.25rem;
		border-radius: 999px;
		background: var(--surfaceRaised);
		border: 1px solid var(--lineStrong);
		font-size: 1.1rem;
	}

	.sound {
		position: fixed;
		inset: auto 1rem 1rem auto;
		padding: 0.5rem 1rem;
		border-radius: var(--radius);
		border: 1px solid var(--lineStrong);
		background: var(--surfaceRaised);
		color: var(--text);
		font: inherit;
		cursor: pointer;
	}
</style>
