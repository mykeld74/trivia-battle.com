import { and, eq, gte, notInArray, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { questionUsage, questionsCache } from '$lib/schema'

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
		.orderBy(questionsCache.category)

	return rows.map((row) => row.category)
}

export async function selectQuestionsForGame({
	orgId,
	count,
	category,
	difficulty
}: {
	orgId: string
	count: number
	category?: string
	difficulty?: string
}): Promise<CachedQuestion[]> {
	const since30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

	const recentlyUsed = await db
		.select({ questionId: questionUsage.questionId })
		.from(questionUsage)
		.where(and(eq(questionUsage.orgId, orgId), gte(questionUsage.askedAt, since30Days)))

	const usedQuestionIds = recentlyUsed.map((row) => row.questionId)

	const filters = []
	if (category) {
		filters.push(eq(questionsCache.category, category))
	}
	if (difficulty) {
		filters.push(eq(questionsCache.difficulty, difficulty))
	}
	if (usedQuestionIds.length > 0) {
		filters.push(notInArray(questionsCache.id, usedQuestionIds))
	}

	const rows = await db
		.select()
		.from(questionsCache)
		.where(filters.length > 0 ? and(...filters) : undefined)
		.orderBy(sql`random()`)
		.limit(count)

	return rows.map((row) => ({
		id: row.id,
		externalId: row.externalId,
		questionText: row.questionText,
		correctAnswer: row.correctAnswer,
		incorrectAnswers: row.incorrectAnswers as string[],
		category: row.category,
		difficulty: row.difficulty
	}))
}
