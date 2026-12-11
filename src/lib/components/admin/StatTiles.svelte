<script lang="ts">
	type Tile = { label: string; value: number; detail?: string }
	let { tiles }: { tiles: Tile[] } = $props()
</script>

<ul class="statTiles">
	{#each tiles as tile (tile.label)}
		<li class="card">
			<span class="eyebrow">{tile.label}</span>
			<strong>{tile.value.toLocaleString()}</strong>
			{#if tile.detail}<span class="muted">{tile.detail}</span>{/if}
		</li>
	{/each}
</ul>

<style>
	.statTiles {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 1rem;
	}
	li {
		display: grid;
		gap: 0.35rem;
	}
	strong {
		font-family: var(--fontDisplay);
		font-size: clamp(2rem, 4vw, 2.75rem);
		line-height: 1;
	}
	.muted {
		font-size: 0.85rem;
	}
</style>
