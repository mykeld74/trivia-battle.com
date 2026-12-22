<script lang="ts">
	import { LENGTH_CHOICES } from '$lib/round-picks'

	type Props = {
		rounds: number
		length: number
		timerSeconds: number
		timers: number[]
		/** The most questions one round can have with this many rounds. */
		maxLength: number
		minutes: number
		busy: boolean
		blocked: boolean
		message?: string
	}

	let {
		rounds,
		length = $bindable(),
		timerSeconds = $bindable(),
		timers,
		maxLength,
		minutes,
		busy,
		blocked,
		message
	}: Props = $props()
</script>

<div class="bar card">
	{#if message}
		<p class="status buttonDanger message" role="alert">{message}</p>
	{/if}
	<label>
		<span class="eyebrow">Per round</span>
		<select name="questionsPerRound" bind:value={length}>
			{#each LENGTH_CHOICES as choice (choice)}
				<option value={choice} disabled={choice > maxLength}>{choice} questions</option>
			{/each}
		</select>
	</label>
	<label>
		<span class="eyebrow">Time per question</span>
		<select name="timerSeconds" bind:value={timerSeconds}>
			{#each timers as seconds (seconds)}
				<option value={seconds}>{seconds} sec</option>
			{/each}
		</select>
	</label>
	<p class="total" aria-live="polite">
		<strong>{rounds} {rounds === 1 ? 'round' : 'rounds'} · {rounds * length} questions</strong>
		<span class="muted">About {minutes} min</span>
	</p>
	<button class="buttonPrimary" type="submit" disabled={busy || blocked}>
		{busy ? 'Creating…' : 'Create game'}
	</button>
</div>

<style>
	.bar {
		position: sticky;
		bottom: 0.75rem;
		z-index: 2;
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: end;
		gap: 0.75rem 1.25rem;
		box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
	}

	.message {
		grid-column: 1 / -1;
	}

	label,
	.total {
		display: grid;
		gap: 0.3rem;
	}

	select {
		min-height: 44px;
		padding-block: 0.5rem;
	}

	.total {
		gap: 0;
		justify-self: end;
		text-align: right;
	}

	/* Phones: keep the bar short so it doesn't hide the categories behind it. */
	@media (max-width: 720px) {
		.bar {
			grid-template-columns: 1fr 1fr;
			gap: 0.5rem;
			padding: 0.75rem;
		}

		/* Still read aloud; the options say "questions" and "sec" themselves. */
		label .eyebrow {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.total {
			grid-column: 1 / -1;
			grid-row: 1;
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			justify-self: stretch;
			gap: 0 0.5rem;
			text-align: left;
			font-size: 0.875rem;
		}

		.message {
			grid-row: auto;
		}

		.bar > button {
			grid-column: 1 / -1;
		}
	}
</style>
