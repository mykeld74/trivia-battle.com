import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { prebuiltRounds, questionsCache } from '$lib/schema'
import type { PrebuiltOption } from '$lib/game-setup'
import {
	PLAYED_STATUSES,
	QUESTION_REUSE_DAYS,
	recentlyUsedQuestionIds,
	selectQuestionsForGame,
	toCachedQuestion,
	type CachedQuestion
} from '$lib/trivia'

/** Every saved round, marked with whether this group has played it recently. */
export async function listPrebuiltRounds(orgId: string): Promise<PrebuiltOption[]> {
	const [rounds, played] = await Promise.all([
		db
			.select({
				id: prebuiltRounds.id,
				category: prebuiltRounds.category,
				number: prebuiltRounds.number
			})
			.from(prebuiltRounds)
			.orderBy(prebuiltRounds.category, prebuiltRounds.number),
		db.execute(sql`
			SELECT DISTINCT setting ->> 'presetId' AS id
			FROM games g
			CROSS JOIN LATERAL jsonb_array_elements(g.round_settings) AS setting
			WHERE g.org_id = ${orgId}
				AND g.status IN (${sql.join(
					PLAYED_STATUSES.map((status) => sql`${status}`),
					sql`, `
				)})
				AND g.created_at >= (NOW() AT TIME ZONE 'UTC') - make_interval(days => ${QUESTION_REUSE_DAYS})
				AND setting ->> 'presetId' IS NOT NULL
		`)
	])

	const playedIds = new Set(played.rows.map((row) => String(row.id)))
	return rounds.map((round) => ({ ...round, played: playedIds.has(round.id) }))
}

/**
 * A saved round's questions, in their saved order. Any the group has already seen (in a random
 * round, say) is swapped for an unused one of the same category and difficulty.
 */
export async function pickPrebuiltQuestions(
	orgId: string,
	presetId: string,
	excludeIds: string[]
): Promise<CachedQuestion[]> {
	const [round] = await db.select().from(prebuiltRounds).where(eq(prebuiltRounds.id, presetId))
	if (!round) return []

	const [rows, used] = await Promise.all([
		db.select().from(questionsCache).where(inArray(questionsCache.id, round.questionIds)),
		recentlyUsedQuestionIds(orgId)
	])
	const byId = new Map(rows.map((row) => [row.id, toCachedQuestion(row)]))
	const unavailable = new Set([...used, ...excludeIds])
	const taken = [...excludeIds, ...round.questionIds]
	const picked: CachedQuestion[] = []

	for (const id of round.questionIds) {
		const saved = byId.get(id)
		if (saved && !unavailable.has(id)) {
			picked.push(saved)
			continue
		}
		const [swap] = await selectQuestionsForGame({
			orgId,
			count: 1,
			category: round.category,
			difficulties: saved ? [saved.difficulty] : ['medium'],
			excludeIds: [...taken, ...picked.map((question) => question.id)]
		})
		if (swap) picked.push(swap)
	}

	return picked
}
