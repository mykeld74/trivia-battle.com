import { neon } from '@neondatabase/serverless'
import { writeFileSync } from 'fs'

const sql = neon(process.env.DATABASE_URL!)
const outPath = process.argv[2] || '/tmp/trivia-gen-questions.json'

async function main() {
	const rows = await sql`
		SELECT question_text, correct_answer, incorrect_answers, category, difficulty
		FROM questions_cache
		WHERE external_id LIKE 'gen-%'
		ORDER BY category, difficulty, question_text
	`
	writeFileSync(outPath, JSON.stringify(rows, null, 2))
	console.error(`Exported ${rows.length} questions to ${outPath}`)
}

main().catch(console.error)
