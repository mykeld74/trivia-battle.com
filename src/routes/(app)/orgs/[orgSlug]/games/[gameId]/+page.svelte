<script lang="ts">
	import { onMount, untrack } from 'svelte'
	import PartySocket from 'partysocket'
	import { PUBLIC_PARTYKIT_HOST } from '$env/static/public'
	import { authClient } from '$lib/auth-client'
	import QuestionPanel from '$lib/components/QuestionPanel.svelte'
	import type {
		ClientEvent,
		GamePhase,
		LeaderResult,
		PlayerResult,
		QuestionPayload,
		RoomPlayerSummary,
		ServerEvent
	} from '$lib/partykit-events'

	let { data } = $props()

	const MIN_PLAYERS_TO_START = import.meta.env.DEV ? 1 : 2

	let phase = $state<GamePhase>('lobby')
	let players = $state<RoomPlayerSummary[]>([])
	let hostUserId = $state(untrack(() => data.game.hostUserId))
	let currentQuestion = $state<QuestionPayload | null>(null)
	let questionIndex = $state(0)
	let totalQuestions = $state(untrack(() => data.game.totalQuestions ?? 0))
	let timeLeft = $state(0)
let questionDurationSeconds = $state(0)
	let selectedAnswer = $state<string | null>(null)
	let hasAnswered = $state(false)
	let leaderboard = $state<LeaderResult[]>([])
	let answeredCount = $state(0)
	let revealAnswer = $state<string | null>(null)
	let revealResults = $state<PlayerResult[]>([])
	let connectionError = $state('')
	let socket = $state<PartySocket | null>(null)

	const isHost = $derived(hostUserId === data.currentUser.id)
	const totalConnected = $derived(players.filter((player) => player.connected).length)
	const lobbyTitle = $derived(isHost ? 'You are hosting this game' : 'Waiting on host')
	const leaderboardDate = $derived(
		new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(
			new Date()
		)
	)

	function getRankIcon(index: number): string {
		if (index === 0) return '🏆'
		if (index === 1) return '🥈'
		if (index === 2) return '🥉'
		return `${index + 1}`
	}

	function getAccuracyPercent(row: LeaderResult): string {
		if (!totalQuestions) return '0%'
		const percent = Math.round((row.correctAnswers / totalQuestions) * 100)
		return `${Math.max(0, Math.min(percent, 100))}%`
	}

	function getCategoryLabel(): string {
		if (!data.game.category || data.game.category === 'mixed') return 'General'
		return data.game.category.charAt(0).toUpperCase() + data.game.category.slice(1)
	}

	function sendEvent(event: ClientEvent) {
		socket?.send(JSON.stringify(event))
	}

	function upsertPlayer(userId: string, partial: Partial<RoomPlayerSummary>) {
		const index = players.findIndex((player) => player.userId === userId)
		if (index === -1) {
			players = [
				...players,
				{
					userId,
					displayName: partial.displayName ?? userId,
					connected: partial.connected ?? true,
					score: partial.score ?? 0
				}
			]
		} else {
			players = players.map((player, idx) =>
				idx === index ? { ...player, ...partial } : player
			)
		}
	}

	function handleEvent(payload: ServerEvent) {
		switch (payload.type) {
			case 'game:state':
				phase = payload.phase
				hostUserId = payload.hostUserId
				questionIndex = payload.currentQuestionIndex
				totalQuestions = payload.totalQuestions || totalQuestions
				players = payload.players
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
			case 'game:host-changed':
				hostUserId = payload.userId
				return
			case 'game:started':
				phase = 'question'
				return
			case 'game:question-start':
				phase = 'question'
				currentQuestion = payload.question
				questionIndex = payload.questionIndex
				totalQuestions = payload.totalQuestions
				questionDurationSeconds = payload.timerSeconds
				selectedAnswer = null
				hasAnswered = false
				answeredCount = 0
				revealAnswer = null
				revealResults = []
				timeLeft = payload.timerSeconds
				return
			case 'game:answer-received':
				answeredCount = payload.answeredCount
				if (payload.answeredCount >= payload.totalPlayers) {
					timeLeft = 0
				}
				return
			case 'game:reveal':
				phase = 'reveal'
				revealAnswer = payload.correctAnswer
				revealResults = payload.playerResults
				timeLeft = 0
				return
			case 'game:finished':
				phase = 'finished'
				leaderboard = payload.leaderboard
				return
			case 'game:error':
				connectionError = payload.message
				return
		}
	}

	async function connect() {
		const session = await authClient.getSession()
		const token = session.data?.session?.token
		if (!token) {
			connectionError = 'No active session'
			return
		}

		if (!PUBLIC_PARTYKIT_HOST) {
			connectionError = 'PartyKit host is not configured'
			return
		}

		socket = new PartySocket({
			host: PUBLIC_PARTYKIT_HOST,
			room: data.game.id,
			query: { token }
		})

		socket.addEventListener('message', (event) => {
			try {
				const payload = JSON.parse(event.data) as ServerEvent
				handleEvent(payload)
			} catch {
				// ignore malformed payloads
			}
		})

		socket.addEventListener('error', () => {
			connectionError =
				'Cannot connect to the game server. In a second terminal run: pnpm dev:party (or pnpm dev:all to start both).'
		})

		socket.addEventListener('close', (event) => {
			if (!event.wasClean && !connectionError) {
				connectionError =
					'Game server disconnected. Run `pnpm dev:party` and ensure PUBLIC_PARTYKIT_HOST=127.0.0.1:1999 in .env.'
			}
		})
	}

	function selectAnswer(choice: string) {
		if (hasAnswered || phase === 'reveal') return
		selectedAnswer = choice
		hasAnswered = true
		sendEvent({ type: 'player:answer', answer: choice })
	}

	onMount(() => {
		void connect()
		const timerHandle = setInterval(() => {
			if (phase !== 'question' || timeLeft <= 0) return
			timeLeft = Math.max(0, timeLeft - 1)
		}, 1000)

		return () => {
			socket?.close()
			clearInterval(timerHandle)
		}
	})
