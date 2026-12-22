<script lang="ts">
	import { categoryArt } from '$lib/category-art'

	type Props = {
		categories: string[]
		selected: string
		onpick: (category: string) => void
	}

	let { categories, selected, onpick }: Props = $props()

	let search = $state('')

	const matches = $derived(
		categories.filter((category) => category.toLowerCase().includes(search.trim().toLowerCase()))
	)
</script>

<div class="picker">
	<input
		type="search"
		bind:value={search}
		placeholder="Search categories"
		aria-label="Search categories"
	/>
	<div class="tiles" role="group" aria-label="Categories">
		{#if !search.trim()}
			<button type="button" class="tile" aria-pressed={selected === ''} onclick={() => onpick('')}>
				<img src={categoryArt('')} alt="" width="48" height="48" />
				<strong>Any category</strong>
			</button>
		{/if}
		{#each matches as category (category)}
			<button
				type="button"
				class="tile"
				aria-pressed={selected === category}
				onclick={() => onpick(category)}
			>
				<img src={categoryArt(category)} alt="" width="48" height="48" />
				<strong>{category}</strong>
			</button>
		{:else}
			<p class="muted">No category matches “{search}”.</p>
		{/each}
	</div>
</div>

<style>
	.picker {
		display: grid;
		gap: 0.75rem;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9rem), 1fr));
		gap: 0.5rem;
	}

	/* Phones: two to a row, so the list isn't one very long column. */
	@media (max-width: 520px) {
		.tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.tile {
		display: grid;
		justify-items: center;
		align-content: start;
		justify-content: stretch;
		gap: 0.5rem;
		padding: 0.75rem 0.5rem;
		border-width: 1px;
		font-size: 0.9rem;
		line-height: 1.25;
		text-align: center;
	}

	.tile[aria-pressed='true'],
	.tile[aria-pressed='true']:hover:not(:disabled) {
		border-color: var(--marquee);
		background: var(--surfaceHover);
		box-shadow: inset 0 0 0 1px var(--marquee);
	}
</style>
