<script lang="ts">
	import { onMount } from 'svelte'
	import QuestionPanel from '$lib/components/QuestionPanel.svelte'
	import type { GamePhase, PlayerResult, QuestionPayload } from '$lib/partykit-events'

	type PreviewMode = 'question' | 'answered' | 'reveal'
	const questionDurationSeconds = 14

	const currentQuestion: QuestionPayload = {
		id: 'preview-question',
		text: 'Which planet has the most moons in our solar system?',
		choices: ['Earth', 'Mars', 'Jupiter', 'Saturn']
	}

	const revealResults: PlayerResult[] = [
		{
			userId: '1',
			displayName: 'Host',
			answeredCorrectly: true,
			pointsEarned: 7,
			score: 3
		},
		{
			userId: '2',
			displayName: 'Player 2',
			answeredCorrectly: false,
			pointsEarned: 0,
			score: 1
		}
	]

	let previewMode = $state<PreviewMode>('question')
	let simulatedTimeLeft = $state(questionDurationSeconds)

	const phase = $derived<GamePhase>(previewMode === 'reveal' ? 'reveal' : 'question')
	const hasAnswered = $derived(previewMode !== 'question')
	const selectedAnswer = $derived(previewMode === 'question' ? null : 'Jupiter')
	const revealAnswer = $derived(previewMode === 'reveal' ? 'Saturn' : null)
	const timeLeft = $derived(previewMode === 'reveal' ? 0 : simulatedTimeLeft)
	const answeredCount = $derived(previewMode === 'question' ? 1 : 2)

	function resetPreviewTimer() {
		simulatedTimeLeft = questionDurationSeconds
		previewMode = 'question'
	}

	onMount(() => {
		const timerHandle = setInterval(() => {
			if (previewMode !== 'question' || simulatedTimeLeft <= 0) return
			simulatedTimeLeft = Math.max(0, simulatedTimeLeft - 1)
			if (simulatedTimeLeft === 0) {
				previewMode = 'reveal'
			}
		}, 1000)

		return () => clearInterval(timerHandle)
	})
</script>

<svelte:head>
	<title>Question preview · Trivia Battle</title>
	<meta
		name="description"
		content="Preview the question, answered, and reveal screens without starting a game."
	/>
</svelte:head>

<section class="page layoutStack">
	<header class="pageHeader">
		<h1>Question Preview</h1>
		<p class="muted">Use this page to style question and reveal states without starting a game.</p>
	</header>

	<section class="card layoutStack">
		<h2>Preview mode</h2>
		<p class="muted">Question mode now auto-counts down and switches to reveal at zero.</p>
		<div class="modePicker">
			<button
				class:buttonPrimary={previewMode === 'question'}
				class:buttonGhost={previewMode !== 'question'}
				type="button"
				onclick={resetPreviewTimer}
			>
				Question
			</button>
			<button
				class:buttonPrimary={previewMode === 'answered'}
				class:buttonGhost={previewMode !== 'answered'}
				type="button"
				onclick={() => {
					previewMode = 'answered'
					simulatedTimeLeft = questionDurationSeconds
				}}
			>
				Answered
			</button>
			<button
				class:buttonPrimary={previewMode === 'reveal'}
				class:buttonGhost={previewMode !== 'reveal'}
				type="button"
				onclick={() => {
					previewMode = 'reveal'
					simulatedTimeLeft = 0
				}}
			>
				Reveal
			</button>
		</div>
		<div class="modeActions">
			<button class="buttonGhost" type="button" onclick={resetPreviewTimer}
				>Restart countdown</button
			>
		</div>
	</section>

	<QuestionPanel
		{phase}
		questionIndex={0}
		totalQuestions={10}
		{questionDurationSeconds}
		timerIsRunning={previewMode === 'question' &&
			timeLeft > 0 &&
			timeLeft < questionDurationSeconds}
		questionCategory="Science & Nature"
		questionDifficulty="medium"
		{currentQuestion}
		{timeLeft}
		{answeredCount}
		totalConnected={2}
		{hasAnswered}
		{selectedAnswer}
		{revealAnswer}
		{revealResults}
	/>
</section>

<style>
	.modePicker {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.7rem;
	}

	.modeActions {
		display: grid;
		grid-template-columns: minmax(0, max-content);
	}
</style>
