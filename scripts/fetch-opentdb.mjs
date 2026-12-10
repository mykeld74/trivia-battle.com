#!/usr/bin/env node
/**
 * Downloads every multiple-choice question from the Open Trivia Database (opentdb.com)
 * into .opentdb/opentdb-raw.json. It only downloads; nothing is written to the database.
 *
 *   node scripts/fetch-opentdb.mjs
 *
 * Open Trivia DB allows one request every 5 seconds and 50 questions per request, so a full
 * download takes roughly 8–10 minutes. A session token stops the API repeating questions.
 * Re-running is safe: it starts a fresh download and overwrites the file.
 *
 * Data license: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), from
 * https://opentdb.com — credit Open Trivia DB wherever these questions are used.
 */
import { mkdir, writeFile } from 'node:fs/promises'

const API = 'https://opentdb.com'
const OUT_DIR = '.opentdb'
const OUT_FILE = `${OUT_DIR}/opentdb-raw.json`
const DELAY_MS = 5500
const BATCH = 50

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const decode = (value) => decodeURIComponent(value)

let lastRequest = 0
async function getJson(path) {
	const wait = lastRequest + DELAY_MS - Date.now()
	if (wait > 0) await sleep(wait)
	lastRequest = Date.now()
	const response = await fetch(`${API}${path}`)
	if (!response.ok) throw new Error(`${path} -> HTTP ${response.status}`)
	return response.json()
}

async function main() {
	const global = await getJson('/api_count_global.php')
	console.log(
		`Open Trivia DB reports ${global.overall?.total_num_of_verified_questions} verified questions (all types).`
	)

	const { token } = await getJson('/api_token.php?command=request')
	if (!token) throw new Error('Could not get a session token')

	const questions = []
	let amount = BATCH
	for (;;) {
		const data = await getJson(
			`/api.php?amount=${amount}&type=multiple&encode=url3986&token=${encodeURIComponent(token)}`
		)
		const code = data.response_code
		if (code === 0) {
			for (const item of data.results) {
				questions.push({
					category: decode(item.category),
					difficulty: decode(item.difficulty),
					question: decode(item.question),
					correct_answer: decode(item.correct_answer),
					incorrect_answers: item.incorrect_answers.map(decode)
				})
			}
			process.stdout.write(`\r${questions.length} questions downloaded…`)
			continue
		}
		if (code === 5) {
			// rate limited: back off and retry the same request
			await sleep(DELAY_MS * 2)
			continue
		}
		if (code === 1 && amount > 1) {
			// fewer than `amount` left for this token: ask for smaller batches until empty
			amount = Math.max(1, Math.floor(amount / 2))
			continue
		}
		if (code === 1 || code === 4) break // nothing left: every question has been returned
		throw new Error(`Unexpected response code ${code}`)
	}

	await mkdir(OUT_DIR, { recursive: true })
	await writeFile(
		OUT_FILE,
		JSON.stringify(
			{
				source: 'https://opentdb.com',
				license: 'CC BY-SA 4.0',
				downloadedAt: new Date().toISOString(),
				count: questions.length,
				questions
			},
			null,
			1
		)
	)
	console.log(`\nSaved ${questions.length} multiple-choice questions to ${OUT_FILE}`)
}

main().catch((error) => {
	console.error(`\nDownload failed: ${error.message}`)
	process.exit(1)
})
