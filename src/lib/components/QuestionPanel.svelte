<script lang="ts">
	import { DIFFICULTIES } from '$lib/game-setup'
	import type { GamePhase, PlayerResult, QuestionPayload } from '$lib/partykit-events'

	type QuestionPanelProps = {
		phase: GamePhase
		questionIndex: number
		totalQuestions: number
		questionDurationSeconds: number
		/** Round numbering; questionIndex and totalQuestions are within the round. */
		roundNumber?: number
		totalRounds?: number
		timerIsRunning?: boolean
		/** Correct answers are worth less the longer they take. */
		speedScoring?: boolean
		currentUserId: string
		questionCategory?: string | null
		questionDifficulty?: string | null
		currentQuestion: QuestionPayload | null
		timeLeft: number
		answeredCount: number
		totalConnected: number
		hasAnswered: boolean
		selectedAnswer: string | null
		revealAnswer: string | null
		revealResults: PlayerResult[]
		onSelectAnswer?: (choice: string) => void
	}

	const correctTerms = ['Correct', 'Nailed it', 'Nice work', 'You got it', 'Right answer']
	const wrongTerms = ['Wrong', 'Not quite', 'Missed it', 'Incorrect', 'Nope']

	let {
		phase,
		questionIndex,
		totalQuestions,
		questionDurationSeconds,
		roundNumber = 1,
		totalRounds = 1,
		timerIsRunning = false,
		speedScoring = false,
		currentUserId,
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
	}: QuestionPanelProps = $props()

	function pickRandomTerm(terms: string[]): string {
		return terms[Math.floor(Math.random() * terms.length)] ?? terms[0] ?? ''
	}

	function pointsForDifficulty(difficulty: string | null): number | null {
		if (!difficulty) return null
		const normalizedDifficulty = difficulty.toLowerCase()
		return DIFFICULTIES.find((option) => option.value === normalizedDifficulty)?.points ?? null
	}

	function isCorrectChoice(choice: string): boolean {
		return revealAnswer !== null && choice === revealAnswer
	}

	function isWrongChoice(choice: string): boolean {
		return revealAnswer !== null && selectedAnswer === choice && choice !== revealAnswer
	}

	function choiceClass(choice: string): string {
		if (revealAnswer) {
			if (isCorrectChoice(choice)) return 'choice choiceCorrect'
			if (isWrongChoice(choice)) return 'choice choiceWrong'
			return 'choice choiceMuted'
		}
		if (selectedAnswer === choice) return 'choice choiceSelected'
		return 'choice'
	}

	const revealVerdictType = $derived.by(() => {
		if (phase !== 'reveal') return null
		if (selectedAnswer === null) return 'no-answer'
		if (revealAnswer === null) return null
		return selectedAnswer === revealAnswer ? 'correct' : 'wrong'
	})

	let revealVerdictLabel = $state<string | null>(null)
	let lastVerdictType = $state<string | null>(null)

	$effect(() => {
		if (revealVerdictType === lastVerdictType) return
		lastVerdictType = revealVerdictType
		if (revealVerdictType === 'correct') {
			revealVerdictLabel = pickRandomTerm(correctTerms)
		} else if (revealVerdictType === 'wrong') {
			revealVerdictLabel = pickRandomTerm(wrongTerms)
		} else if (revealVerdictType === 'no-answer') {
			revealVerdictLabel = 'No answer'
		} else {
			revealVerdictLabel = null
		}
	})

	const timerProgressPercent = $derived(
		questionDurationSeconds <= 0
			? 0
			: Math.max(0, Math.min(100, (timeLeft / questionDurationSeconds) * 100))
	)
	const questionPoints = $derived(pointsForDifficulty(questionDifficulty))
	/** What the server awarded this player, shown with the verdict. */
	const earnedPoints = $derived(
		revealResults.find((result) => result.userId === currentUserId)?.pointsEarned ?? null
	)
	const choiceLetters = ['A', 'B', 'C', 'D', 'E', 'F']
</script>

