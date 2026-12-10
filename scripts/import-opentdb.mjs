#!/usr/bin/env node
/**
 * Adds the reviewed Open Trivia DB questions in .opentdb/opentdb-import.json to questions_cache.
 *
 *   node --env-file=.env scripts/import-opentdb.mjs            # import
 *   node --env-file=.env scripts/import-opentdb.mjs --dry-run  # report only, changes nothing
 *
 * Safe to re-run: a question is skipped if its external_id already exists or if a question with
 * the same wording (ignoring case, spaces and punctuation) is already in the bank.
 * Everything runs in one transaction, so a failure leaves the database unchanged.
 */
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const FILE = '.opentdb/opentdb-import.json'
const CHUNK = 500
const dryRun = process.argv.includes('--dry-run')

if (!process.env.DATABASE_URL) {
	console.error(
		'DATABASE_URL is not set. Run with: node --env-file=.env scripts/import-opentdb.mjs'
	)
	process.exit(1)
}

const rows = JSON.parse(await readFile(FILE, 'utf8'))
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()

let inserted = 0
try {
	await client.query('BEGIN')
	const before = (await client.query('SELECT COUNT(*)::int AS n FROM questions_cache')).rows[0].n

	for (let start = 0; start < rows.length; start += CHUNK) {
		const chunk = rows.slice(start, start + CHUNK).map((row) => ({
			external_id: row.external_id,
			question_text: row.question_text,
			correct_answer: row.correct_answer,
			incorrect_answers: row.incorrect_answers,
			category: row.category,
			difficulty: row.difficulty
		}))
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
			[JSON.stringify(chunk)]
		)
		inserted += result.rowCount ?? 0
		process.stdout.write(`\r${Math.min(start + CHUNK, rows.length)} of ${rows.length} checked…`)
	}

	const after = (await client.query('SELECT COUNT(*)::int AS n FROM questions_cache')).rows[0].n
	console.log(`\n${inserted} added, ${rows.length - inserted} skipped as already in the bank.`)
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
	console.error(`\nImport failed, nothing was saved: ${error.message}`)
	process.exitCode = 1
} finally {
	await client.end()
}
