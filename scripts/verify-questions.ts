import { neon } from '@neondatabase/serverless'
import { writeFileSync, readFileSync, existsSync } from 'fs'

const sql = neon(process.env.DATABASE_URL!)
const OLLAMA_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
const MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:32b'
const BATCH_SIZE = 8
const PROGRESS_FILE = '/tmp/trivia-verify-progress.json'
const ISSUES_FILE = '/tmp/trivia-verify-issues.json'

type Row = {
	question_text: string
	correct_answer: string
	incorrect_answers: string[] | string
	category: string
	difficulty: string
}

type Issue = {
	questionText: string
	correctAnswer: string
	category: string
	difficulty: string
	verdict: 'incorrect' | 'ambiguous' | 'wrong_format'
	reason: string
	suggestedAnswer?: string
}

type Progress = { lastIndex: number; issues: Issue[] }

function parseIncorrect(raw: string[] | string): string[] {
	if (Array.isArray(raw)) return raw
	return JSON.parse(raw) as string[]
}

async function verifyBatch(questions: Row[]): Promise<Issue[]> {
	const payload = questions.map((q, i) => ({
		n: i + 1,
		question: q.question_text,
		markedCorrect: q.correct_answer,
		options: [q.correct_answer, ...parseIncorrect(q.incorrect_answers)],
		category: q.category,
		difficulty: q.difficulty
	}))

	const prompt = `You are a strict trivia fact-checker. For each question below, verify whether the marked correct answer is factually correct and unambiguous.

Rules:
- "incorrect": the marked correct answer is wrong; provide suggestedAnswer with the right answer
- "ambiguous": multiple options could be argued correct, or the question is poorly worded
- "wrong_format": true/false question has wrong structure (e.g. both answers same)
- If correct, omit that question from results entirely

Category constraints:
- Sports: only NFL, NBA, MLB, NHL, Olympics (not soccer/football outside US, cricket, rugby)
- Star Wars: only theatrical films Episodes I-IX, Rogue One, Solo (not TV series, books, games)

Questions:
${JSON.stringify(payload, null, 2)}

Respond ONLY with valid JSON:
{
  "results": [
    { "n": 1, "verdict": "incorrect", "reason": "...", "suggestedAnswer": "..." }
  ]
}`

	const response = await fetch(`${OLLAMA_URL}/api/generate`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ model: MODEL, prompt, stream: false, format: 'json' })
	})

	if (!response.ok) {
		throw new Error(`Ollama ${response.status}`)
	}

	const data = await response.json()
	const parsed = JSON.parse(data.response) as {
		results?: { n: number; verdict: Issue['verdict']; reason: string; suggestedAnswer?: string }[]
	}

	const issues: Issue[] = []
	for (const r of parsed.results ?? []) {
		const q = questions[r.n - 1]
		if (!q) continue
		issues.push({
			questionText: q.question_text,
			correctAnswer: q.correct_answer,
			category: q.category,
			difficulty: q.difficulty,
			verdict: r.verdict,
			reason: r.reason,
			suggestedAnswer: r.suggestedAnswer
		})
	}
	return issues
}

function loadProgress(): Progress {
	if (!existsSync(PROGRESS_FILE)) return { lastIndex: 0, issues: [] }
	return JSON.parse(readFileSync(PROGRESS_FILE, 'utf8')) as Progress
}

function saveProgress(p: Progress) {
	writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2))
}

async function main() {
	const limit = Number(process.env.VERIFY_LIMIT || 0)
	const rows = await sql`
		SELECT question_text, correct_answer, incorrect_answers, category, difficulty
		FROM questions_cache
		WHERE external_id LIKE 'gen-%'
		ORDER BY category, difficulty, question_text
	`
	const questions = (limit > 0 ? rows.slice(0, limit) : rows) as Row[]
	const progress = loadProgress()
	const start = progress.lastIndex

	console.error(`Verifying ${questions.length} questions from index ${start}...`)

	for (let i = start; i < questions.length; i += BATCH_SIZE) {
		const batch = questions.slice(i, i + BATCH_SIZE)
		try {
			const batchIssues = await verifyBatch(batch)
			progress.issues.push(...batchIssues)
			progress.lastIndex = i + BATCH_SIZE
			saveProgress(progress)
			if (batchIssues.length > 0) {
				console.error(
					`[${i}-${i + batch.length}] ${batchIssues.length} issue(s):`,
					batchIssues.map((x) => x.questionText.slice(0, 50)).join('; ')
				)
			} else {
				console.error(`[${i}-${i + batch.length}] OK`)
			}
		} catch (err) {
			console.error(`Batch ${i} failed:`, err)
			saveProgress(progress)
			process.exit(1)
		}
		await new Promise((r) => setTimeout(r, 500))
	}

	writeFileSync(ISSUES_FILE, JSON.stringify(progress.issues, null, 2))
	console.error(`\nDone. ${progress.issues.length} issues → ${ISSUES_FILE}`)
}

main().catch(console.error)
