<script lang="ts">
	import { onMount } from 'svelte'
	import { roundSettingLabel } from '$lib/game-setup'
	import type { RoundBreak } from '$lib/partykit-events'

	type Props = {
		roundBreak: RoundBreak
		currentUserId: string
		isHost: boolean
		paused: boolean
		onNextRound: () => void
	}

	let { roundBreak, currentUserId, isHost, paused, onNextRound }: Props = $props()

	let now = $state(Date.now())
	const secondsLeft = $derived(Math.max(0, Math.ceil((roundBreak.autoStartAt - now) / 1000)))

	onMount(() => {
		const tick = setInterval(() => (now = Date.now()), 500)
		return () => clearInterval(tick)
	})
</script>

<div class="break">
	<section class="intro">
		<p class="eyebrow eyebrowAccent">
			Round {roundBreak.roundNumber} of {roundBreak.totalRounds} complete
		</p>
		<h1 class="display heading">
			Up next<br /><span class="accent">Round {roundBreak.nextRound.roundNumber}</span>
		</h1>
		<p class="next">{roundSettingLabel(roundBreak.nextRound)}</p>
		<div class="actions">
			{#if isHost && !paused}
				<button class="buttonPrimary" onclick={onNextRound}>
					Start round {roundBreak.nextRound.roundNumber}
				</button>
			{/if}
			{#if !paused}
				<span class="muted">Starts automatically in {secondsLeft}s</span>
			{/if}
		</div>
	</section>

	<section class="standings" aria-labelledby="standings-h">
		<h2 id="standings-h">Standings</h2>
		<ol>
			{#each roundBreak.standings as row, index (row.userId)}
				<li class:me={row.userId === currentUserId} class:leader={index === 0}>
					<span class="place">{index + 1}</span>
					<span class="name">{row.displayName}</span>
					<span class="gain">+{row.roundPoints}</span>
					<span class="score">{row.score}</span>
				</li>
			{/each}
		</ol>
	</section>
</div>

<style>
	.break {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 2.5rem;
		align-items: start;
	}

	@media (max-width: 900px) {
		.break {
			grid-template-columns: 1fr;
		}
	}

	.intro {
		display: grid;
		gap: 1.25rem;
	}

	.heading {
		font-size: clamp(3rem, 8vw, 6rem);
	}

	.next {
		font-size: 1.35rem;
		font-weight: 700;
		color: var(--textSoft);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}

	.standings {
		padding: 1.5rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}

	ol {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
	}

	li {
		display: grid;
		grid-template-columns: 2.5rem 1fr auto 4rem;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 0.5rem;
		border-bottom: 1px solid var(--line);
	}

	li:last-child {
		border-bottom: 0;
	}

	li.me {
		background: color-mix(in srgb, var(--marquee) 10%, transparent);
	}

	.place,
	.score {
		font-family: var(--fontDisplay);
		font-size: 1.5rem;
		font-weight: 900;
	}

	.leader .place {
		color: var(--accentText);
	}

	.name {
		font-weight: 700;
	}

	.gain {
		color: var(--successText);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.score {
		text-align: right;
	}
</style>
