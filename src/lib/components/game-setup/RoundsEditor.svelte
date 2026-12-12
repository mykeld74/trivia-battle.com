<script lang="ts">
	import { availableFor, roundKey, type Availability, type RoundDraft } from '$lib/game-setup'
	import DifficultyPicker from './DifficultyPicker.svelte'

	type Props = {
		rounds: RoundDraft[]
		sameForAll: boolean
		questionsPerRound: number
		categories: string[]
		availability: Availability[]
	}

	let {
		rounds = $bindable(),
		sameForAll = $bindable(),
		questionsPerRound,
		categories,
		availability
	}: Props = $props()

	const visibleRounds = $derived(sameForAll ? rounds.slice(0, 1) : rounds)

	// Rounds with identical filters draw from the same pool, so count their demand together.
	function shortfall(round: RoundDraft): boolean {
		const matching = rounds.filter((other) => roundKey(other) === roundKey(round)).length
		const demand = (sameForAll ? rounds.length : matching) * questionsPerRound
		return availableFor(availability, round) < demand
	}
</script>

<div class="rounds">
	<div class="table" role="table" aria-label="Round settings">
		<div class="row head" role="row">
			<span role="columnheader">Round</span>
			<span role="columnheader">Category</span>
			<span role="columnheader">Difficulty <span class="pts">· points each</span></span>
			<span role="columnheader" class="supplyHead">Available</span>
		</div>

		{#each visibleRounds as round, index (index)}
			{@const name = sameForAll ? 'All rounds' : `Round ${index + 1}`}
			{@const short = shortfall(round)}
			<div class="row" class:short role="row">
				<span class="number" role="cell">{sameForAll ? 'All' : index + 1}</span>
				<span role="cell">
					<select bind:value={round.category} aria-label={`${name} category`}>
						<option value="">Any category</option>
						{#each categories as category (category)}
							<option value={category}>{category}</option>
						{/each}
					</select>
				</span>
				<span role="cell">
					<DifficultyPicker bind:selected={round.difficulties} label={`${name} difficulty`} />
				</span>
				<span class="supply" role="cell" aria-live="polite">
					<span
						><strong>{availableFor(availability, round)}</strong><span class="unit">
							questions available</span
						></span
					>
					{#if short}<em>Not enough</em>{/if}
				</span>
			</div>
		{/each}
	</div>

	<label class="check">
		<input type="checkbox" bind:checked={sameForAll} />
		Use the same category and difficulty for every round
	</label>

	<!-- Posted per round, in order; when "same" is on every round copies the first. -->
	{#each rounds as _, index (index)}
		{@const source = sameForAll ? rounds[0] : rounds[index]}
		<input type="hidden" name="roundCategory" value={source.category} />
		<input type="hidden" name="roundDifficulty" value={source.difficulties.join(',')} />
	{/each}
</div>

<style>
	.rounds {
		display: grid;
		gap: 1rem;
		/* The card is often much narrower than the window, so size the table by its own width. */
		container-type: inline-size;
	}

	.table {
		display: grid;
		border: 1px solid var(--line);
		border-radius: var(--radiusSmall);
		overflow: hidden;
	}

	.row {
		display: grid;
		grid-template-columns: 3.5rem minmax(10rem, 1fr) minmax(17rem, auto) 6.5rem;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1rem;
		border-top: 1px solid var(--line);
		border-left: 4px solid transparent;
	}

	.row.head {
		padding-block: 0.6rem;
		border-top: 0;
		background: var(--surfaceRaised);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.pts {
		letter-spacing: 0.06em;
		text-transform: none;
		font-weight: 600;
	}

	.row.short {
		border-left-color: var(--flame);
	}

	.number {
		font-family: var(--fontDisplay);
		font-size: 1.75rem;
		font-weight: 900;
		color: var(--accentText);
	}

	select {
		min-height: 44px;
		padding-block: 0.5rem;
	}

	.supplyHead,
	.supply {
		text-align: right;
	}

	.supply {
		display: grid;
		font-variant-numeric: tabular-nums;
	}

	/* Only needed once the column heading is hidden. */
	.unit {
		display: none;
		font-size: 0.8125rem;
		color: var(--muted);
	}

	.supply strong {
		font-size: 1.1rem;
	}

	.supply em {
		font-size: 0.75rem;
		font-style: normal;
		font-weight: 700;
		color: var(--dangerText);
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 600;
		color: var(--textSoft);
	}

	@container (max-width: 44rem) {
		.row {
			grid-template-columns: 2.5rem minmax(0, 1fr);
		}

		.row.head {
			display: none;
		}

		.row > :nth-child(3),
		.row > :nth-child(4) {
			grid-column: 2;
		}

		.supply {
			text-align: left;
		}

		.unit {
			display: inline;
			margin-left: 0.4rem;
		}
	}

	/* On phones the difficulty buttons need the full width of the row. */
	@container (max-width: 22rem) {
		.row > :nth-child(3) {
			grid-column: 1 / -1;
		}
	}
</style>
