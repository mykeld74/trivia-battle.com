<script lang="ts">
	import { resolve } from '$app/paths'
	import { enhance } from '$app/forms'
	import NumberStepper from '$lib/components/game-setup/NumberStepper.svelte'
	import RoundsEditor from '$lib/components/game-setup/RoundsEditor.svelte'
	import {
		defaultSetupFor,
		maxQuestionsForRound,
		newRoundDraft,
		type RoundDraft
	} from '$lib/game-setup'
	import { PREBUILT_SIZE } from '$lib/prebuilt'
	import { untrack } from 'svelte'

	let { data, form } = $props()

	const REVEAL_SECONDS = 4
	const BREAK_SECONDS = 30

	// Start from the settings of this admin's last game in the group, else the house defaults.
	const limits = $derived(data.limits)
	const start = untrack(() => data.defaults)
	let roundCount = $state(start.rounds)
	let questionsPerRound = $state(start.questionsPerRound)
	let timerSeconds = $state(start.timerSeconds)
	let sameForAll = $state(start.sameForAll)
	let rounds = $state<RoundDraft[]>(start.roundDrafts.map((draft) => ({ ...draft })))

	function resetToDefaults() {
		const setup = defaultSetupFor(limits)
		roundCount = setup.rounds
		questionsPerRound = setup.questionsPerRound
		timerSeconds = setup.timerSeconds
		sameForAll = setup.sameForAll
		rounds = setup.roundDrafts.map(() => newRoundDraft())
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

	// A pre-built round is a fixed size, so it sets the length of every round in the game.
	const hasPrebuilt = $derived(!sameForAll && rounds.some((round) => round.presetId))
	$effect(() => {
		if (hasPrebuilt) questionsPerRound = PREBUILT_SIZE
	})
	const prebuiltFits = $derived(maxQuestionsForRound(limits, roundCount) >= PREBUILT_SIZE)

	const gamesFull = $derived(data.openGames >= limits.maxActiveGames)
	const questionsMax = $derived(maxQuestionsForRound(limits, roundCount))
	const totalQuestions = $derived(roundCount * questionsPerRound)
	const tooMany = $derived(totalQuestions > limits.maxTotalQuestions)
	const defaultLabel = $derived(
		`Reset to ${defaultSetupFor(limits).rounds} rounds of ${defaultSetupFor(limits).questionsPerRound}`
	)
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
								{defaultLabel}
							</button>
						</p>
					{/if}
				</div>
				<div class="steppers">
					<NumberStepper
						label="Rounds"
						name="rounds"
						min={1}
						max={limits.maxRounds}
						bind:value={roundCount}
					/>
					<NumberStepper
						label="Questions per round"
						name="questionsPerRound"
						min={hasPrebuilt ? PREBUILT_SIZE : limits.minQuestionsPerRound}
						max={hasPrebuilt ? PREBUILT_SIZE : questionsMax}
						hint={hasPrebuilt ? `Set by your pre-built round` : undefined}
						bind:value={questionsPerRound}
					/>
					<NumberStepper
						label="Time per question"
						name="timerSeconds"
						min={limits.minTimerSeconds}
						max={limits.maxTimerSeconds}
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
					prebuilt={data.prebuilt}
					{prebuiltFits}
				/>
			</section>

			<section class="card layoutStack">
				<h2>Players</h2>
				<p class="muted">
					Anyone in {data.org.name} can play. Once the game is created, invite everyone who's signed in
					from the lobby, and they join with one tap.
				</p>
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
					<dt>About</dt>
					<dd>{minutes} min</dd>
				</div>
			</dl>
			<p class="muted note">
				Between rounds everyone sees the standings. The host starts the next round, or it starts on
				its own after {BREAK_SECONDS} seconds.
			</p>
			{#if gamesFull}
				<p class="status buttonDanger" role="alert">
					This group already has {limits.maxActiveGames} games open. Finish one before starting another.
				</p>
			{/if}
			{#if tooMany}
				<p class="status buttonDanger" role="alert">
					Keep it to {limits.maxTotalQuestions} questions or fewer.
				</p>
			{/if}
			{#if form?.message}
				<p class="status buttonDanger" role="alert">{form.message}</p>
			{/if}
			<button
				class="buttonPrimary create"
				type="submit"
				disabled={isSubmitting || tooMany || gamesFull}
			>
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
