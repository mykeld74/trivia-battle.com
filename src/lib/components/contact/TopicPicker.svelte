<script lang="ts">
	import { CONTACT_TOPICS } from '$lib/contact'

	let { chosen = $bindable() }: { chosen: string } = $props()
</script>

<fieldset>
	<legend>What’s it about?</legend>
	<div class="tiles">
		{#each Object.entries(CONTACT_TOPICS) as [value, label], index (value)}
			<label class="tile tile{index}">
				<input type="radio" name="topic" {value} bind:group={chosen} required />
				<span class="dot" aria-hidden="true"></span>
				<span>{label}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	legend {
		margin-bottom: 0.6rem;
		padding: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: 0.6rem;
	}

	.tile {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.5rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radius);
		background: var(--surfaceRaised);
		font-weight: 700;
		line-height: 1.3;
		cursor: pointer;
		transition:
			border-color 140ms ease,
			background-color 140ms ease;
	}

	.tile:hover {
		background: var(--surfaceHover);
	}

	/* The radio stays focusable and clickable through its label, just not drawn. */
	input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.tile:has(input:checked) {
		border-color: var(--marquee);
		box-shadow: inset 0 0 0 1px var(--marquee);
		background: color-mix(in oklch, var(--marquee) 12%, var(--surface));
	}

	.tile:has(input:focus-visible) {
		outline: 2px solid var(--marquee);
		outline-offset: 2px;
	}

	.dot {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: var(--marquee);
	}

	.tile1 .dot {
		background: var(--flame);
	}

	.tile2 .dot {
		background: var(--cyan);
	}

	.tile3 .dot {
		background: var(--lilac);
	}

	.tile4 .dot {
		background: var(--success);
	}

	/* An odd one out fills its row. */
	.tile:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
</style>
