<script lang="ts">
	import { DIFFICULTIES } from '$lib/game-setup'
	import { mixTotal, setMix, type Mix } from '$lib/question-mix'

	type Props = {
		mix: Mix
		/** True when the host has changed the counts from the standard mix. */
		custom: boolean
		onchange: (mix: Mix | null) => void
	}

	let { mix, custom, onchange }: Props = $props()

	const total = $derived(mixTotal(mix))
</script>

<div class="picker">
	{#each DIFFICULTIES as { value, label, points } (value)}
		<label class="row {value}">
			<span class="name">{label} <span class="muted">{points} pts</span></span>
			<input
				type="range"
				min="0"
				max={total}
				value={mix[value]}
				aria-valuetext={`${mix[value]} of ${total} questions`}
				oninput={(event) => onchange(setMix(mix, value, event.currentTarget.valueAsNumber))}
			/>
			<strong>{mix[value]}</strong>
		</label>
	{/each}
	<p class="muted note">
		The round stays at {total} questions, so moving one slider moves another.
		{#if custom}
			<button type="button" class="reset" onclick={() => onchange(null)}>Use standard mix</button>
		{/if}
	</p>
</div>

<style>
	.picker {
		display: grid;
		gap: 0.5rem;
		max-width: 36rem;
	}

	.row {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr) 2.5rem;
		align-items: center;
		gap: 1rem;
	}

	.easy {
		--level: var(--success);
	}

	.medium {
		--level: var(--marquee);
	}

	.hard {
		--level: var(--flame);
	}

	.name {
		font-weight: 700;
	}

	.name span {
		font-size: 0.8rem;
		font-weight: 500;
	}

	input {
		width: 100%;
		min-height: 44px;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		accent-color: var(--level);
		cursor: pointer;
	}

	strong {
		font-family: var(--fontDisplay);
		font-size: 1.75rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	.note {
		font-size: 0.85rem;
	}

	.reset {
		min-height: 44px;
		padding: 0;
		border: 0;
		color: var(--accentText);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	/* Phones: the name sits above its slider. */
	@media (max-width: 520px) {
		.row {
			grid-template-columns: minmax(0, 1fr) 2.5rem;
			gap: 0 0.75rem;
		}

		.name {
			grid-column: 1 / -1;
		}
	}
</style>
