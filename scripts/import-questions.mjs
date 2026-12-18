#!/usr/bin/env node
/**
 * Adds hand-written questions from JSON files to questions_cache.
 *
 *   node --env-file=.env scripts/import-questions.mjs .question-banks/famous-firsts.json --dry-run
 *   node --env-file=.env scripts/import-questions.mjs .question-banks/*.json
 *
 * Each file is an array of { category, difficulty, question, correct, incorrect: [3 strings] }.
 * Every question is checked first (three distinct wrong answers, none equal to the right one, a
 * known difficulty) and the whole run stops if any is bad. A question is skipped if one with the
 * same wording (ignoring case, spaces and punctuation) is already in the bank. Everything runs in
 * one transaction, so a failure leaves the database unchanged.
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const files = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const dryRun = process.argv.includes('--dry-run')
const DIFFICULTIES = ['easy', 'medium', 'hard']
const isTrueFalse = (item) =>
	Array.isArray(item.incorrect) &&
	item.incorrect.length === 1 &&
	['true', 'false'].includes(String(item.correct).toLowerCase()) &&
	['true', 'false'].includes(String(item.incorrect[0]).toLowerCase())

if (files.length === 0) {
	console.error('Give one or more JSON files. Add --dry-run to change nothing.')
	process.exit(1)
}
if (!process.env.DATABASE_URL) {
	console.error('DATABASE_URL is not set. Run with: node --env-file=.env scripts/import-questions.mjs …')
	process.exit(1)
}

const rows = []
const problems = []
for (const file of files) {
	const items = JSON.parse(await readFile(file, 'utf8'))
	items.forEach((item, index) => {
		const where = `${file} #${index + 1}`
		const wrong = item.incorrect
		if (!item.category || !item.question || !item.correct) problems.push(`${where}: missing field`)
		else if (!DIFFICULTIES.includes(item.difficulty)) problems.push(`${where}: bad difficulty`)
		else if (!Array.isArray(wrong) || (wrong.length !== 3 && !isTrueFalse(item)))
			problems.push(`${where}: needs 3 wrong answers (or True/False with 1)`)
		else if (new Set([item.correct, ...wrong].map((text) => text.toLowerCase())).size !== wrong.length + 1)
			problems.push(`${where}: answers repeat or the right one is also listed as wrong`)
		else
			rows.push({
				external_id: `claude-${createHash('sha1').update(`${item.category}|${item.question}`).digest('hex').slice(0, 20)}`,
				question_text: item.question,
				correct_answer: item.correct,
				incorrect_answers: wrong,
				category: item.category,
				difficulty: item.difficulty
			})
	})
}
if (problems.length) {
	console.error(`${problems.length} problem(s), nothing imported:\n${problems.join('\n')}`)
	process.exit(1)
}

const tally = {}
for (const row of rows) {
	tally[row.category] ??= { easy: 0, medium: 0, hard: 0 }
	tally[row.category][row.difficulty] += 1
}
console.table(tally)

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
	await client.query('BEGIN')
	const before = (await client.query('SELECT COUNT(*)::int AS n FROM questions_cache')).rows[0].n
	const result = await client.query(
		`INSERT INTO questions_cache
			(external_id, question_text, correct_answer, incorrect_answers, category, difficulty)
		SELECT DISTINCT ON (norm) external_id, question_text, correct_answer, incorrect_answers, category, difficulty
		FROM (
			SELECT r.*, regexp_replace(lower(r.question_text), '[^a-z0-9]+', '', 'g') AS norm
			FROM jsonb_to_recordset($1::jsonb) AS r(
				external_id text, question_text text, correct_answer text,
				incorrect_answers jsonb, category text, difficulty text
			)
		) incoming
		WHERE NOT EXISTS (
			SELECT 1 FROM questions_cache q
			WHERE regexp_replace(lower(q.question_text), '[^a-z0-9]+', '', 'g') = incoming.norm
		)
		ON CONFLICT (external_id) DO NOTHING`,
		[JSON.stringify(rows)]
	)
	const after = (await client.query('SELECT COUNT(*)::int AS n FROM questions_cache')).rows[0].n
	console.log(`${result.rowCount} added, ${rows.length - result.rowCount} skipped as already in the bank.`)
	console.log(`Question bank: ${before} → ${after}`)
	if (dryRun) {
		await client.query('ROLLBACK')
		console.log('Dry run: nothing was saved.')
	} else {
		await client.query('COMMIT')
		console.log('Saved.')
	}
} catch (error) {
	await client.query('ROLLBACK')
	console.error(`Import failed, nothing was saved: ${error.message}`)
	process.exitCode = 1
} finally {
	await client.end()
}
