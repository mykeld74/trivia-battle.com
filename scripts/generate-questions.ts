import { neon } from '@neondatabase/serverless'
import { v4 as uuidv4 } from 'uuid'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname } from 'path'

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

/** Share of a category's questions at each difficulty when using --per-category. */
const DIFFICULTY_SHARE: Record<string, number> = { easy: 0.4, medium: 0.4, hard: 0.2 }
/** Most questions asked of the model in one call; bigger batches get sloppy. */
const MAX_PER_CALL = 20

/** The specialty categories, generated with: --new --per-category 150 */
const NEW_CATEGORIES = [
  'Weird Laws Around the World',
  'Inventions That Failed',
  'Famous Last Words',
  'Strange-but-True History',
  'Body Oddities',
  'Mascots & Brand Logos',
  'Fake or Real?',
  "80s & '90s Nostalgia",
  'Movie Quotes',
  'TV Theme Songs & Sitcoms',
  'Famous Firsts',
  'World Capitals & Flags',
  'Animal Kingdom',
  'Food & Drink Origins',
]

/** Categories that read badly as true/false get none; the rest use TRUE_FALSE_RATIO. */
const TRUE_FALSE_RATIOS: Record<string, number> = {
  'Fake or Real?': 0,
  'Famous Last Words': 0,
  'Movie Quotes': 0,
  'World Capitals & Flags': 0.05,
}

