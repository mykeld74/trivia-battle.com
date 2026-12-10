import { db } from '$lib/db'
import { env } from '$env/dynamic/private'
import { json } from '@sveltejs/kit'
import { sql } from 'drizzle-orm'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = async ({ params, request }) => {
	const internalSecret = request.headers.get('x-partykit-secret')
	if (!env.PARTYKIT_INTERNAL_SECRET || internalSecret !== env.PARTYKIT_INTERNAL_SECRET) {
		return json({ error: 'Forbidden' }, { status: 403 })
	}

	const result = await db.execute(sql`
		SELECT
			qu.question_order,
			qc.id,
			qc.external_id,
			qc.question_text,
			qc.correct_answer,
			qc.incorrect_answers,
			qc.category,
			qc.difficulty
		FROM question_usage qu
		INNER JOIN questions_cache qc ON qc.id = qu.question_id
		WHERE qu.game_id = ${params.gameId}
		ORDER BY qu.question_order ASC
	`)

	return json({ questions: result.rows })
}
