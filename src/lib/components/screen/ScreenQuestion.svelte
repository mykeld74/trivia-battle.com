<script lang="ts">
	import type { PlayerResult, QuestionPayload } from '$lib/partykit-events'

	let {
		question,
		revealing,
		revealAnswer,
		results,
		timeLeft,
		durationSeconds,
		answeredCount,
		totalConnected,
		roundLabel,
		speedScoring = false
	}: {
		question: QuestionPayload
		revealing: boolean
		revealAnswer: string | null
		results: PlayerResult[]
		timeLeft: number
		durationSeconds: number
		answeredCount: number
		totalConnected: number
		roundLabel: string
		speedScoring?: boolean
	} = $props()

	const letters = ['A', 'B', 'C', 'D', 'E', 'F']
	const gotItRight = $derived(results.filter((result) => result.answeredCorrectly).length)
	const answeredShare = $derived(
		totalConnected > 0 ? Math.min(100, (answeredCount / totalConnected) * 100) : 0
	)
	const timeShare = $derived(
		durationSeconds > 0 ? Math.min(100, (timeLeft / durationSeconds) * 100) : 0
	)
</script>

<section class="question" aria-live="polite">
	<header>
		<span class="round">{roundLabel}</span>
		{#if question.category}<span class="tag">{question.category}</span>{/if}
		{#if question.difficulty}<span class="tag">{question.difficulty}</span>{/if}
		{#if speedScoring}<span class="tag">Speed scoring</span>{/if}
		<span class="clock" class:low={!revealing && timeLeft <= 3} role="timer">
			{revealing ? '' : timeLeft}
		</span>
	</header>

	<div class="bar" aria-hidden="true"><span style:width="{revealing ? 0 : timeShare}%"></span></div>

	<h1 class="text">{question.text}</h1>

	<ol class="choices">
		{#each question.choices as choice, index (choice)}
			<li
				class:correct={revealing && choice === revealAnswer}
				class:dim={revealing && choice !== revealAnswer}
			>
				<span class="letter">{letters[index]}</span>
				<span class="label">{choice}</span>
			</li>
		{/each}
	</ol>

	<footer>
		{#if revealing}
			<p class="summary">{gotItRight} of {results.length} got it</p>
		{:else}
			<div class="answered" aria-hidden="true"><span style:width="{answeredShare}%"></span></div>
			<p class="summary">{answeredCount} of {totalConnected} answered</p>
		{/if}
	</footer>
</section>

<style>
	.question {
		display: grid;
		gap: clamp(1rem, 2.5vh, 2.5rem);
		align-content: start;
	}

	header {
		display: grid;
		grid-auto-flow: column;
		justify-content: start;
		align-items: center;
		gap: 1rem;
		font-size: clamp(1rem, 1.8vw, 1.75rem);
	}

	.round {
		color: var(--accentText);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.tag {
		padding: 0.15rem 0.8rem;
		border: 1px solid var(--lineStrong);
		border-radius: 999px;
		color: var(--textSoft);
		text-transform: capitalize;
	}

	.clock {
		margin-left: auto;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: clamp(3rem, 7vw, 7rem);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.clock.low {
		color: var(--dangerText);
	}

	.bar,
	.answered {
		height: 0.75rem;
		background: var(--surfaceRaised);
		border-radius: 999px;
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		background: var(--marquee);
		transition: width 0.25s linear;
	}

	.answered span {
		display: block;
		height: 100%;
		background: var(--cyan);
		transition: width 0.3s ease;
	}

	.text {
		margin: 0;
		font-size: clamp(2rem, 4.6vw, 5rem);
		line-height: 1.12;
		text-wrap: balance;
	}

	.choices {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.75rem, 1.6vw, 1.5rem);
	}

	li {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 1rem;
		padding: clamp(0.8rem, 2vh, 1.6rem) clamp(1rem, 2vw, 2rem);
		background: var(--surfaceRaised);
		border: 2px solid var(--line);
		border-radius: var(--radius);
		font-size: clamp(1.25rem, 2.8vw, 3rem);
		transition:
			opacity 0.3s,
			border-color 0.3s;
	}

	.letter {
		display: grid;
		place-items: center;
		width: 1.6em;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--surfaceHover);
		font-family: var(--fontDisplay);
		font-weight: 900;
	}

	li.correct {
		border-color: var(--success);
		background: color-mix(in oklch, var(--success) 22%, var(--surfaceRaised));
	}

	li.correct .letter {
		background: var(--success);
		color: var(--onAccent);
	}

	li.dim {
		opacity: 0.35;
	}

	.summary {
		margin: 0.5rem 0 0;
		font-size: clamp(1.1rem, 2.2vw, 2.25rem);
		color: var(--textSoft);
	}

	@media (max-width: 700px) {
		.choices {
			grid-template-columns: 1fr;
		}
	}
</style>
