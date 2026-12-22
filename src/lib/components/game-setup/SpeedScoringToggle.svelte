<script lang="ts">
	let { timerSeconds }: { timerSeconds: number } = $props()

	// Off for every new game; it isn't remembered from the last one.
	let on = $state(false)

	// Halfway between the 2 free seconds and the buzzer, where a medium question is worth 75.
	const halfway = $derived((timerSeconds + 2) / 2)
</script>

<section class="card layoutStack" aria-labelledby="scoring-h">
	<h2 id="scoring-h">Scoring</h2>
	<label class="toggle">
		<span>Speed scoring</span>
		<input
			class="switch"
			type="checkbox"
			role="switch"
			name="speedScoring"
			aria-describedby="speed-scoring-help"
			bind:checked={on}
		/>
	</label>
	<div id="speed-scoring-help" class="help">
		<p>
			<strong>Off:</strong> every correct answer earns full points, however long it takes (easy 75, medium
			100, hard 125).
		</p>
		<p>
			<strong>On:</strong> faster answers earn more. A correct answer earns full points for the
			first 2 seconds, then less and less, down to half when the timer runs out. With your {timerSeconds}-second
			timer, a medium question is worth 100 points up to 2 seconds, 75 at {halfway} seconds and 50 at
			the end.
		</p>
	</div>
</section>

<style>
	.toggle {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 1rem;
		cursor: pointer;
	}

	.toggle > span:first-child {
		font-size: 1.125rem;
		font-weight: 700;
	}

	.switch {
		appearance: none;
		display: grid;
		align-items: center;
		width: 3.5rem;
		height: 2rem;
		margin: 0;
		padding: 0 0.25rem;
		border: 2px solid var(--muted);
		border-radius: 999px;
		background: var(--surfaceRaised);
		cursor: pointer;
		transition:
			background 0.2s,
			border-color 0.2s;
	}

	/* The knob */
	.switch::before {
		content: '';
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: var(--muted);
		transition:
			translate 0.2s,
			background 0.2s;
	}

	.switch:checked {
		background: var(--marquee);
		border-color: var(--marquee);
	}

	.switch:checked::before {
		translate: 1.5rem 0;
		background: var(--onAccent);
	}

	.help {
		display: grid;
		gap: 0.6rem;
		color: var(--textSoft);
		line-height: 1.55;
	}

	.help p {
		margin: 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.switch,
		.switch::before {
			transition: none;
		}
	}
</style>
