import { neon } from '@neondatabase/serverless'

const sql = neon(process.env.DATABASE_URL!)

/** High-confidence fixes from manual triage of /tmp/trivia-verify-issues.json */
const trueFalseFlips: { questionText: string; correctAnswer: 'True' | 'False' }[] = [
	{
		questionText: "True or False: Greenland is the world's largest island.",
		correctAnswer: 'True'
	},
	{
		questionText:
			"True or False: The world's largest freshwater lake by surface area is Lake Superior.",
		correctAnswer: 'True'
	},
	{
		questionText:
			"The main character in 'Friends' has a famous catchphrase, 'Could I BE any more...?'. Is this true?",
		correctAnswer: 'False'
	}
]

const updates: {
	questionText: string
	correctAnswer: string
	incorrectAnswers: string[]
}[] = []

const deletes: string[] = []

async function main() {
	for (const { questionText, correctAnswer } of trueFalseFlips) {
		const wrong = correctAnswer === 'True' ? 'False' : 'True'
		const result = await sql`
			UPDATE questions_cache
			SET correct_answer = ${correctAnswer},
			    incorrect_answers = ${JSON.stringify([wrong])}
			WHERE external_id LIKE 'gen-%'
			  AND question_text = ${questionText}
			RETURNING id
		`
		console.log(result.length ? `TF: ${questionText.slice(0, 55)}` : `TF miss: ${questionText.slice(0, 55)}`)
	}

	for (const u of updates) {
		const result = await sql`
			UPDATE questions_cache
			SET correct_answer = ${u.correctAnswer},
			    incorrect_answers = ${JSON.stringify(u.incorrectAnswers)}
			WHERE external_id LIKE 'gen-%' AND question_text = ${u.questionText}
			RETURNING id
		`
		console.log(result.length ? `Upd: ${u.questionText.slice(0, 55)}` : `Upd miss: ${u.questionText.slice(0, 55)}`)
	}

	for (const q of deletes) {
		const result = await sql`
			DELETE FROM questions_cache
			WHERE external_id LIKE 'gen-%' AND question_text = ${q}
			RETURNING id
		`
		console.log(result.length ? `Del: ${q.slice(0, 55)}` : `Del miss: ${q.slice(0, 55)}`)
	}
}

main().catch(console.error)
