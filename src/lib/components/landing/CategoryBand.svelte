<script lang="ts">
	import Modal from '$lib/components/Modal.svelte'
	import type { CategoryCount } from '$lib/trivia'

	const FEATURED_COUNT = 9

	/** Sorted biggest first; the band shows the largest few, the modal lists them all A–Z. */
	let { categories }: { categories: CategoryCount[] } = $props()

	let showAll = $state(false)

	const featured = $derived(categories.slice(0, FEATURED_COUNT))
	const hasMore = $derived(categories.length > FEATURED_COUNT)
	const alphabetical = $derived(
		[...categories].sort((a, b) => a.category.localeCompare(b.category))
	)
</script>

<section id="categories" class="band" aria-label="Categories">
	<div class="bandInner">
		<ul class="categoryList">
			{#each featured as { category } (category)}
				<li>{category}</li>
			{/each}
			{#if hasMore}
				<li class="more">…and many more!</li>
			{/if}
		</ul>
		<button class="buttonGhost" type="button" onclick={() => (showAll = true)}>
			View all {categories.length} categories
		</button>
	</div>
</section>

<Modal
	open={showAll}
	title="{categories.length} categories"
	onclose={() => (showAll = false)}
	width="44rem"
>
	<ul class="allCategories">
		{#each alphabetical as { category, questions } (category)}
			<li>
				<span>{category}</span>
				<span class="count">{questions.toLocaleString('en-US')}</span>
			</li>
		{/each}
	</ul>
	<p class="note">Numbers show how many questions each category has. New ones are added often.</p>
</Modal>

<style>
	.band {
		background: var(--bgBand);
		border-block: 1px solid var(--line);
	}

	.bandInner {
		display: grid;
		justify-items: center;
		gap: 1.25rem;
		max-width: 1200px;
		margin: 0 auto;
		padding: 1.75rem clamp(1.25rem, 4vw, 2rem);
	}

	.categoryList {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.25rem;
		justify-content: center;
		font-family: var(--fontDisplay);
		font-weight: 800;
		font-size: clamp(1.125rem, 2vw, 1.5rem);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}

	.categoryList li {
		white-space: nowrap;
	}

	.categoryList li:not(:last-child)::after {
		content: '✦' / '';
		margin-left: 1.25rem;
		color: var(--accentText);
	}

	.categoryList .more {
		color: var(--accentText);
	}

	.allCategories {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 0.25rem 1.25rem;
	}

	.allCategories li {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.75rem;
		padding-block: 0.45rem;
		border-bottom: 1px solid var(--line);
	}

	.count {
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.note {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--muted);
	}
</style>
