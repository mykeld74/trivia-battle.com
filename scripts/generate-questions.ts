import { neon } from '@neondatabase/serverless'
import { v4 as uuidv4 } from 'uuid'

const sql = neon(process.env.DATABASE_URL!)

const OLLAMA_URL = process.env.OLLAMA_BASE_URL || 'http://md-server:11434'
const MODEL = 'qwen2.5:32b'
const TARGET_NEW_QUESTIONS = 500
const SIMILARITY_THRESHOLD = 0.8
const EXISTING_CONTEXT_PER_BATCH = 25
const TRUE_FALSE_RATIO = 0.15

const CATEGORIES = [
  'General Knowledge',
  'Geography',
  'History',
  'Science',
  'Sports',
  'Entertainment',
  'Music',
  'Movies & TV',
  'Star Wars',
]

const DIFFICULTIES = ['easy', 'medium', 'hard']

const CATEGORY_NOTES: Record<string, string> = {
  Sports: `Focus ONLY on: American Football (NFL), Basketball (NBA), Baseball (MLB), Ice Hockey (NHL), and the Olympics. Do NOT include soccer, rugby, cricket, or any other international sports.`,
  'Star Wars': `Focus ONLY on the Star Wars theatrical movies: Episodes I–IX, Rogue One, and Solo. Do NOT include Clone Wars, Rebels, The Mandalorian, Andor, books, comics, or games.`,
}

interface Question {
  questionText: string
  correctAnswer: string
  incorrectAnswers: string[]
  category: string
  difficulty: string
}

interface ExistingQuestion {
  questionText: string
  category: string
  difficulty: string
}

// Levenshtein distance for fuzzy matching
function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function similarity(a: string, b: string): number {
  const normalize = (s: string) => s.toLowerCase().trim()
  const na = normalize(a)
  const nb = normalize(b)
  const maxLen = Math.max(na.length, nb.length)
  if (maxLen === 0) return 1
  return 1 - levenshtein(na, nb) / maxLen
}

function isDuplicate(newQuestion: string, existing: string[]): boolean {
  return existing.some(q => similarity(newQuestion, q) >= SIMILARITY_THRESHOLD)
}

async function fetchExistingQuestions(): Promise<ExistingQuestion[]> {
  const rows = await sql`
    SELECT question_text, category, difficulty
    FROM questions_cache
    ORDER BY cached_at DESC
  `
  return rows.map(r => ({
    questionText: r.question_text as string,
    category: r.category as string,
    difficulty: r.difficulty as string,
  }))
}

function buildPrompt(
  category: string,
  difficulty: string,
  count: number,
  existingTexts: string[]
): string {
  const trueFalseCount = Math.round(count * TRUE_FALSE_RATIO)
  const multipleChoiceCount = count - trueFalseCount

  const difficultyGuide = {
    easy: 'well-known facts that most people would know',
    medium: 'facts that require some knowledge of the subject',
    hard: 'specific, detailed facts that only enthusiasts or experts would know',
  }[difficulty]

  const categoryNote = CATEGORY_NOTES[category]
    ? `\nIMPORTANT: ${CATEGORY_NOTES[category]}`
    : ''

  const existingContext =
    existingTexts.length > 0
      ? `\nALREADY COVERED — do not repeat or closely rephrase these topics:\n${existingTexts.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`
      : ''

  return `You are a trivia question generator. Generate exactly ${count} trivia questions for the category "${category}" at "${difficulty}" difficulty.${categoryNote}

Difficulty guide: ${difficultyGuide}${existingContext}
Requirements:
- Generate exactly ${multipleChoiceCount} multiple choice questions with 4 answer options (1 correct, 3 incorrect)
- Generate exactly ${trueFalseCount} true/false questions
- For true/false questions, incorrectAnswers must be a single-item array containing only "True" or "False" (whichever is wrong)
- All answers must be factually accurate
- Questions must be clear and unambiguous
- Vary the question style — do not start every question with "What is"
- Do not repeat or closely rephrase any of the already covered topics above

Respond ONLY with a valid JSON object in this exact format, no preamble, no markdown backticks:
{
  "questions": [
    {
      "questionText": "string",
      "correctAnswer": "string",
      "incorrectAnswers": ["string", "string", "string"],
      "category": "${category}",
      "difficulty": "${difficulty}"
    }
  ]
}`
}

