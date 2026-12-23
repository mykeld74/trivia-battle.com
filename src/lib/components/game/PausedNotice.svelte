<script lang="ts">
	/** `compact` sits above the screen it pauses; the full version replaces a live question. */
	let { compact = false }: { compact?: boolean } = $props()
</script>

<div class="paused" class:compact role="status">
	<p class="display title">Game paused</p>
	<p class="muted">The clock is stopped until the host resumes.</p>
</div>

<style>
	.paused {
		min-height: 50dvh;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 1rem;
		text-align: center;
	}

	.title {
		margin: 0;
		font-size: clamp(3rem, 12vw, 6rem);
		color: var(--accentText);
	}

	.compact {
		min-height: 0;
		padding: 1rem;
		gap: 0.25rem;
		border: 1px solid var(--marquee);
		border-radius: var(--radius);
		background: var(--surface);
	}

	.compact .title {
		font-size: clamp(1.75rem, 5vw, 2.5rem);
	}
</style>
