import {
	getQuestionAvailability,
	getQuestionCategories,
	selectQuestionsForGame,
	type CachedQuestion
} from '$lib/trivia'
import { db } from '$lib/db'
import { gamePlayers, games, questionUsage } from '$lib/schema'
import { sql } from 'drizzle-orm'
import { fail, redirect } from '@sveltejs/kit'
import { z } from 'zod'
import { requireScoreManager } from '$lib/server/org-access'
import { lastSetupFor } from '$lib/server/game-setup'
import { GAME_LIMITS, roundSettingLabel } from '$lib/game-setup'
import type { RoundSetting } from '$lib/partykit-events'
import type { Actions, PageServerLoad } from './$types'

const MIN_PLAYERS = import.meta.env.DEV ? 1 : 2
const NOT_ALLOWED = 'Only group owners and admins can set up games'

// One comma-separated list per round, e.g. "easy,hard"; empty means any.
const difficultiesField = z
	.string()
	.transform((value) => [...new Set(value.split(',').filter(Boolean))])
	.pipe(z.array(z.enum(['easy', 'medium', 'hard'])))
	// all three is the same as any
	.transform((list) => (list.length === 3 ? [] : list))

const gameSchema = z
	.object({
		rounds: z.coerce.number().int().min(1).max(GAME_LIMITS.maxRounds),
		questionsPerRound: z.coerce
			.number()
			.int()
			.min(GAME_LIMITS.minQuestionsPerRound)
			.max(GAME_LIMITS.maxQuestionsPerRound),
		timerSeconds: z.coerce
			.number()
			.int()
			.min(GAME_LIMITS.minTimerSeconds)
			.max(GAME_LIMITS.maxTimerSeconds),
		roundCategories: z.array(z.string().transform((value) => value || null)),
		roundDifficulties: z.array(difficultiesField),
		selectedPlayerIds: z.array(z.string()).max(GAME_LIMITS.maxPlayers - 1)
	})
	.refine((game) => game.rounds * game.questionsPerRound <= GAME_LIMITS.maxTotalQuestions, {
		message: `Keep the game to ${GAME_LIMITS.maxTotalQuestions} questions or fewer`
	})

type MemberRow = {
	id: string
	name: string | null
	email: string
	role: string
}

function roundLabel(setting: RoundSetting): string {
	return roundSettingLabel(setting).toLowerCase()
}

export const load: PageServerLoad = async ({ params, request }) => {
	const { session, org } = await requireScoreManager(request, params.orgSlug, NOT_ALLOWED)

	const [membersResult, categories, availability] = await Promise.all([
		db.execute(sql`
			SELECT u.id, u.name, u.email, m.role
			FROM member m
			INNER JOIN "user" u ON u.id = m.user_id
			WHERE m.organization_id = ${org.id} AND m.suspended = false
			ORDER BY u.name ASC
		`),
		getQuestionCategories(),
		getQuestionAvailability(org.id)
	])

	const members = membersResult.rows as unknown as MemberRow[]
	const defaults = await lastSetupFor(
		org.id,
		session.user.id,
		members.map((member) => member.id)
	)

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		members,
		currentUserId: session.user.id,
		categories,
		availability,
		defaults
	}
}

export const actions: Actions = {
	default: async ({ request, params }) => {
		const formData = await request.formData()
		const { session, org } = await requireScoreManager(request, params.orgSlug, NOT_ALLOWED)

		const parsed = gameSchema.safeParse({
			rounds: formData.get('rounds'),
			questionsPerRound: formData.get('questionsPerRound'),
			timerSeconds: formData.get('timerSeconds'),
			roundCategories: formData.getAll('roundCategory').map(String),
			roundDifficulties: formData.getAll('roundDifficulty').map(String),
			selectedPlayerIds: formData.getAll('selectedPlayerIds').map(String)
		})
		if (!parsed.success) {
			return fail(400, { message: parsed.error.issues[0]?.message ?? 'Check the game settings' })
		}

		const { rounds, questionsPerRound, timerSeconds, selectedPlayerIds } = parsed.data
		const invitedPlayerIds = [...new Set([session.user.id, ...selectedPlayerIds])]
		if (invitedPlayerIds.length < MIN_PLAYERS) {
			return fail(400, { message: `Pick at least ${MIN_PLAYERS} players` })
		}
		if (invitedPlayerIds.length > GAME_LIMITS.maxPlayers) {
			return fail(400, { message: `A game can have up to ${GAME_LIMITS.maxPlayers} players` })
		}

		const validCategories = new Set(await getQuestionCategories())
		const roundSettings: RoundSetting[] = Array.from({ length: rounds }, (_, index) => ({
			category: parsed.data.roundCategories[index] ?? parsed.data.roundCategories[0] ?? null,
			difficulties: parsed.data.roundDifficulties[index] ?? parsed.data.roundDifficulties[0] ?? []
		}))
		const badRound = roundSettings.findIndex(
			(setting) => setting.category && !validCategories.has(setting.category)
		)
		if (badRound !== -1) {
			return fail(400, { message: `Round ${badRound + 1} has a category that doesn't exist` })
		}

		// Pick each round's questions in turn so no question repeats within the game.
		const picked: CachedQuestion[] = []
		for (const [index, setting] of roundSettings.entries()) {
			const roundQuestions = await selectQuestionsForGame({
				orgId: org.id,
				count: questionsPerRound,
				category: setting.category ?? undefined,
				difficulties: setting.difficulties,
				excludeIds: picked.map((question) => question.id)
			})
			if (roundQuestions.length < questionsPerRound) {
				return fail(400, {
					message: `Round ${index + 1} needs ${questionsPerRound} questions but only ${roundQuestions.length} unused ones match ${roundLabel(setting)}. Pick fewer questions per round or loosen the filters.`
				})
			}
			picked.push(...roundQuestions)
		}

		// Single category/difficulty columns keep older views working; null when rounds differ.
		const sharedCategory = roundSettings.every(
			(setting) => setting.category === roundSettings[0].category
		)
			? roundSettings[0].category
			: null
		const onlyDifficulty = roundSettings[0].difficulties.length === 1
		const sharedDifficulty =
			onlyDifficulty &&
			roundSettings.every(
				(setting) =>
					setting.difficulties.length === 1 &&
					setting.difficulties[0] === roundSettings[0].difficulties[0]
			)
				? roundSettings[0].difficulties[0]
				: null

		const gameId = crypto.randomUUID()
		await db.transaction(async (tx) => {
			await tx.insert(games).values({
				id: gameId,
				orgId: org.id,
				hostUserId: session.user.id,
				timerSeconds,
				totalQuestions: picked.length,
				rounds,
				questionsPerRound,
				roundSettings,
				category: sharedCategory,
				difficulty: sharedDifficulty,
				partykitRoomId: gameId
			})

			await tx.insert(questionUsage).values(
				picked.map((question, index) => ({
					gameId,
					questionId: question.id,
					orgId: org.id,
					questionOrder: index
				}))
			)

			await tx
				.insert(gamePlayers)
				.values(invitedPlayerIds.map((userId) => ({ gameId, userId, connectionStatus: 'invited' })))
		})

		throw redirect(303, `/orgs/${params.orgSlug}/games/${gameId}`)
	}
}
