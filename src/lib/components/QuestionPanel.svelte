<script lang="ts">
	import type { GamePhase, PlayerResult, QuestionPayload } from '$lib/partykit-events';

	type QuestionPanelProps = {
		phase: GamePhase;
		questionIndex: number;
		totalQuestions: number;
		questionDurationSeconds: number;
		timerIsRunning?: boolean;
		questionCategory?: string | null;
		questionDifficulty?: string | null;
		currentQuestion: QuestionPayload | null;
		timeLeft: number;
		answeredCount: number;
		totalConnected: number;
		hasAnswered: boolean;
		selectedAnswer: string | null;
		revealAnswer: string | null;
		revealResults: PlayerResult[];
		onSelectAnswer?: (choice: string) => void;
	};

	const correctTerms = ['Correct', 'Nailed it', 'Nice work', 'You got it', 'Right answer'];
	const wrongTerms = ['Wrong', 'Not quite', 'Missed it', 'Incorrect', 'Nope'];

	let {
		phase,
		questionIndex,
		totalQuestions,
		questionDurationSeconds,
		timerIsRunning = false,
		questionCategory = null,
		questionDifficulty = null,
		currentQuestion,
		timeLeft,
		answeredCount,
		totalConnected,
		hasAnswered,
		selectedAnswer,
		revealAnswer,
		revealResults,
		onSelectAnswer
	}: QuestionPanelProps = $props();

	function pickRandomTerm(terms: string[]): string {
		return terms[Math.floor(Math.random() * terms.length)] ?? terms[0] ?? '';
	}

	function pointsForDifficulty(difficulty: string | null): number | null {
		if (!difficulty) return null;
		const normalizedDifficulty = difficulty.toLowerCase();
		if (normalizedDifficulty === 'hard') return 10;
		if (normalizedDifficulty === 'medium') return 7;
		if (normalizedDifficulty === 'easy') return 5;
		return null;
	}

	function isCorrectChoice(choice: string): boolean {
		return revealAnswer !== null && choice === revealAnswer;
	}

	function isWrongChoice(choice: string): boolean {
		return revealAnswer !== null && selectedAnswer === choice && choice !== revealAnswer;
	}

	function choiceClass(choice: string): string {
		if (revealAnswer) {
			if (isCorrectChoice(choice)) return 'choice choiceCorrect';
			if (isWrongChoice(choice)) return 'choice choiceWrong';
			return 'choice choiceMuted';
		}
		if (selectedAnswer === choice) return 'choice choiceSelected';
		return 'choice';
	}

	const revealVerdictType = $derived.by(() => {
		if (phase !== 'reveal') return null;
		if (selectedAnswer === null) return 'no-answer';
		if (revealAnswer === null) return null;
		return selectedAnswer === revealAnswer ? 'correct' : 'wrong';
	});

	let revealVerdictLabel = $state<string | null>(null);
	let lastVerdictType = $state<string | null>(null);

	$effect(() => {
		if (revealVerdictType === lastVerdictType) return;
		lastVerdictType = revealVerdictType;
		if (revealVerdictType === 'correct') {
			revealVerdictLabel = pickRandomTerm(correctTerms);
		} else if (revealVerdictType === 'wrong') {
			revealVerdictLabel = pickRandomTerm(wrongTerms);
		} else if (revealVerdictType === 'no-answer') {
			revealVerdictLabel = 'No answer';
		} else {
			revealVerdictLabel = null;
		}
	});

	const timerProgressPercent = $derived(
		questionDurationSeconds <= 0
			? 0
			: Math.max(0, Math.min(100, (timeLeft / questionDurationSeconds) * 100))
	);
	const questionPoints = $derived(pointsForDifficulty(questionDifficulty));
</script>

