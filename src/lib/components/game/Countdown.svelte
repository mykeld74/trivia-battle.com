<script lang="ts">
	let { secondsLeft }: { secondsLeft: number } = $props()
</script>

<section class="countdown" aria-labelledby="countdown-h">
	<h1 id="countdown-h" class="display">Get ready!</h1>
	{#key secondsLeft}
		<p class="number" role="timer">{secondsLeft}</p>
	{/key}
	<p class="muted">The first question is on its way.</p>
</section>

<style>
	.countdown {
		min-height: 60dvh;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 1.5rem;
		text-align: center;
	}

	h1 {
		font-size: clamp(3rem, 12vw, 6rem);
	}

	.number {
		margin: 0;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: clamp(9rem, 45vw, 16rem);
		line-height: 0.85;
		font-variant-numeric: tabular-nums;
		color: var(--accentText);
	}

	@media (prefers-reduced-motion: no-preference) {
		.number {
			animation: pop 0.4s ease-out;
		}
	}

	@keyframes pop {
		from {
			transform: scale(1.3);
			opacity: 0.3;
		}
	}
</style>
