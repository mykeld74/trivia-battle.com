/**
 * Builds the saved 15-question rounds, one set per category.
 *
 *   pnpm build-rounds              preview only: writes prebuilt-rounds-review.md
 *   pnpm build-rounds --apply      also creates the table if needed and saves the rounds
 *   pnpm build-rounds --per=3      at most 3 rounds per category (default 5)
 *
 * Safe to run again: saved rounds are kept, and only missing ones are added.
 */
import { neon } from '@neondatabase/serverless'
import { writeFileSync } from 'fs'
import { buildRounds, type PoolQuestion } from '../src/lib/prebuilt'

const sql = neon(process.env.DATABASE_URL!)
const apply = process.argv.includes('--apply')
const perCategory = Number(process.argv.find((arg) => arg.startsWith('--per='))?.slice(6) ?? 5)
const REVIEW_FILE = 'prebuilt-rounds-review.md'

type Row = PoolQuestion & { category: string; questionText: string }
type Saved = { category: string; number: number; question_ids: string[] }

async function main() {
	const [{ exists }] = await sql`SELECT to_regclass('prebuilt_rounds') IS NOT NULL AS exists`
	if (apply) {
		await sql`
			CREATE TABLE IF NOT EXISTS prebuilt_rounds (
				id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
				category text NOT NULL,
				number integer NOT NULL,
				question_ids jsonb NOT NULL,
				created_at timestamp DEFAULT now(),
				CONSTRAINT prebuilt_rounds_category_number_unique UNIQUE (category, number)
			)
		`
	}
	const saved = (
		exists || apply ? await sql`SELECT category, number, question_ids FROM prebuilt_rounds` : []
	) as Saved[]
	const inRounds = new Set(saved.flatMap((round) => round.question_ids))

	// Never-asked questions come first, so new rounds are fresh for groups that already play.
	const rows = (await sql`
		SELECT q.id, q.category, q.difficulty, q.question_text AS "questionText",
			q.correct_answer AS "correctAnswer"
		FROM questions_cache q
		ORDER BY EXISTS (SELECT 1 FROM question_usage u WHERE u.question_id = q.id), random()
	`) as Row[]

	const byId = new Map(rows.map((row) => [row.id, row]))
	const review = ['# Pre-built rounds', '']
	let added = 0

	for (const category of [...new Set(rows.map((row) => row.category))].sort()) {
		const have = saved.filter((round) => round.category === category)
		const pool = rows.filter((row) => row.category === category && !inRounds.has(row.id))
		const built = buildRounds(pool, Math.max(0, perCategory - have.length))
		let number = Math.max(0, ...have.map((round) => round.number))

		for (const questionIds of built) {
			number += 1
			added += 1
			if (apply) {
				await sql`
					INSERT INTO prebuilt_rounds (category, number, question_ids)
					VALUES (${category}, ${number}, ${JSON.stringify(questionIds)}::jsonb)
				`
			}
			review.push(`## ${category} #${number}`, '')
			for (const id of questionIds) {
				const question = byId.get(id)!
				review.push(
					`- (${question.difficulty}) ${question.questionText} — **${question.correctAnswer}**`
				)
			}
			review.push('')
		}
		console.log(`${category}: ${have.length} saved, ${built.length} new`)
	}

	writeFileSync(REVIEW_FILE, review.join('\n'))
	console.log(`\n${apply ? 'Saved' : 'Previewed'} ${added} rounds. Questions in ${REVIEW_FILE}`)
}

main().catch((error) => {
	console.error(error)
	process.exit(1)
})