<section class="card layoutStack questionPanel">
	<div class="questionHeaderRow">
		<h2>Question {questionIndex + 1} of {totalQuestions}</h2>
		<div class="questionMeta">
			{#if questionCategory}
				<span class="questionCategoryPill">{questionCategory}</span>
			{/if}
			{#if questionPoints !== null}
				<span class="questionPointsLabel">{questionPoints} points</span>
			{/if}
		</div>
	</div>
	<p class="questionText">{currentQuestion?.text}</p>
	<div class="layoutRow">
		<div
			class="timerCircle"
			class:timerAnimating={timerIsRunning}
			style={`--timer-progress: ${timerProgressPercent}%;`}
			aria-label={`Time left ${timeLeft} seconds`}
		>
			<span class="timerValue">{timeLeft}</span>
		</div>
		<span class="status">{answeredCount} / {totalConnected} answered</span>
	</div>
	<div class="choices">
		{#each currentQuestion?.choices ?? [] as choice (choice)}
			<button
				class={choiceClass(choice)}
				disabled={hasAnswered || phase === 'reveal'}
				onclick={() => onSelectAnswer?.(choice)}
			>
				{choice}
			</button>
		{/each}
	</div>
	{#if phase === 'question' && hasAnswered}
		<p class="status statusSuccess">Locked in. Waiting on others...</p>
	{/if}
	{#if phase === 'reveal'}
		<div class="layoutStack">
			{#if revealVerdictLabel}
				<p
					class="revealVerdict {revealVerdictType === 'correct'
						? 'revealVerdictCorrect'
						: revealVerdictType === 'wrong'
							? 'revealVerdictWrong'
							: 'revealVerdictNeutral'}"
				>
					{revealVerdictLabel}
				</p>
			{/if}
			<h3>Round results</h3>
			<ul class="layoutStack">
				{#each revealResults as result (result.userId)}
					<li class="layoutRow">
						<strong>{result.displayName}</strong>
						<span class="status {result.answeredCorrectly ? 'statusSuccess' : ''}">
							{result.answeredCorrectly ? `+${result.pointsEarned}` : '0'}
						</span>
						<span class="muted">{result.score} pts</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>

<style>
	@property --timer-progress {
		syntax: '<percentage>';
		inherits: false;
		initial-value: 100%;
	}

	.questionPanel {
		width: 100%;
		max-width: 780px;
		margin-inline: auto;
	}

	.questionText {
		font-size: 1.2rem;
		font-weight: 600;
	}

	.questionHeaderRow {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.75rem;
	}

	.questionMeta {
		display: grid;
		justify-items: end;
		gap: 0.35rem;
	}

	.questionCategoryPill {
		display: inline-flex;
		align-items: center;
		padding: 0.3rem 0.75rem;
		border-radius: 999px;
		background: var(--surfaceMutedColor);
		border: 1px solid var(--borderColor);
		font-size: 0.82rem;
		font-weight: 600;
		letter-spacing: 0.01em;
		color: var(--textMutedColor);
		white-space: nowrap;
	}

	.questionPointsLabel {
		display: inline-flex;
		align-items: center;
		padding: 0.2rem 0.55rem;
		border-radius: 999px;
		font-size: 0.9rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		color: var(--primaryColor);
		background: color-mix(in oklch, var(--primaryColor) 16%, var(--surfaceColor));
		border: 1px solid color-mix(in oklch, var(--primaryColor) 45%, var(--borderColor));
	}

	.timerCircle {
		--timer-progress: 100%;
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 4.8rem;
		block-size: 4.8rem;
		border-radius: 50%;
		background: conic-gradient(
			from -90deg,
			var(--primaryColor) 0 var(--timer-progress),
			var(--borderColor) var(--timer-progress) 100%
		);
	}

	.timerCircle.timerAnimating {
		transition: --timer-progress 1s linear;
	}

	.timerCircle::before {
		content: '';
		position: absolute;
		inset: 0.35rem;
		border-radius: 50%;
		background: var(--surfaceColor);
	}

	.timerValue {
		position: relative;
		z-index: 1;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.choices {
		display: grid;
		gap: 0.6rem;
	}

	.choice {
		text-align: left;
		padding: 0.8rem 1rem;
		border-radius: 0.7rem;
		border: 1px solid var(--borderColor);
		background: var(--surfaceMutedColor);
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.choice:hover:not(:disabled) {
		background: var(--primarySoftColor);
	}

	.choiceSelected {
		background: var(--primarySoftColor);
		border-color: var(--primaryColor);
	}

	.choiceCorrect {
		background: color-mix(in oklch, var(--successColor) 18%, var(--surfaceColor));
		border-color: var(--successColor);
		color: var(--textColor);
	}

	:global(html[data-theme='light']) .choiceCorrect {
		background: color-mix(in oklch, var(--successColor) 28%, white);
		border-color: color-mix(in oklch, var(--successColor) 70%, black);
	}

	.choiceWrong {
		background: color-mix(in oklch, var(--dangerColor) 18%, var(--surfaceColor));
		border-color: var(--dangerColor);
		color: var(--textColor);
	}

	.choiceMuted {
		opacity: 0.7;
	}

	.revealVerdict {
		margin: 0;
		font-size: clamp(1.6rem, 3vw, 2.2rem);
		font-weight: 800;
		letter-spacing: 0.01em;
	}

	.revealVerdictCorrect {
		color: var(--successColor);
	}

	.revealVerdictWrong {
		color: var(--dangerColor);
	}

	.revealVerdictNeutral {
		color: var(--textMutedColor);
	}
</style>
