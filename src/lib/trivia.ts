import { and, eq, gte, inArray, notInArray, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { pickExact, pickMix, type Mix } from '$lib/question-mix'
import { games, questionUsage, questionsCache } from '$lib/schema'

/**
 * A question isn't asked again in the same group for this many days. Each group is tracked
 * separately, so a question one group has seen can still come up for another group.
 */
export const QUESTION_REUSE_DAYS = 365

/** Only games that actually started count; questions in a game nobody played stay available. */
const PLAYED_STATUSES = ['active', 'finished']

export type CachedQuestion = {
	id: string
	externalId: string
	questionText: string
	correctAnswer: string
	incorrectAnswers: string[]
	category: string
	difficulty: string
}

export async function getQuestionCategories(): Promise<string[]> {
	const rows = await db
		.selectDistinct({ category: questionsCache.category })
		.from(questionsCache)
		.where(eq(questionsCache.retired, false))
		.orderBy(questionsCache.category)

	return rows.map((row) => row.category)
}

/** Every category with its question count, biggest first, for the landing page. */
export async function getCategoryCounts(): Promise<CategoryCount[]> {
	const questions = sql<number>`count(*)`.mapWith(Number)
	return db
		.select({ category: questionsCache.category, questions })
		.from(questionsCache)
		.where(eq(questionsCache.retired, false))
		.groupBy(questionsCache.category)
		.orderBy(sql`count(*) desc`, questionsCache.category)
}

export type CategoryCount = { category: string; questions: number }

/** Headline numbers for the sign-in and landing pages, so they never need hand-editing. */
export async function getBankStats() {
	const [row] = await db
		.select({
			categories: sql<number>`count(distinct ${questionsCache.category})`.mapWith(Number),
			questions: sql<number>`count(*)`.mapWith(Number)
		})
		.from(questionsCache)
		.where(eq(questionsCache.retired, false))

	return { categories: row?.categories ?? 0, questions: row?.questions ?? 0 }
}

export type BankStats = Awaited<ReturnType<typeof getBankStats>>

export async function selectQuestionsForGame({
	orgId,
	count,
	category,
	mix,
	excludeIds = []
}: {
	orgId: string
	count: number
	category?: string
	/** The host's own counts; without them the standard mix applies. */
	mix?: Mix
	/** Questions already picked for earlier rounds of the same game. */
	excludeIds?: string[]
}): Promise<CachedQuestion[]> {
	const usedQuestionIds = [...(await recentlyUsedQuestionIds(orgId)), ...excludeIds]

	/** Up to `count` unused questions of one difficulty, in random order. */
	const draw = async (difficulty: string) => {
		const filters = [eq(questionsCache.difficulty, difficulty), eq(questionsCache.retired, false)]
		if (category) filters.push(eq(questionsCache.category, category))
		if (usedQuestionIds.length > 0) {
			filters.push(notInArray(questionsCache.id, usedQuestionIds))
		}

		const rows = await db
			.select()
			.from(questionsCache)
			.where(and(...filters))
			.orderBy(sql`random()`)
			.limit(count)

		return rows.map(toCachedQuestion)
	}

	const [easy, medium, hard] = await Promise.all([draw('easy'), draw('medium'), draw('hard')])
	const pools = { easy, medium, hard }
	return mix ? pickExact(pools, mix) : pickMix(pools, count)
}

function toCachedQuestion(row: typeof questionsCache.$inferSelect): CachedQuestion {
	return {
		id: row.id,
		externalId: row.externalId,
		questionText: row.questionText,
		correctAnswer: row.correctAnswer,
		incorrectAnswers: row.incorrectAnswers,
		category: row.category,
		difficulty: row.difficulty
	}
}

/** Questions this group has been asked within QUESTION_REUSE_DAYS. */
async function recentlyUsedQuestionIds(orgId: string): Promise<string[]> {
	const reuseCutoff = new Date(Date.now() - QUESTION_REUSE_DAYS * 24 * 60 * 60 * 1000)

	const rows = await db
		.select({ questionId: questionUsage.questionId })
		.from(questionUsage)
		.innerJoin(games, eq(games.id, questionUsage.gameId))
		.where(
			and(
				eq(questionUsage.orgId, orgId),
				gte(questionUsage.askedAt, reuseCutoff),
				inArray(games.status, PLAYED_STATUSES)
			)
		)

	return rows.map((row) => row.questionId)
}

export type QuestionAvailability = {
	category: string
	difficulty: string
	available: number
}

/** Questions this group hasn't been asked within QUESTION_REUSE_DAYS, by category and difficulty. */
export async function getQuestionAvailability(orgId: string): Promise<QuestionAvailability[]> {
	const result = await db.execute(sql`
		SELECT qc.category, qc.difficulty, COUNT(*)::int AS available
		FROM questions_cache qc
		WHERE NOT qc.retired AND NOT EXISTS (
			SELECT 1 FROM question_usage qu
			INNER JOIN games g ON g.id = qu.game_id
			WHERE qu.question_id = qc.id
				AND qu.org_id = ${orgId}
				AND g.status IN (${sql.join(
					PLAYED_STATUSES.map((status) => sql`${status}`),
					sql`, `
				)})
				AND qu.asked_at >= (NOW() AT TIME ZONE 'UTC') - make_interval(days => ${QUESTION_REUSE_DAYS})
		)
		GROUP BY qc.category, qc.difficulty
	`)
	return result.rows.map((row) => ({
		category: String(row.category),
		difficulty: String(row.difficulty),
		available: Number(row.available) || 0
	}))
}