<section class="questionPanel" aria-live="polite">
	<div class="qTop">
		<div class="qProgress">
			<span class="eyebrow">
				{#if totalRounds > 1}<span class="roundTag">Round {roundNumber} of {totalRounds}</span> ·{/if}
				Question {questionIndex + 1} of {totalQuestions}
			</span>
			<div class="segments" aria-hidden="true">
				{#each Array.from({ length: totalQuestions }) as _, index (index)}
					<span class:done={index < questionIndex} class:current={index === questionIndex}></span>
				{/each}
			</div>
		</div>
		<div class="qMeta">
			{#if questionCategory}
				<span class="qPill">{questionCategory}</span>
			{/if}
			{#if questionPoints !== null}
				<span class="qPill qPillAccent">
					{questionDifficulty ? `${questionDifficulty} · ` : ''}{speedScoring
						? 'up to '
						: ''}{questionPoints} pts
				</span>
			{/if}
			{#if speedScoring}
				<span class="qPill">Faster scores more</span>
			{/if}
		</div>
	</div>

	{#if phase === 'reveal' && revealVerdictLabel}
		<p
			class="revealVerdict {revealVerdictType === 'correct'
				? 'revealVerdictCorrect'
				: revealVerdictType === 'wrong'
					? 'revealVerdictWrong'
					: 'revealVerdictNeutral'}"
		>
			{revealVerdictLabel}{revealVerdictType === 'correct' && earnedPoints !== null
				? `! +${earnedPoints}`
				: ''}
		</p>
	{:else}
		<div class="timerRow" aria-label={`Time left ${timeLeft} seconds`}>
			<span class="timerValue" class:timerLow={timeLeft <= 5}>{timeLeft}</span>
			<div
				class="timerBar"
				class:timerAnimating={timerIsRunning}
				style={`--timer-progress: ${timerProgressPercent}%;`}
			></div>
		</div>
	{/if}

	<h1 class="questionText">{currentQuestion?.text}</h1>

	<div class="choices">
		{#each currentQuestion?.choices ?? [] as choice, index (choice)}
			<button
				type="button"
				class={choiceClass(choice)}
				disabled={hasAnswered || phase === 'reveal'}
				aria-pressed={selectedAnswer === choice}
				onclick={() => onSelectAnswer?.(choice)}
			>
				<span class="chip chip{index % 4}">{choiceLetters[index] ?? index + 1}</span>
				<span class="choiceLabel">{choice}</span>
				{#if revealAnswer && isCorrectChoice(choice)}
					<span class="choiceTag">Correct</span>
				{:else if selectedAnswer === choice}
					<span class="choiceTag">Your answer</span>
				{/if}
			</button>
		{/each}
	</div>

	<div class="qFoot">
		<span class="answeredCount"><strong>{answeredCount} of {totalConnected}</strong> locked in</span
		>
		{#if phase === 'question' && hasAnswered}
			<span class="status statusSuccess">Locked in · waiting on others</span>
		{/if}
	</div>

	{#if phase === 'reveal' && revealResults.length > 0}
		<section class="roundResults" aria-labelledby="round-results-h">
			<h2 id="round-results-h">Round results</h2>
			<ul>
				{#each revealResults as result (result.userId)}
					<li>
						<span class="resultName">{result.displayName}</span>
						<span class="resultPoints" class:resultCorrect={result.answeredCorrectly}>
							{result.answeredCorrectly ? `+${result.pointsEarned}` : '0'}
						</span>
						<span class="resultTotal">{result.score} pts</span>
					</li>
				{/each}
			</ul>
		</section>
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
		display: grid;
		gap: 2rem;
	}

	.qTop {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 1.5rem;
		align-items: flex-end;
		justify-content: space-between;
	}

	.qProgress {
		display: grid;
		gap: 0.75rem;
	}

	.roundTag {
		color: var(--accentText);
	}

	.segments {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.segments span {
		width: 36px;
		height: 6px;
		border-radius: 3px;
		background: var(--line);
	}

	.segments span.done {
		background: var(--marquee);
	}

	.segments span.current {
		background: var(--text);
	}

	.qMeta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.qPill {
		padding: 0.45rem 0.75rem;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radiusSmall);
		font-size: 0.8125rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.qPillAccent {
		background: var(--marquee);
		border-color: var(--marquee);
		color: var(--onAccent);
	}

	.timerRow {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}

	.timerValue {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 5rem;
		line-height: 0.8;
		min-width: 2ch;
		font-variant-numeric: tabular-nums;
		color: var(--text);
	}

	.timerValue.timerLow {
		color: var(--flame);
	}

	.timerBar {
		--timer-progress: 100%;
		flex: 1;
		height: 8px;
		border-radius: 4px;
		background: linear-gradient(
			to right,
			var(--flame) 0 var(--timer-progress),
			var(--line) var(--timer-progress) 100%
		);
	}

	.timerBar.timerAnimating {
		transition: --timer-progress 1s linear;
	}

	.questionText {
		font-family: var(--fontDisplay);
		font-weight: 800;
		text-transform: none;
		font-size: clamp(2.5rem, 5vw, 4.75rem);
		line-height: 1;
		max-width: 1100px;
	}

	.choices {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
		gap: 1rem;
	}

	.choice {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 1.25rem;
		min-height: 96px;
		padding: 1.25rem 1.5rem;
		border-radius: var(--radius);
		border: 2px solid var(--line);
		background: var(--surface);
		color: var(--text);
		text-align: left;
		text-transform: none;
		letter-spacing: 0;
	}

	.choice:hover:not(:disabled) {
		background: var(--surfaceHover);
		border-color: var(--lineStrong);
	}

	.choice:disabled {
		opacity: 1;
		cursor: default;
	}

	.chip {
		width: 52px;
		height: 52px;
		flex: none;
		border-radius: 6px;
		display: grid;
		place-items: center;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 1.875rem;
		color: var(--onAccent);
	}

	.chip0 {
		background: var(--marquee);
	}
	.chip1 {
		background: var(--flame);
	}
	.chip2 {
		background: var(--cyan);
	}
	.chip3 {
		background: var(--lilac);
	}

	.choiceLabel {
		flex: 1;
		font-size: 1.625rem;
		font-weight: 700;
		line-height: 1.2;
	}

	.choiceTag {
		font-size: 0.8125rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.choiceSelected {
		background: var(--surfaceHover);
		border-color: var(--text);
	}

	.choiceCorrect,
	.choiceCorrect:disabled {
		background: var(--success);
		border-color: var(--success);
		color: #0f0e13;
	}

	.choiceCorrect .chip {
		background: #0f0e13;
		color: var(--success);
	}

	.choiceWrong {
		border-color: var(--flame);
	}

	.choiceMuted,
	.choiceMuted:disabled {
		opacity: 0.45;
	}

	.qFoot {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		border-top: 1px solid var(--line);
		padding-top: 1.5rem;
	}

	.answeredCount {
		color: var(--textSoft);
	}

	.answeredCount strong {
		color: var(--text);
	}

	.revealVerdict {
		margin: 0;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: clamp(3rem, 6vw, 4.5rem);
		line-height: 0.9;
		text-transform: uppercase;
	}

	.revealVerdictCorrect {
		color: var(--successText);
	}

	.revealVerdictWrong {
		color: var(--dangerText);
	}

	.revealVerdictNeutral {
		color: var(--muted);
	}

	.roundResults {
		display: grid;
		gap: 0.75rem;
	}

	.roundResults h2 {
		font-size: 1.75rem;
	}

	.roundResults ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 0.6rem;
	}

	.roundResults li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.85rem 1rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}

	.resultName {
		flex: 1;
		font-weight: 700;
	}

	.resultPoints {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 1.5rem;
		color: var(--muted);
	}

	.resultPoints.resultCorrect {
		color: var(--successText);
	}

	.resultTotal {
		font-size: 0.875rem;
		color: var(--muted);
	}

	@media (max-width: 760px) {
		.questionPanel {
			gap: 0.75rem;
		}

		.qTop {
			gap: 0.5rem;
		}

		.qProgress {
			gap: 0.4rem;
		}

		.segments {
			gap: 4px;
		}

		.segments span {
			width: 18px;
			height: 4px;
		}

		.qPill {
			padding: 0.25rem 0.5rem;
			font-size: 0.6875rem;
		}

		.timerRow {
			gap: 0.75rem;
		}

		.timerValue {
			font-size: 2.5rem;
		}

		.questionText {
			font-size: clamp(1.5rem, 7vw, 2rem);
			line-height: 1.08;
		}

		.revealVerdict {
			font-size: 2.25rem;
		}

		.choices {
			gap: 0.5rem;
		}

		.choice {
			gap: 0.75rem;
			min-height: 56px;
			padding: 0.5rem 0.75rem;
		}

		.chip {
			width: 36px;
			height: 36px;
			font-size: 1.35rem;
		}

		.choiceLabel {
			font-size: 1.0625rem;
		}

		.choiceTag {
			font-size: 0.6875rem;
		}

		.qFoot {
			gap: 0.5rem;
			padding-top: 0.75rem;
		}
	}
</style>
