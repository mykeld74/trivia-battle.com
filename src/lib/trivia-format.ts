/** Rounds down to the nearest hundred, so 7,519 reads as "7,500+". */
export function formatQuestionCount(questions: number) {
	const rounded = Math.floor(questions / 100) * 100
	return `${rounded.toLocaleString('en-US')}+`
}
