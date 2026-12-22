<script lang="ts">
	import { categoryArt } from '$lib/category-art'
	import type { RoundDraft } from '$lib/game-setup'

	type Props = {
		rounds: RoundDraft[]
		/** One line under each category saying what the round will ask. */
		notes: string[]
		active: number
		canAdd: boolean
		onadd: () => void
		onremove: (index: number) => void
	}

	let { rounds, notes, active = $bindable(), canAdd, onadd, onremove }: Props = $props()
</script>

<ol class="cards">
	{#each rounds as round, index (index)}
		<li class="slot">
			<button
				type="button"
				class="round"
				class:active={active === index}
				aria-pressed={active === index}
				onclick={() => (active = index)}
			>
				<img src={categoryArt(round.category)} alt="" width="48" height="48" />
				<span class="text">
					<span class="eyebrow">Round {index + 1}</span>
					<strong>{round.category || 'Any category'}</strong>
					<span class="muted note">{notes[index]}</span>
				</span>
			</button>
			{#if rounds.length > 1}
				<button
					type="button"
					class="remove"
					aria-label={`Remove round ${index + 1}`}
					onclick={() => onremove(index)}
				>
					×
				</button>
			{/if}
		</li>
	{/each}
	{#if canAdd}
		<li class="slot">
			<button type="button" class="add" onclick={onadd}>+ Add round</button>
		</li>
	{/if}
</ol>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.slot {
		position: relative;
		display: grid;
	}

	.round {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr);
		align-content: start;
		align-items: start;
		justify-content: stretch;
		gap: 0.75rem;
		padding: 1rem 2.5rem 1rem 0.75rem;
		background: var(--surface);
		text-align: left;
	}

	.round.active,
	.round.active:hover:not(:disabled) {
		border-color: var(--marquee);
		background: var(--surfaceRaised);
	}

	.text {
		display: grid;
		gap: 0.25rem;
	}

	.active .eyebrow {
		color: var(--accentText);
	}

	strong {
		font-size: 1.15rem;
		line-height: 1.2;
	}

	.note {
		font-size: 0.85rem;
		font-weight: 500;
	}

	.remove {
		position: absolute;
		top: 0.25rem;
		right: 0.25rem;
		width: 44px;
		padding: 0;
		border: 0;
		color: var(--muted);
		font-size: 1.4rem;
	}

	.add {
		min-height: 6.5rem;
		border-style: dashed;
		color: var(--muted);
	}
</style>