</script>

<section class="page">
	<header class="pageHeader">
		<h1>Game Room</h1>
		<p class="muted">Phase: {phase} | {totalConnected} connected</p>
	</header>

	{#if connectionError}
		<p class="status buttonDanger">{connectionError}</p>
	{/if}

	{#if phase === 'lobby'}
		<section class="card layoutStack">
			<h2>Lobby</h2>
			<p class="muted">{lobbyTitle}</p>
			<ul class="layoutStack">
				{#each players as player (player.userId)}
					<li class="layoutRow">
						<span>{player.displayName}</span>
						<span class="status">{player.connected ? 'online' : 'offline'}</span>
						{#if player.userId === hostUserId}
							<span class="status statusSuccess">host</span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if isHost}
				<button
					class="buttonPrimary"
					disabled={totalConnected < MIN_PLAYERS_TO_START}
					onclick={() => sendEvent({ type: 'host:start' })}
				>
					Start game
				</button>
				{#if totalConnected < MIN_PLAYERS_TO_START}
					<p class="muted">
						Need at least {MIN_PLAYERS_TO_START} connected player{MIN_PLAYERS_TO_START === 1 ? '' : 's'}
						to start.
					</p>
				{/if}
			{:else}
				<p class="muted">Waiting for the host to start...</p>
			{/if}
		</section>
	{:else if phase === 'question' || phase === 'reveal'}
		<QuestionPanel
			{phase}
			{questionIndex}
			{totalQuestions}
			{questionDurationSeconds}
			timerIsRunning={phase === 'question' && timeLeft > 0 && timeLeft < questionDurationSeconds}
			questionCategory={currentQuestion?.category ?? data.game.category}
			questionDifficulty={currentQuestion?.difficulty ?? data.game.difficulty}
			{currentQuestion}
			{timeLeft}
			{answeredCount}
			{totalConnected}
			{hasAnswered}
			{selectedAnswer}
			{revealAnswer}
			{revealResults}
			onSelectAnswer={selectAnswer}
		/>
	{:else}
		<section class="leaderboardScreen">
			<a class="leaderboardBackLink" href={`/orgs/${data.org.slug}`}>← Back</a>
			<h2 class="leaderboardTitle">🏆 Leaderboard</h2>
			<ol class="leaderboardList">
				{#each leaderboard as row, index (row.userId)}
					<li class="leaderboardRow">
						<div class="leaderboardRowLeft">
							<span class="leaderboardRankIcon">{getRankIcon(index)}</span>
							<div class="leaderboardMeta">
								<strong>{row.displayName}</strong>
								<span class="muted">{getCategoryLabel()} • {leaderboardDate}</span>
							</div>
						</div>
						<span class="leaderboardPercent">{getAccuracyPercent(row)}</span>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</section>

<style>
	.leaderboardScreen {
		background:
			radial-gradient(circle at top center, rgba(56, 116, 224, 0.22), transparent 52%),
			linear-gradient(180deg, #09132f 0%, #060f27 100%);
		border: 1px solid rgba(83, 112, 168, 0.55);
		border-radius: 1rem;
		padding: 1.5rem;
		display: grid;
		gap: 1rem;
	}

	.leaderboardBackLink {
		color: #94a8d6;
		text-decoration: none;
		font-weight: 600;
		width: fit-content;
	}

	.leaderboardBackLink:hover {
		color: #c0d0f2;
	}

	.leaderboardTitle {
		margin: 0;
		font-size: clamp(1.6rem, 2vw, 2.2rem);
		color: #f4f7ff;
	}

	.leaderboardList {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.8rem;
	}

	.leaderboardRow {
		background: rgba(21, 37, 68, 0.9);
		border: 1px solid rgba(118, 145, 192, 0.35);
		border-radius: 0.8rem;
		padding: 1rem 1.1rem;
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.8rem;
	}

	.leaderboardRowLeft {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 0.85rem;
		min-width: 0;
	}

	.leaderboardRankIcon {
		font-size: 1.4rem;
		font-weight: 700;
		min-width: 1.75rem;
		color: #f8d35d;
		text-align: center;
	}

	.leaderboardMeta {
		display: grid;
		gap: 0.15rem;
	}

	.leaderboardMeta strong {
		font-size: 1.1rem;
		color: #f6f8ff;
	}

	.leaderboardMeta .muted {
		color: #a8b6da;
		font-size: 0.98rem;
	}

	.leaderboardPercent {
		color: #eaf0ff;
		font-size: clamp(1.5rem, 2vw, 2rem);
		font-weight: 700;
		letter-spacing: 0.02em;
	}
</style>

