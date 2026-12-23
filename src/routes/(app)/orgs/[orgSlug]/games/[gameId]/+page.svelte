<script lang="ts">
	import { enhance } from '$app/forms'
	import { resolve } from '$app/paths'
	import { onMount, untrack } from 'svelte'
	import PartySocket from 'partysocket'
	import { PUBLIC_PARTYKIT_HOST } from '$env/static/public'
	import { authClient } from '$lib/auth-client'
	import { keepScreenAwake } from '$lib/keep-awake.svelte'
	import ShareScoresButton from '$lib/components/share/ShareScoresButton.svelte'
	import { gameBoard } from '$lib/share-scores'
	import { formatDate } from '$lib/leaderboard'
	import QuestionPanel from '$lib/components/QuestionPanel.svelte'
	import InvitePlayersModal from '$lib/components/game/InvitePlayersModal.svelte'
	import Countdown from '$lib/components/game/Countdown.svelte'
	import HostControls from '$lib/components/game/HostControls.svelte'
	import PausedNotice from '$lib/components/game/PausedNotice.svelte'
	import { playCorrect, playGong, playWrong } from '$lib/game-sounds'
	import RoundBreakView from '$lib/components/RoundBreak.svelte'
	import { roundSettingLabel } from '$lib/game-setup'
	import type {
		ClientEvent,
		GamePhase,
		LeaderResult,
		PlayerResult,
		QuestionPayload,
		RoomPlayerSummary,
		RoundBreak,
		RoundSetting,
		ServerEvent
	} from '$lib/partykit-events'

	let { data } = $props()

	const MIN_PLAYERS_TO_START = import.meta.env.DEV ? 1 : 2

	let phase = $state<GamePhase>('lobby')
	let players = $state<RoomPlayerSummary[]>([])
	let hostUserId = $state(untrack(() => data.game.hostUserId))
	let currentQuestion = $state<QuestionPayload | null>(null)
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
	let roundNumber = $state(1)
	let questionInRound = $state(0)
	let roundBreak = $state<RoundBreak | null>(null)
	/** When answers close, on this browser's clock. */
	let questionEndsAt = $state(0)
	let countdownEndsAt = $state(0)
	/** Server clock minus this browser's clock, so every player counts down to the same moment. */
	let clockOffset = 0
	let connectionLost = $state(false)
	let inviteOpen = $state(false)
	/** When the pause reached this browser; the clocks stay frozen at that moment. */
	let pausedAt = $state<number | null>(null)
	const paused = $derived(pausedAt !== null)

	function syncClock(serverNow: number) {
		clockOffset = serverNow - Date.now()
	}

	const toLocalTime = (serverTime: number) => serverTime - clockOffset

	function updateTimeLeft() {
		const endsAt = phase === 'countdown' ? countdownEndsAt : questionEndsAt
		const now = pausedAt ?? Date.now()
		timeLeft =
			phase === 'question' || phase === 'countdown'
				? Math.max(0, Math.ceil((endsAt - now) / 1000))
				: 0
	}

	function localRoundBreak(details: RoundBreak): RoundBreak {
		return { ...details, autoStartAt: toLocalTime(details.autoStartAt) }
	}

	const phaseTitle: Record<GamePhase, string> = {
		lobby: 'Lobby',
		countdown: 'Get ready',
		question: 'Question',
		reveal: 'Answer',
		break: 'Between rounds',
		finished: 'Final scores'
	}
	const roomDescription = $derived(
		`A live trivia room for ${data.org.name}. Answer on your own screen while the score keeps up.`
	)
	const totalRounds = $derived(Math.max(1, data.game.rounds ?? 1))
	const questionsPerRound = $derived(data.game.questionsPerRound ?? totalQuestions)
	const roundSettings = $derived(
		(data.game.roundSettings as RoundSetting[] | null) ?? [
			{
				category: data.game.category,
				difficulties: data.game.difficulty ? [data.game.difficulty] : []
			}
		]
	)

	const isHost = $derived(hostUserId === data.currentUser.id)
	const hostPlayer = $derived(players.find((player) => player.userId === hostUserId))
	const hostIsAway = $derived(!hostPlayer?.connected)
	// Owners and admins can step in when the host never showed up or has dropped.
	const canTakeOver = $derived(data.canManage && !isHost && hostIsAway && phase !== 'finished')
	const totalConnected = $derived(players.filter((player) => player.connected).length)
	const canInvite = $derived((isHost || data.canManage) && phase !== 'finished')
	keepScreenAwake(() => phase !== 'finished')
	const leaderboardDate = $derived(
		new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(
			new Date()
		)
	)

	const scoreboard = $derived(
		gameBoard({
			group: data.org.name,
			date: formatDate(data.game.endedAt ?? new Date()),
			speedScoring: data.game.speedScoring,
			userId: data.currentUser.id,
			rows: leaderboard
		})
	)

	const podium = $derived(
		[
			{ row: leaderboard[1], place: 2 },
			{ row: leaderboard[0], place: 1 },
			{ row: leaderboard[2], place: 3 }
		].filter((spot): spot is { row: LeaderResult; place: number } => Boolean(spot.row))
	)

	function initialsFor(name: string): string {
		return (
			name
				.split(/[\s@.]+/)
				.filter(Boolean)
				.slice(0, 2)
				.map((part) => part[0]?.toUpperCase() ?? '')
				.join('') || '?'
		)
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
			players = players.map((player, idx) => (idx === index ? { ...player, ...partial } : player))
		}
	}

	/** Each player hears how their own answer went; running out of time counts as a miss. */
	function playVerdict(results: PlayerResult[]) {
		const mine = results.find((result) => result.userId === data.currentUser.id)
		if (!mine) return
		if (mine.answeredCorrectly) playCorrect()
		else playWrong()
	}

	function handleEvent(payload: ServerEvent) {
		switch (payload.type) {
			case 'game:state': {
				// Sent on every (re)connect: put the screen exactly where the game is.
				syncClock(payload.serverNow)
				phase = payload.phase
				pausedAt = payload.paused ? Date.now() : null
				connectionError = ''
				hostUserId = payload.hostUserId
				totalQuestions = payload.totalQuestions || totalQuestions
				players = payload.players
				roundNumber = payload.rounds.roundNumber
				questionInRound = payload.currentQuestionIndex % payload.rounds.questionsPerRound
				roundBreak = payload.roundBreak ? localRoundBreak(payload.roundBreak) : null
				const live = payload.liveQuestion
				if (live) {
					currentQuestion = live.question
					roundNumber = live.roundNumber
					questionInRound = live.questionInRound
					questionDurationSeconds = live.timerSeconds
					questionEndsAt = toLocalTime(live.endsAt)
					answeredCount = live.answeredCount
					selectedAnswer = live.yourAnswer
					hasAnswered = live.yourAnswer !== null
				}
				revealAnswer = payload.reveal?.correctAnswer ?? null
				revealResults = payload.reveal?.playerResults ?? []
				if (payload.countdownEndsAt) countdownEndsAt = toLocalTime(payload.countdownEndsAt)
				if (payload.leaderboard) leaderboard = payload.leaderboard
				updateTimeLeft()
				return
			}
			case 'game:round-break': {
				const { type: _type, serverNow, ...details } = payload
				syncClock(serverNow)
				phase = 'break'
				roundBreak = localRoundBreak(details)
				return
			}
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
			case 'game:countdown':
				syncClock(payload.serverNow)
				countdownEndsAt = toLocalTime(payload.endsAt)
				phase = 'countdown'
				updateTimeLeft()
				playGong()
				window.scrollTo({ top: 0 })
				return
			case 'game:question-start':
				phase = 'question'
				currentQuestion = payload.question
				totalQuestions = payload.totalQuestions
				roundNumber = payload.roundNumber
				questionInRound = payload.questionInRound
				roundBreak = null
				questionDurationSeconds = payload.timerSeconds
				syncClock(payload.serverNow)
				questionEndsAt = toLocalTime(payload.endsAt)
				selectedAnswer = null
				hasAnswered = false
				answeredCount = 0
				revealAnswer = null
				revealResults = []
				updateTimeLeft()
				window.scrollTo({ top: 0 })
				return
			case 'game:answer-received':
				answeredCount = payload.answeredCount
				if (payload.answeredCount >= payload.totalPlayers) {
					questionEndsAt = Date.now() // everyone's in: the reveal is on its way
					updateTimeLeft()
				}
				return
			case 'game:reveal':
				phase = 'reveal'
				revealAnswer = payload.correctAnswer
				revealResults = payload.playerResults
				updateTimeLeft()
				playVerdict(payload.playerResults)
				return
			case 'game:finished':
				phase = 'finished'
				pausedAt = null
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
			connectionError = 'The game server address (PUBLIC_PARTYKIT_HOST) is not configured'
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

		// Dropped connections reconnect on their own; the server then sends the current state.
		socket.addEventListener('open', () => {
			connectionLost = false
		})

		socket.addEventListener('close', (event) => {
			if (event.code === 4001 || event.code === 4003) {
				// Refused by the server (not in this game, or removed by the host): don't retry.
				connectionError =
					event.code === 4003 ? 'The host removed you from this game.' : "You're not in this game."
				socket?.close()
				return
			}
			connectionLost = true
		})
	}

	function selectAnswer(choice: string) {
		if (hasAnswered || phase === 'reveal' || paused) return
		selectedAnswer = choice
		hasAnswered = true
		sendEvent({ type: 'player:answer', answer: choice })
	}

	onMount(() => {
		void connect()
		// Count down to the server's closing time rather than ticking a local counter.
		const timerHandle = setInterval(updateTimeLeft, 250)

		return () => {
			socket?.close()
			clearInterval(timerHandle)
		}
	})
</script>

<svelte:head>
	<title>{phaseTitle[phase]} · {data.org.name} · Trivia Battle</title>
	<meta name="description" content={roomDescription} />
</svelte:head>

<section
	class="gamePage"
	class:playing={phase === 'countdown' || phase === 'question' || phase === 'reveal'}
>
	<div class="gameBar">
		<a class="backLink" href={resolve('/(app)/orgs/[orgSlug]', { orgSlug: data.org.slug })}
			>← {data.org.name}</a
		>
		<span class="connection" class:offline={!!connectionError || connectionLost}>
			<span class="dot" aria-hidden="true"></span>
			{connectionError
				? 'Connection problem'
				: connectionLost
					? 'Reconnecting…'
					: `${players.length} ${players.length === 1 ? 'player' : 'players'} in the game`}
		</span>
		{#if canInvite}
			<button class="buttonGhost" type="button" onclick={() => (inviteOpen = true)}>
				Invite players
			</button>
		{/if}
	</div>

	{#if connectionError}
		<p class="status buttonDanger" role="alert">{connectionError}</p>
	{/if}

	{#if isHost && phase !== 'lobby' && phase !== 'finished'}
		<HostControls {paused} send={sendEvent} />
	{/if}

	{#if paused && phase !== 'question'}
		<PausedNotice compact />
	{/if}

	{#if phase === 'lobby'}
		<div class="lobby">
			<section class="lobbyIntro">
				<div class="eyebrowRow">
					<div class="bulbs" aria-hidden="true">
						<span></span><span></span><span></span><span></span><span></span>
					</div>
					<span class="eyebrow eyebrowAccent"
						>Lobby · {isHost ? "You're hosting" : 'Waiting on host'}</span
					>
				</div>
				<h1 class="display lobbyTitle">
					{#if isHost}Waiting<br />for the<br />crowd{:else}Get<br />ready<br />to play{/if}
				</h1>
				<p class="lede">
					{isHost
						? 'Invite the group members who are signed in, or they can join from their home screen. Start whenever everyone is in.'
						: 'The host will start the game when everyone has joined. Questions appear here automatically.'}
				</p>
				<dl class="settings">
					<div>
						<dt>Rounds</dt>
						<dd>{totalRounds}</dd>
					</div>
					<div>
						<dt>Per round</dt>
						<dd>{questionsPerRound} questions</dd>
					</div>
					<div>
						<dt>Per question</dt>
						<dd>{data.game.timerSeconds} sec</dd>
					</div>
					<div>
						<dt>Scoring</dt>
						<dd>{data.game.speedScoring ? 'Speed' : 'Standard'}</dd>
					</div>
				</dl>
				<ol class="lineup" aria-label="Rounds">
					{#each roundSettings.slice(0, totalRounds) as setting, index (index)}
						<li>
							<span class="lineupNumber">R{index + 1}</span>
							<span>{roundSettingLabel(setting)}</span>
						</li>
					{/each}
				</ol>
				{#if data.game.speedScoring}
					<p class="muted">
						Speed scoring is on: answer fast. After the first 2 seconds a correct answer is worth
						less, down to half at the buzzer.
					</p>
				{/if}
			</section>

			<section class="playersPanel" aria-labelledby="players-h">
				<div class="panelHead">
					<h2 id="players-h">Players</h2>
					<span class="muted"
						><strong class="countBig">{players.length}</strong>
						{players.length === 1 ? 'player' : 'players'} in the game · {totalConnected} connected</span
					>
				</div>

				<ul class="playerGrid">
					{#each players as player, index (player.userId)}
						<li
							class="player"
							class:isHost={player.userId === hostUserId}
							class:isOffline={!player.connected}
						>
							<span class="avatar avatar{index % 4}" aria-hidden="true"
								>{initialsFor(player.displayName)}</span
							>
							<span class="playerMeta">
								<span class="playerName">{player.displayName}</span>
								<span class="playerState">
									{player.userId === hostUserId ? 'Host' : player.connected ? 'Ready' : 'Offline'}
								</span>
							</span>
						</li>
					{/each}
				</ul>

				<div class="panelFoot">
					{#if isHost}
						<span class="muted">
							{totalConnected < MIN_PLAYERS_TO_START
								? `Need at least ${MIN_PLAYERS_TO_START} connected player${MIN_PLAYERS_TO_START === 1 ? '' : 's'} to start.`
								: 'Everyone connected is ready to play.'}
						</span>
						<button
							class="buttonPrimary startButton"
							disabled={totalConnected < MIN_PLAYERS_TO_START}
							onclick={() => sendEvent({ type: 'host:start' })}
						>
							Start game
						</button>
					{:else if canTakeOver}
						<span class="muted">The host isn't here. As a group admin you can run this game.</span>
						<button class="buttonPrimary" onclick={() => sendEvent({ type: 'host:claim' })}>
							Take over hosting
						</button>
					{:else}
						<span class="muted">Waiting for the host to start…</span>
					{/if}
					{#if isHost || data.canManage}
						<a
							class="buttonGhost"
							href={resolve('/(app)/orgs/[orgSlug]/games/[gameId]/screen', {
								orgSlug: data.org.slug,
								gameId: data.game.id
							})}
							target="_blank"
							rel="noopener">Open TV screen</a
						>
						<form
							method="POST"
							action="?/cancel"
							use:enhance={({ cancel }) => {
								if (!confirm('Cancel this game for everyone?')) cancel()
							}}
						>
							<button class="buttonGhost" type="submit">Cancel game</button>
						</form>
					{/if}
				</div>
			</section>
		</div>
	{:else if phase === 'countdown'}
		<Countdown secondsLeft={timeLeft} />
	{:else if phase === 'break' && roundBreak}
		<RoundBreakView
			{roundBreak}
			currentUserId={data.currentUser.id}
			{isHost}
			{paused}
			onNextRound={() => sendEvent({ type: 'host:next-round' })}
		/>
	{:else if phase === 'question' && paused}
		<!-- The question stays hidden, so a pause isn't extra thinking time. -->
		<PausedNotice />
	{:else if phase === 'question' || phase === 'reveal'}
		<QuestionPanel
			{phase}
			questionIndex={questionInRound}
			totalQuestions={questionsPerRound}
			{roundNumber}
			{totalRounds}
			{questionDurationSeconds}
			speedScoring={data.game.speedScoring}
			currentUserId={data.currentUser.id}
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
		<div class="results">
			<section class="resultsHero">
				<div class="eyebrowRow">
					<div class="bulbs" aria-hidden="true">
						<span></span><span></span><span></span><span></span><span></span>
					</div>
					<span class="eyebrow eyebrowAccent"
						>Final scores · {getCategoryLabel()} · {leaderboardDate}{data.game.speedScoring
							? ' · Speed scoring'
							: ''}</span
					>
				</div>
				{#if leaderboard.length > 0}
					<h1 class="display resultsTitle">
						{leaderboard[0].displayName}<br /><span class="accent">takes it</span>
					</h1>
					<div class="podium">
						{#each podium as spot (spot.row.userId)}
							<div class="podiumSpot">
								<span class="podiumName">{spot.row.displayName}</span>
								<div class="podiumBlock podium{spot.place}">
									<span class="podiumPlace">{spot.place}</span>
									<span class="podiumScore">{spot.row.score} pts</span>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<h1 class="display resultsTitle">Game<br /><span class="accent">over</span></h1>
				{/if}
			</section>

			<section class="scoreboard" aria-labelledby="scoreboard-h">
				<h2 id="scoreboard-h">Scoreboard</h2>
				<div class="tableWrap">
					<table>
						<thead>
							<tr>
								<th scope="col">#</th>
								<th scope="col">Player</th>
								<th scope="col" class="num">Correct</th>
								<th scope="col" class="num">Score</th>
							</tr>
						</thead>
						<tbody>
							{#each leaderboard as row, index (row.userId)}
								<tr class:winner={index === 0} class:me={row.userId === data.currentUser.id}>
									<td>{index + 1}</td>
									<td class="playerCell">
										{row.displayName}
										{#if row.userId === data.currentUser.id}<span class="you">(you)</span>{/if}
									</td>
									<td class="num muted"
										>{row.correctAnswers} / {totalQuestions} · {getAccuracyPercent(row)}</td
									>
									<td class="num scoreCell">{row.score}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<div class="resultsActions">
					<ShareScoresButton {scoreboard} orgSlug={data.org.slug} />
					{#if data.canManage}
						<a
							class="buttonPrimary"
							href={resolve('/(app)/orgs/[orgSlug]/games/new', { orgSlug: data.org.slug })}
							>Play again</a
						>
					{/if}
					<a class="buttonGhost" href={resolve('/(app)/orgs/[orgSlug]', { orgSlug: data.org.slug })}
						>Back to group</a
					>
				</div>
			</section>
		</div>
	{/if}
</section>

<InvitePlayersModal
	open={inviteOpen}
	candidates={data.candidates}
	inGameIds={players.map((player) => player.userId)}
	onclose={() => (inviteOpen = false)}
/>

<style>
	.gamePage {
		max-width: 1280px;
		margin: 0 auto;
		padding: 2rem 2rem 4rem;
		display: grid;
		gap: 2rem;
	}

	.gameBar {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
	}

	.backLink {
		font-weight: 600;
		color: var(--textSoft);
	}

	.connection {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--successText);
	}

	.connection .dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: currentColor;
	}

	.connection.offline {
		color: var(--dangerText);
	}

	.eyebrowRow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.9rem;
	}

	.lede {
		font-size: 1.125rem;
		line-height: 1.55;
		color: var(--textSoft);
		max-width: 440px;
	}

	/* Lobby */
	.lobby {
		display: flex;
		flex-wrap: wrap;
		gap: 3rem;
		align-items: flex-start;
	}

	.lobbyIntro {
		flex: 1 1 400px;
		min-width: 0;
		display: grid;
		gap: 1.75rem;
	}

	.lobbyTitle {
		font-size: clamp(4rem, 7vw, 6rem);
	}

	.settings {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.settings div {
		background: var(--surface);
		padding: 1.1rem 1.25rem;
	}

	.settings dt {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.settings dd {
		margin: 0.35rem 0 0;
		font-family: var(--fontDisplay);
		font-weight: 800;
		font-size: 1.75rem;
		text-transform: uppercase;
	}

	.playersPanel {
		flex: 1.4 1 520px;
		min-width: 0;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 1.75rem;
		display: grid;
		gap: 1.35rem;
	}

	.panelHead {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}

	.countBig {
		color: var(--text);
		font-size: 1.25rem;
	}

	.playerGrid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 0.75rem;
	}

	.player {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem;
		background: var(--surfaceHover);
		border: 1px solid transparent;
		border-radius: var(--radius);
	}

	.player.isHost {
		border-color: var(--marquee);
	}

	.player.isOffline {
		background: transparent;
		border: 1px dashed var(--lineStrong);
		color: var(--muted);
	}

	.player.isOffline .avatar {
		background: transparent;
		border: 2px solid var(--lineStrong);
		color: var(--muted);
	}

	.avatar {
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-weight: 800;
		color: var(--onAccent);
	}

	.avatar0 {
		background: var(--marquee);
	}
	.avatar1 {
		background: var(--flame);
	}
	.avatar2 {
		background: var(--cyan);
	}
	.avatar3 {
		background: var(--lilac);
	}

	.playerMeta {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.playerName {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.playerState {
		font-size: 0.8125rem;
		color: var(--successText);
	}

	.player.isHost .playerState {
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accentText);
	}

	.player.isOffline .playerState {
		color: var(--muted);
	}

	.panelFoot {
		border-top: 1px solid var(--line);
		padding-top: 1.35rem;
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
	}

	.startButton {
		min-height: 56px;
		padding: 1rem 2.1rem;
		font-size: 1.125rem;
	}

	/* Results */
	.results {
		display: flex;
		flex-wrap: wrap;
		gap: 3.5rem;
		align-items: flex-end;
	}

	.resultsHero {
		flex: 1 1 500px;
		min-width: 0;
		display: grid;
		gap: 2rem;
	}

	.resultsTitle {
		font-size: clamp(4rem, 7.5vw, 6.5rem);
		overflow-wrap: anywhere;
	}

	.podium {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
		align-items: end;
	}

	.podiumSpot {
		display: grid;
		gap: 0.6rem;
		text-align: center;
	}

	.podiumName {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.podiumBlock {
		border-radius: 4px 4px 0 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.25rem;
		background: var(--surfaceHover);
		color: var(--textSoft);
	}

	.podium1 {
		height: 210px;
		background: var(--marquee);
		color: var(--onAccent);
		font-weight: 700;
	}

	.podium2 {
		height: 150px;
		background: var(--surfaceRaised);
		color: var(--text);
	}

	.podium3 {
		height: 110px;
		background: color-mix(in srgb, var(--flame) 18%, var(--surfaceHover));
		color: var(--text);
	}

	.podiumPlace {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 3.5rem;
		line-height: 1;
		color: inherit;
	}

	.podium1 .podiumPlace {
		font-size: 4.5rem;
	}

	.podiumScore {
		font-size: 0.9375rem;
	}

	.scoreboard {
		flex: 1 1 460px;
		min-width: 0;
		display: grid;
		gap: 1rem;
	}

	.tableWrap {
		overflow-x: auto;
	}

	.num {
		text-align: right;
	}

	tr.winner {
		background: var(--surface);
	}

	tr.winner td:first-child {
		color: var(--accentText);
	}

	.playerCell,
	.scoreCell {
		font-weight: 700;
	}

	.you {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--accentText);
		margin-left: 0.25rem;
	}

	.resultsActions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}

	@media (max-width: 760px) {
		.gamePage {
			padding: 1.25rem 1.25rem 3rem;
		}

		/* While a question is up, give the whole phone screen to the game. */
		:global(.appShell:has(.gamePage.playing) :is(.appHeader, .appFooter)) {
			display: none;
		}

		.gamePage.playing {
			padding: 0.6rem 1rem 1rem;
			gap: 0.75rem;
		}

		.playing .gameBar {
			flex-wrap: nowrap;
			gap: 0.75rem;
		}

		.playing .connection:not(.offline) {
			display: none;
		}

		.playing .gameBar button {
			min-height: 36px;
			padding: 0.3rem 0.75rem;
			font-size: 0.875rem;
		}
	}

	.lineup {
		display: grid;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.lineup li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-weight: 600;
		color: var(--textSoft);
	}

	.lineupNumber {
		min-width: 2.5rem;
		font-family: var(--fontDisplay);
		font-size: 1.25rem;
		font-weight: 900;
		color: var(--accentText);
	}
</style>