async function callOllama(prompt: string): Promise<{ questions: Question[] } | null> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        stream: false,
        format: 'json',
      }),
    })

    if (!response.ok) {
      console.error(`  Ollama error: ${response.status} ${response.statusText}`)
      return null
    }

    const data = await response.json()
    const parsed = JSON.parse(data.response)

    if (!parsed.questions || !Array.isArray(parsed.questions)) {
      console.error('  Invalid response structure from Ollama')
      return null
    }

    return parsed
  } catch (err) {
    console.error('  Failed to call Ollama:', err)
    return null
  }
}

function validateQuestion(q: Question): boolean {
  if (!q.questionText || typeof q.questionText !== 'string') return false
  if (!q.correctAnswer || typeof q.correctAnswer !== 'string') return false
  if (!Array.isArray(q.incorrectAnswers) || q.incorrectAnswers.length === 0) return false
  if (q.incorrectAnswers.length > 3) return false
  if (!q.category || !q.difficulty) return false
  return true
}

async function insertQuestions(questions: Question[]): Promise<number> {
  let inserted = 0
  for (const q of questions) {
    try {
      await sql`
        INSERT INTO questions_cache (
          id, external_id, question_text, correct_answer,
          incorrect_answers, category, difficulty
        ) VALUES (
          ${uuidv4()},
          ${'gen-' + uuidv4()},
          ${q.questionText},
          ${q.correctAnswer},
          ${JSON.stringify(q.incorrectAnswers)},
          ${q.category},
          ${q.difficulty}
        )
        ON CONFLICT (external_id) DO NOTHING
      `
      inserted++
    } catch (err) {
      console.error(`  Insert failed: ${q.questionText?.slice(0, 60)}`, err)
    }
  }
  return inserted
}

async function main() {
  console.log('Fetching existing questions from DB...')
  const existing = await fetchExistingQuestions()
  console.log(`Found ${existing.length} existing questions\n`)

  // Build a lookup map of existing texts by category+difficulty for context
  const existingMap = new Map<string, string[]>()
  for (const q of existing) {
    const key = `${q.category}|${q.difficulty}`
    if (!existingMap.has(key)) existingMap.set(key, [])
    existingMap.get(key)!.push(q.questionText)
  }

  // All existing question texts for duplicate checking
  const allExistingTexts = existing.map(q => q.questionText)

  const combinations = CATEGORIES.flatMap(cat =>
    DIFFICULTIES.map(diff => ({ category: cat, difficulty: diff }))
  )

  const perBatch = Math.ceil(TARGET_NEW_QUESTIONS / combinations.length)

  console.log(`Targeting ${TARGET_NEW_QUESTIONS} new questions`)
  console.log(`${combinations.length} batches × ~${perBatch} questions each\n`)

  let totalGenerated = 0
  let totalDuplicates = 0
  let totalInvalid = 0
  let totalInserted = 0

  // Track newly inserted texts to catch cross-batch duplicates too
  const insertedTexts = [...allExistingTexts]

  for (const { category, difficulty } of combinations) {
    console.log(`Generating: ${category} / ${difficulty}...`)

    const key = `${category}|${difficulty}`
    const existingForBatch = (existingMap.get(key) || []).slice(-EXISTING_CONTEXT_PER_BATCH)

    const prompt = buildPrompt(category, difficulty, perBatch, existingForBatch)
    const result = await callOllama(prompt)

    if (!result) {
      console.error(`  Skipping batch — Ollama call failed`)
      continue
    }

    totalGenerated += result.questions.length

    const valid: Question[] = []
    for (const q of result.questions) {
      if (!validateQuestion(q)) {
        totalInvalid++
        console.warn(`  Invalid: ${q.questionText?.slice(0, 60)}`)
        continue
      }
      if (isDuplicate(q.questionText, insertedTexts)) {
        totalDuplicates++
        console.warn(`  Duplicate: ${q.questionText?.slice(0, 60)}`)
        continue
      }
      valid.push(q)
      insertedTexts.push(q.questionText)
    }

    const inserted = await insertQuestions(valid)
    totalInserted += inserted

    console.log(
      `  Generated ${result.questions.length} → ${valid.length} unique → ${inserted} inserted` +
        (totalDuplicates > 0 ? ` (${totalDuplicates} dupes so far)` : '')
    )

    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  console.log(`\n— Summary —`)
  console.log(`Generated:   ${totalGenerated}`)
  console.log(`Duplicates:  ${totalDuplicates}`)
  console.log(`Invalid:     ${totalInvalid}`)
  console.log(`Inserted:    ${totalInserted}`)
  console.log(`DB total:    ~${existing.length + totalInserted}`)
}

main().catch(console.error)