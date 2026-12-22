<script lang="ts">
	import { resolve } from '$app/paths'
	import { enhance } from '$app/forms'
	import CategoryPicker from '$lib/components/game-setup/CategoryPicker.svelte'
	import MixPicker from '$lib/components/game-setup/MixPicker.svelte'
	import RoundCards from '$lib/components/game-setup/RoundCards.svelte'
	import SetupBar from '$lib/components/game-setup/SetupBar.svelte'
	import SpeedScoringToggle from '$lib/components/game-setup/SpeedScoringToggle.svelte'
	import {
		availableFor,
		DIFFICULTIES,
		maxQuestionsForRound,
		mixLabel,
		newRoundDraft,
		type RoundDraft
	} from '$lib/game-setup'
	import { mixFor, scaleMix } from '$lib/question-mix'
	import { LENGTH_CHOICES, SURPRISE_ROUNDS, surpriseRounds } from '$lib/round-picks'
	import { untrack } from 'svelte'

	let { data, form } = $props()

	const REVEAL_SECONDS = 4
	const BREAK_SECONDS = 30
	const TIMERS = [10, 15, 20, 30]

	const limits = $derived(data.limits)
	// Start from the lineup of this admin's last game in the group, else one open round.
	const start = untrack(() => data.defaults)
	let rounds = $state<RoundDraft[]>(start.roundDrafts.map((draft) => ({ ...draft })))
	// Full rounds by default, or the longest that fits this many of them.
	let length = $state(
		untrack(() => {
			const max = maxQuestionsForRound(data.limits, start.roundDrafts.length)
			return LENGTH_CHOICES.findLast((choice) => choice <= max) ?? LENGTH_CHOICES[0]
		})
	)
	let timerSeconds = $state(start.timerSeconds)
	let active = $state(0)
	let isSubmitting = $state(false)

	const current = $derived(rounds[active] ?? rounds[0])
	const timers = $derived(
		[...new Set([...TIMERS, start.timerSeconds])]
			.filter((value) => value >= limits.minTimerSeconds && value <= limits.maxTimerSeconds)
			.sort((a, b) => a - b)
	)

	// Each round's counts at the chosen length; its own if the host set them.
	const mixes = $derived(
		rounds.map((round) => (round.mix ? scaleMix(round.mix, length) : mixFor(length)))
	)

	/** What a round can't get, counting other rounds in the same category. '' when it's fine. */
	function shortage(index: number): string {
		const { category, mix } = rounds[index]
		const same = rounds.flatMap((other, at) => (other.category === category ? [at] : []))
		if (!mix) {
			// The standard mix borrows across difficulties, so only the total matters.
			const left = availableFor(data.availability, { category, difficulties: [] })
			return left < same.length * length ? `Only ${left} unused questions left` : ''
		}
		for (const { value } of DIFFICULTIES) {
			const left = availableFor(data.availability, { category, difficulties: [value] })
			const wanted = same.reduce((sum, at) => sum + mixes[at][value], 0)
			if (mixes[index][value] > 0 && left < wanted) return `Only ${left} unused ${value} left`
		}
		return ''
	}

	const notes = $derived(
		rounds.map(
			(round, index) => shortage(index) || (round.mix ? mixLabel(mixes[index]) : 'Mostly medium')
		)
	)

	const fits = (count: number) =>
		count <= limits.maxRounds && count * length <= limits.maxTotalQuestions
	const gamesFull = $derived(data.openGames >= limits.maxActiveGames)
	const tooShort = $derived(rounds.some((_, index) => shortage(index) !== ''))
	const minutes = $derived(
		Math.max(
			1,
			Math.round(
				(rounds.length * length * (timerSeconds + REVEAL_SECONDS) +
					(rounds.length - 1) * BREAK_SECONDS) /
					60
			)
		)
	)

	function addRound() {
		rounds.push(newRoundDraft())
		active = rounds.length - 1
	}

	function removeRound(index: number) {
		rounds.splice(index, 1)
		active = Math.min(active > index ? active - 1 : active, rounds.length - 1)
	}

	function surprise() {
		let count = Math.min(SURPRISE_ROUNDS, limits.maxRounds)
		while (count > 1 && !fits(count)) count -= 1
		rounds = surpriseRounds(count, data.categories)
		active = 0
	}

	function startOver() {
		rounds = [newRoundDraft()]
		active = 0
	}
</script>

<svelte:head>
	<title>Set up a game · {data.org.name} · Trivia Battle</title>
	<meta name="description" content="Pick the rounds and timer for a game in {data.org.name}." />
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

	{#if gamesFull}
		<p class="status buttonDanger" role="alert">
			This group already has {limits.maxActiveGames} games open. Finish one before starting another.
		</p>
	{/if}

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
		<div class="quick">
			<button type="button" onclick={surprise}>Surprise me</button>
			<button type="button" class="quiet" onclick={startOver}>Start over</button>
		</div>

		<RoundCards
			{rounds}
			{notes}
			bind:active
			canAdd={fits(rounds.length + 1)}
			onadd={addRound}
			onremove={removeRound}
		/>

		<section class="card layoutStack" aria-label={`Round ${active + 1} difficulty`}>
			<h2>Round {active + 1} difficulty</h2>
			<MixPicker
				mix={mixes[active] ?? mixes[0]}
				custom={current.mix !== null}
				onchange={(mix) => (current.mix = mix)}
			/>
		</section>

		<section class="card layoutStack" aria-label={`Round ${active + 1} category`}>
			<h2>Round {active + 1} category</h2>
			<CategoryPicker
				categories={data.categories}
				selected={current.category}
				onpick={(category) => (current.category = category)}
			/>
		</section>

		{#if data.isOwner}
			<SpeedScoringToggle {timerSeconds} />
		{/if}

		<input type="hidden" name="rounds" value={rounds.length} />
		{#each rounds as round, index (index)}
			<input type="hidden" name="roundCategory" value={round.category} />
			<input
				type="hidden"
				name="roundMix"
				value={round.mix ? `${mixes[index].easy},${mixes[index].medium},${mixes[index].hard}` : ''}
			/>
		{/each}

		<SetupBar
			rounds={rounds.length}
			bind:length
			bind:timerSeconds
			{timers}
			maxLength={maxQuestionsForRound(limits, rounds.length)}
			{minutes}
			busy={isSubmitting}
			blocked={gamesFull || tooShort || !fits(rounds.length)}
			message={form?.message}
		/>
	</form>
</section>

<style>
	.title {
		font-size: clamp(2.5rem, 6vw, 4.5rem);
	}

	.setup {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}

	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.quiet {
		border-color: transparent;
		color: var(--muted);
	}
</style>
