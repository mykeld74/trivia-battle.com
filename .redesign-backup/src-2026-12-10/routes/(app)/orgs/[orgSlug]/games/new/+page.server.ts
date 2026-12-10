import { getQuestionCategories, selectQuestionsForGame } from '$lib/trivia'
import { db } from '$lib/db'
import { gamePlayers, games, questionUsage } from '$lib/schema'
import { sql } from 'drizzle-orm'
import { fail, redirect } from '@sveltejs/kit'
import { z } from 'zod'
import { auth } from '$lib/auth'
import type { Actions, PageServerLoad } from './$types'

const MIN_PLAYERS = import.meta.env.DEV ? 1 : 2
const MAX_PLAYERS = 20

const gameSchema = z.object({
	timerSeconds: z.coerce.number().int().min(10).max(30),
	totalQuestions: z.coerce.number().int().min(5).max(20),
	category: z.string().optional(),
	difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
	selectedPlayerIds: z.array(z.string()).max(MAX_PLAYERS - 1)
})

type MemberRow = {
	id: string
	name: string | null
	email: string
	role: string
}

export const load: PageServerLoad = async ({ params, request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw redirect(302, '/login')
	}

	const orgResult = await db.execute(sql`
		SELECT o.id, o.name, o.slug
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id}
		LIMIT 1
	`)

	const org = orgResult.rows[0] as { id: string; name: string; slug: string } | undefined
	if (!org) {
		throw redirect(302, '/orgs')
	}

	const membersResult = await db.execute(sql`
		SELECT u.id, u.name, u.email, m.role
		FROM member m
		INNER JOIN "user" u ON u.id = m.user_id
		WHERE m.organization_id = ${org.id}
		ORDER BY u.name ASC
	`)

	const categories = await getQuestionCategories()

	return {
		org,
		members: membersResult.rows as unknown as MemberRow[],
		currentUserId: session.user.id,
		categories
	}
}

export const actions: Actions = {
	default: async ({ request, params }) => {
		const session = await auth.api.getSession({ headers: request.headers })
		if (!session) {
			throw redirect(302, '/login')
		}

		const orgResult = await db.execute(sql`
			SELECT o.id
			FROM organization o
			INNER JOIN member m ON m.organization_id = o.id
			WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id}
			LIMIT 1
		`)
		const org = orgResult.rows[0] as { id: string } | undefined
		if (!org) {
			return fail(403, { message: 'Not a member of this org' })
		}

		const formData = await request.formData()
		const parsed = gameSchema.safeParse({
			timerSeconds: formData.get('timerSeconds'),
			totalQuestions: formData.get('totalQuestions'),
			category: formData.get('category') || undefined,
			difficulty: formData.get('difficulty') || undefined,
			selectedPlayerIds: formData.getAll('selectedPlayerIds').map(String)
		})

		if (!parsed.success) {
			return fail(400, { message: 'Invalid game configuration' })
		}

		const { timerSeconds, totalQuestions, category, difficulty, selectedPlayerIds } = parsed.data
		const invitedPlayerIds = [...new Set([session.user.id, ...selectedPlayerIds])]
		if (invitedPlayerIds.length < MIN_PLAYERS) {
			return fail(400, { message: `Minimum ${MIN_PLAYERS} players required` })
		}
		if (invitedPlayerIds.length > MAX_PLAYERS) {
			return fail(400, { message: `Maximum ${MAX_PLAYERS} players allowed` })
		}

		if (category) {
			const validCategories = await getQuestionCategories()
			if (!validCategories.includes(category)) {
				return fail(400, { message: 'Invalid category selected' })
			}
		}

		const cachedQuestions = await selectQuestionsForGame({
			orgId: org.id,
			count: totalQuestions,
			category: category || undefined,
			difficulty: difficulty || undefined
		})
		if (cachedQuestions.length < totalQuestions) {
			return fail(400, {
				message: 'Not enough unused questions in the bank for this configuration'
			})
		}

		const gameId = crypto.randomUUID()
		await db.transaction(async (tx) => {
			await tx.insert(games).values({
				id: gameId,
				orgId: org.id,
				hostUserId: session.user.id,
				timerSeconds,
				totalQuestions,
				category: category || null,
				difficulty: difficulty || null,
				partykitRoomId: gameId
			})

			await tx.insert(questionUsage).values(
				cachedQuestions.map((question, index) => ({
					gameId,
					questionId: question.id,
					orgId: org.id,
					questionOrder: index
				}))
			)

			await tx.insert(gamePlayers).values(
				invitedPlayerIds.map((userId) => ({
					gameId,
					userId,
					connectionStatus: userId === session.user.id ? 'invited' : 'invited'
				}))
			)
		})

		throw redirect(303, `/orgs/${params.orgSlug}/games/${gameId}`)
	}
}