const CATEGORY_NOTES: Record<string, string> = {
  'Weird Laws Around the World': `Real laws that are still on the books, or were until recently, in a named country, state or city. Only include laws you are certain are real and well documented. Do NOT include laws that are widely repeated internet myths. Name the place in the question.`,
  'Inventions That Failed': `Real products and inventions that flopped commercially or technically (for example Betamax, the Segway's sales, Google Glass, New Coke, the Edsel). Ask about what the product was, who made it, when, or why it failed. Do NOT include inventions that eventually succeeded.`,
  'Famous Last Words': `The documented last words, or famous parting lines, of real historical figures. Only include words that are well sourced by historians. Do NOT include quotes that are commonly misattributed or apocryphal. Ask who said them, or what the context was.`,
  'Strange-but-True History': `Odd, surprising events and facts from history that are well documented (for example the Great Molasses Flood, the Emu War, the Dancing Plague of 1518). Each must be verifiable in standard references. Do NOT include myths or disputed stories.`,
  'Body Oddities': `Fun, accurate human anatomy and physiology facts (bones, organs, senses, blood, the brain, reflexes, records). Family friendly. Avoid anything graphic, medical advice, or facts that are commonly repeated myths (for example you use 10% of your brain).`,
  'Mascots & Brand Logos': `Well-known brand mascots, slogans and logo details (for example the hidden arrow in the FedEx logo, the Michelin Man's name, Tony the Tiger). Questions must be answerable from words alone, never by looking at an image. Brands should be widely known in the United States.`,
  'Fake or Real?': `Each question presents four statements that all sound like surprising facts. Exactly ONE is made up and the other three are true. The question text must be "Which of these is NOT a real fact?" or a close variation, and the four options are the four statements. The correct answer is the made-up one. The three true statements must be verifiably real. The fake must sound plausible but be clearly false to an expert.`,
  "80s & '90s Nostalgia": `Pop culture from 1980 to 1999: toys, cartoons, music, fashion, video games, movies, TV, fads and technology. Aimed at people who grew up in the United States.`,
  'Movie Quotes': `Famous, widely known lines from well-known films. Ask which movie a line is from, who said it, or to complete the line. Quote only lines you are certain of word for word. Keep quotes short and do not include whole speeches.`,
  'TV Theme Songs & Sitcoms': `American and British sitcoms and the shows' theme songs: who sang the theme, the opening lyrics' topic, setting, main characters, famous episodes, catchphrases. Questions must be answerable from words alone, never by hearing audio.`,
  'Famous Firsts': `First occurrences in history and culture: first person, first invention, first film, first flight, first in space, first on the moon, first product. Each answer must be a single well-documented fact, not a disputed claim.`,
  'World Capitals & Flags': `National capitals and flag facts (colors, symbols, stripes, which country's flag is the only one with a given feature). Questions must be answerable from words alone, never by looking at an image. Use current, widely accepted capitals.`,
  'Animal Kingdom': `Animals of every kind: mammals, birds, reptiles, insects, marine life. Behavior, habitats, records, babies and group names, anatomy. Accurate, and avoid myths such as goldfish having a three second memory.`,
  'Food & Drink Origins': `Where foods and drinks came from and who invented them: countries of origin, inventors, how dishes got their names, the history of drinks. Only well documented origins; avoid stories with several competing claims unless the question says so.`,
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
  const trueFalseCount = Math.round(count * (TRUE_FALSE_RATIOS[category] ?? TRUE_FALSE_RATIO))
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

async function callOllama(
  prompt: string
): Promise<{ questions: Question[] } | null | 'network-error'> {
  // Network drops (for example a VPN reconnecting) get a few patient retries.
  for (let attempt = 1; attempt <= 4; attempt++) {
    const result = await callOllamaOnce(prompt)
    if (result !== 'network-error') return result
    if (attempt < 4) {
      console.error(`  Model unreachable; retrying in ${attempt * 30}s (attempt ${attempt} of 3)`)
      await new Promise(resolve => setTimeout(resolve, attempt * 30_000))
    }
  }
  return 'network-error'
}

async function callOllamaOnce(
  prompt: string
): Promise<{ questions: Question[] } | null | 'network-error'> {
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
    console.error('  Failed to call Ollama:', (err as Error).cause ?? err)
    return err instanceof TypeError ? 'network-error' : null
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

  // --new                 the specialty categories
  // --category "Name"      only this category (repeat for several)
  // --per-category 150     questions wanted in each chosen category (40/40/20 easy/medium/hard)
  const args = process.argv.slice(2)
  const picked: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--category' && args[i + 1]) picked.push(args[++i])
  }
  const perCategoryIndex = args.indexOf('--per-category')
  const perCategory = perCategoryIndex >= 0 ? Number(args[perCategoryIndex + 1]) : 0
  // --out file.json       write the questions to a file for review instead of inserting them
  const outIndex = args.indexOf('--out')
  const outFile = outIndex >= 0 ? args[outIndex + 1] : ''
  const collected: Question[] = []
  // A rerun with the same --out file carries on from what is already in it.
  if (outFile && existsSync(outFile)) {
    for (const saved of JSON.parse(readFileSync(outFile, 'utf8'))) {
      collected.push({
        questionText: saved.question,
        correctAnswer: saved.correct,
        incorrectAnswers: saved.incorrect,
        category: saved.category,
        difficulty: saved.difficulty,
      })
    }
    console.log(`Resuming: ${collected.length} questions already in ${outFile}`)
  }
  const writeCollected = () => {
    mkdirSync(dirname(outFile), { recursive: true })
    writeFileSync(
      outFile,
      JSON.stringify(
        collected.map(q => ({
          category: q.category,
          difficulty: q.difficulty,
          question: q.questionText,
          correct: q.correctAnswer,
          incorrect: q.incorrectAnswers,
        })),
        null,
        1
      )
    )
  }
  const chosen = picked.length > 0 ? picked : args.includes('--new') ? NEW_CATEGORIES : CATEGORIES

  // One entry per call to the model: a category, a difficulty and how many to ask for.
  const combinations: { category: string; difficulty: string; count: number }[] = []
  for (const category of chosen) {
    for (const difficulty of DIFFICULTIES) {
      let remaining = perCategory
        ? Math.round(perCategory * DIFFICULTY_SHARE[difficulty])
        : Math.ceil(TARGET_NEW_QUESTIONS / (chosen.length * DIFFICULTIES.length))
      while (remaining > 0) {
        const count = Math.min(MAX_PER_CALL, remaining)
        combinations.push({ category, difficulty, count })
        remaining -= count
      }
    }
  }
  const wanted = combinations.reduce((total, batch) => total + batch.count, 0)
  console.log(`Targeting ${wanted} new questions in ${combinations.length} batches\n`)

  let totalGenerated = 0
  let totalDuplicates = 0
  let totalInvalid = 0
  let totalInserted = 0

  // Track newly inserted texts to catch cross-batch duplicates too
  const insertedTexts = [...allExistingTexts, ...collected.map(q => q.questionText)]
  // On a resumed run, skip what an earlier run already produced for each category and difficulty.
  const have = new Map<string, number>()
  for (const q of collected) {
    const haveKey = `${q.category}|${q.difficulty}`
    have.set(haveKey, (have.get(haveKey) ?? 0) + 1)
  }

  for (const { category, difficulty, count } of combinations) {
    const wantedHere = perCategory ? Math.round(perCategory * DIFFICULTY_SHARE[difficulty]) : 0
    if (outFile && wantedHere && (have.get(`${category}|${difficulty}`) ?? 0) >= wantedHere * 0.8) {
      console.log(`Skipping ${category} / ${difficulty}: already has enough in ${outFile}`)
      continue
    }
    console.log(`Generating: ${category} / ${difficulty} (${count})...`)

    const key = `${category}|${difficulty}`
    // Later batches also see what earlier ones in this run added, so they don't repeat topics.
    const existingForBatch = (existingMap.get(key) || []).slice(-EXISTING_CONTEXT_PER_BATCH)

    const prompt = buildPrompt(category, difficulty, count, existingForBatch)
    const result = await callOllama(prompt)

    if (result === 'network-error') {
      console.error(`\nThe model stayed unreachable. Stopping so you can reconnect and run again.`)
      break
    }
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
      existingMap.set(key, [...(existingMap.get(key) || []), q.questionText])
    }

    let inserted: number
    if (outFile) {
      collected.push(...valid)
      const haveKey = `${category}|${difficulty}`
      have.set(haveKey, (have.get(haveKey) ?? 0) + valid.length)
      writeCollected()
      inserted = valid.length
    } else {
      inserted = await insertQuestions(valid)
    }
    totalInserted += inserted

    console.log(
      `  Generated ${result.questions.length} → ${valid.length} unique → ${inserted} inserted` +
        (totalDuplicates > 0 ? ` (${totalDuplicates} dupes so far)` : '')
    )

    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  if (outFile) {
    writeCollected()
    console.log(`\nWrote ${collected.length} questions to ${outFile} (nothing inserted)`)
  }

  console.log(`\n— Summary —`)
  console.log(`Generated:   ${totalGenerated}`)
  console.log(`Duplicates:  ${totalDuplicates}`)
  console.log(`Invalid:     ${totalInvalid}`)
  console.log(`Inserted:    ${totalInserted}`)
  console.log(`DB total:    ~${existing.length + totalInserted}`)
}

main().catch(console.error)