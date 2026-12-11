<script lang="ts">
	import { resolve } from '$app/paths'
	import { enhance } from '$app/forms'
	import NumberStepper from '$lib/components/game-setup/NumberStepper.svelte'
	import PlayerPicker from '$lib/components/game-setup/PlayerPicker.svelte'
	import RoundsEditor from '$lib/components/game-setup/RoundsEditor.svelte'
	import { DEFAULT_SETUP, GAME_LIMITS, newRoundDraft, type RoundDraft } from '$lib/game-setup'
	import { untrack } from 'svelte'

	let { data, form } = $props()

	const REVEAL_SECONDS = 4
	const BREAK_SECONDS = 30

	// Start from the settings of this admin's last game in the group, else the house defaults.
	const start = untrack(() => data.defaults)
	let roundCount = $state(start.rounds)
	let questionsPerRound = $state(start.questionsPerRound)
	let timerSeconds = $state(start.timerSeconds)
	let sameForAll = $state(start.sameForAll)
	let rounds = $state<RoundDraft[]>(start.roundDrafts.map((draft) => ({ ...draft })))
	let selectedPlayers = $state<string[]>([...start.playerIds])

	function resetToDefaults() {
		roundCount = DEFAULT_SETUP.rounds
		questionsPerRound = DEFAULT_SETUP.questionsPerRound
		timerSeconds = DEFAULT_SETUP.timerSeconds
		sameForAll = DEFAULT_SETUP.sameForAll
		rounds = DEFAULT_SETUP.roundDrafts.map(() => newRoundDraft())
	}
	let isSubmitting = $state(false)

	// Keep one entry per round; new rounds start as a copy of the last one.
	$effect(() => {
		const wanted = roundCount
		if (rounds.length < wanted) {
			const last = rounds[rounds.length - 1] ?? newRoundDraft()
			rounds = [
				...rounds,
				...Array.from({ length: wanted - rounds.length }, () => ({
					category: last.category,
					difficulties: [...last.difficulties]
				}))
			]
		} else if (rounds.length > wanted) {
			rounds = rounds.slice(0, wanted)
		}
	})

	const totalQuestions = $derived(roundCount * questionsPerRound)
	const tooMany = $derived(totalQuestions > GAME_LIMITS.maxTotalQuestions)
	const minutes = $derived(
		Math.max(
			1,
			Math.round(
				(totalQuestions * (timerSeconds + REVEAL_SECONDS) + (roundCount - 1) * BREAK_SECONDS) / 60
			)
		)
	)
</script>

<svelte:head>
	<title>Set up a game · {data.org.name} · Trivia Battle</title>
	<meta
		name="description"
		content="Pick the rounds, the timer, and who's playing in {data.org.name}."
	/>
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent">{data.org.name}</p>
			<h1 class="display title">Set up a game</h1>
		</div>
		<a class="buttonGhost" href={resolve('/(app)/orgs/[orgSlug]', { orgSlug: data.org.slug })}
			>Cancel</a
		>
	</header>

	<form
		method="POST"
		class="setup"
		use:enhance={() => {
			isSubmitting = true
			return async ({ update }) => {
				await update({ reset: false })
				isSubmitting = false
			}
		}}
	>
		<div class="layoutStack main">
			<section class="card layoutStack">
				<div class="formatHead">
					<h2>Format</h2>
					{#if data.defaults.fromLastGame}
						<p class="muted lastNote">
							Starting from your last game's settings.
							<button type="button" class="linkButton" onclick={resetToDefaults}>
								Reset to 3 rounds of 15
							</button>
						</p>
					{/if}
				</div>
				<div class="steppers">
					<NumberStepper
						label="Rounds"
						name="rounds"
						min={1}
						max={GAME_LIMITS.maxRounds}
						bind:value={roundCount}
					/>
					<NumberStepper
						label="Questions per round"
						name="questionsPerRound"
						min={GAME_LIMITS.minQuestionsPerRound}
						max={GAME_LIMITS.maxQuestionsPerRound}
						bind:value={questionsPerRound}
					/>
					<NumberStepper
						label="Time per question"
						name="timerSeconds"
						min={GAME_LIMITS.minTimerSeconds}
						max={GAME_LIMITS.maxTimerSeconds}
						suffix="sec"
						bind:value={timerSeconds}
					/>
				</div>
			</section>

			<section class="card layoutStack">
				<h2>Rounds</h2>
				<RoundsEditor
					bind:rounds
					bind:sameForAll
					{questionsPerRound}
					categories={data.categories}
					availability={data.availability}
				/>
			</section>

			<section class="card layoutStack">
				<h2>Players</h2>
				<PlayerPicker
					members={data.members}
					currentUserId={data.currentUserId}
					bind:selected={selectedPlayers}
					maxOthers={GAME_LIMITS.maxPlayers - 1}
				/>
			</section>
		</div>

		<aside class="card summary">
			<p class="eyebrow">Game summary</p>
			<dl>
				<div>
					<dt>Rounds</dt>
					<dd>{roundCount}</dd>
				</div>
				<div>
					<dt>Questions</dt>
					<dd>{totalQuestions}</dd>
				</div>
				<div>
					<dt>Players</dt>
					<dd>{selectedPlayers.length + 1}</dd>
				</div>
				<div>
					<dt>About</dt>
					<dd>{minutes} min</dd>
				</div>
			</dl>
			<p class="muted note">
				Between rounds everyone sees the standings. The host starts the next round, or it starts on
				its own after {BREAK_SECONDS} seconds.
			</p>
			{#if tooMany}
				<p class="status buttonDanger" role="alert">
					Keep it to {GAME_LIMITS.maxTotalQuestions} questions or fewer.
				</p>
			{/if}
			{#if form?.message}
				<p class="status buttonDanger" role="alert">{form.message}</p>
			{/if}
			<button class="buttonPrimary create" type="submit" disabled={isSubmitting || tooMany}>
				{isSubmitting ? 'Creating…' : 'Create game'}
			</button>
		</aside>
	</form>
</section>

<style>
	.title {
		font-size: clamp(2.5rem, 6vw, 4.5rem);
	}

	.setup {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 1.5rem;
		align-items: start;
	}

	@media (max-width: 900px) {
		.setup {
			grid-template-columns: 1fr;
		}
	}

	.steppers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 1.5rem;
	}

	.summary {
		position: sticky;
		top: 1.5rem;
		display: grid;
		gap: 1rem;
	}

	.summary .eyebrow {
		color: var(--accentText);
	}

	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin: 0;
	}

	dt {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}

	dd {
		margin: 0;
		font-family: var(--fontDisplay);
		font-size: 2rem;
		font-weight: 900;
	}

	.note {
		font-size: 0.9rem;
	}

	.create {
		width: 100%;
	}

	.formatHead {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}

	.lastNote {
		font-size: 0.9rem;
	}

	.linkButton {
		min-height: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accentText);
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.linkButton:hover:not(:disabled) {
		color: var(--text);
	}
</style>
