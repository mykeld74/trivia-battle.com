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
import { openGameCount } from '$lib/server/group-limits'
import { lastSetupFor } from '$lib/server/game-setup'
import { listPrebuiltRounds, pickPrebuiltQuestions } from '$lib/server/prebuilt-rounds'
import { PREBUILT_SIZE } from '$lib/prebuilt'
import { limitsFor, roundSettingLabel, type GroupLimits } from '$lib/game-setup'
import type { RoundSetting } from '$lib/partykit-events'
import type { Actions, PageServerLoad } from './$types'

const NOT_ALLOWED = 'Only group owners and admins can set up games'

// One comma-separated list per round, e.g. "easy,hard"; empty means any.
const difficultiesField = z
	.string()
	.transform((value) => [...new Set(value.split(',').filter(Boolean))])
	.pipe(z.array(z.enum(['easy', 'medium', 'hard'])))
	// all three is the same as any
	.transform((list) => (list.length === 3 ? [] : list))

function gameSchemaFor(limits: GroupLimits) {
	return z
		.object({
			rounds: z.coerce.number().int().min(1).max(limits.maxRounds),
			questionsPerRound: z.coerce
				.number()
				.int()
				.min(limits.minQuestionsPerRound)
				.max(limits.maxQuestionsPerRound),
			timerSeconds: z.coerce.number().int().min(limits.minTimerSeconds).max(limits.maxTimerSeconds),
			roundCategories: z.array(z.string().transform((value) => value || null)),
			roundDifficulties: z.array(difficultiesField),
			roundPresets: z.array(z.string())
		})
		.refine((game) => game.rounds * game.questionsPerRound <= limits.maxTotalQuestions, {
			message: `Keep the game to ${limits.maxTotalQuestions} questions or fewer`
		})
}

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

	const [membersResult, categories, availability, prebuilt] = await Promise.all([
		db.execute(sql`
			SELECT u.id, u.name, u.email, m.role
			FROM member m
			INNER JOIN "user" u ON u.id = m.user_id
			WHERE m.organization_id = ${org.id} AND m.suspended = false
			ORDER BY u.name ASC
		`),
		getQuestionCategories(),
		getQuestionAvailability(org.id),
		listPrebuiltRounds(org.id)
	])

	const members = membersResult.rows as unknown as MemberRow[]
	const limits = limitsFor(org)
	const defaults = await lastSetupFor(
		org.id,
		session.user.id,
		members.map((member) => member.id),
		limits
	)

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		members,
		currentUserId: session.user.id,
		categories,
		availability,
		prebuilt,
		defaults,
		limits,
		openGames: await openGameCount(org.id)
	}
}

export const actions: Actions = {
	default: async ({ request, params }) => {
		const formData = await request.formData()
		const { session, org } = await requireScoreManager(request, params.orgSlug, NOT_ALLOWED)

		const limits = limitsFor(org)
		if ((await openGameCount(org.id)) >= limits.maxActiveGames) {
			return fail(403, {
				message: `This group already has ${limits.maxActiveGames} games open. Finish one before starting another.`
			})
		}

		const parsed = gameSchemaFor(limits).safeParse({
			rounds: formData.get('rounds'),
			questionsPerRound: formData.get('questionsPerRound'),
			timerSeconds: formData.get('timerSeconds'),
			roundCategories: formData.getAll('roundCategory').map(String),
			roundDifficulties: formData.getAll('roundDifficulty').map(String),
			roundPresets: formData.getAll('roundPreset').map(String)
		})
		if (!parsed.success) {
			return fail(400, { message: parsed.error.issues[0]?.message ?? 'Check the game settings' })
		}

		const { rounds, questionsPerRound, timerSeconds } = parsed.data

		const validCategories = new Set(await getQuestionCategories())
		const presetIds = parsed.data.roundPresets.slice(0, rounds)
		const chosen = presetIds.filter(Boolean)
		if (chosen.length > 0 && questionsPerRound !== PREBUILT_SIZE) {
			return fail(400, {
				message: `Pre-built rounds need ${PREBUILT_SIZE} questions per round`
			})
		}
		if (new Set(chosen).size !== chosen.length) {
			return fail(400, { message: 'Each pre-built round can only be used once in a game' })
		}
		const prebuilt = chosen.length > 0 ? await listPrebuiltRounds(org.id) : []

		const roundSettings: RoundSetting[] = []
		for (let index = 0; index < rounds; index++) {
			const presetId = presetIds[index]
			if (!presetId) {
				roundSettings.push({
					// null is a real choice ("any"), so only a missing entry falls back.
					category:
						parsed.data.roundCategories[index] !== undefined
							? parsed.data.roundCategories[index]
							: (parsed.data.roundCategories[0] ?? null),
					difficulties:
						parsed.data.roundDifficulties[index] ?? parsed.data.roundDifficulties[0] ?? []
				})
				continue
			}
			const preset = prebuilt.find((option) => option.id === presetId)
			if (!preset || preset.played) {
				return fail(400, {
					message: `Round ${index + 1}'s pre-built round isn't available. Pick another.`
				})
			}
			roundSettings.push({
				category: preset.category,
				difficulties: [],
				presetId,
				prebuilt: preset.number
			})
		}
		const badRound = roundSettings.findIndex(
			(setting) => setting.category && !validCategories.has(setting.category)
		)
		if (badRound !== -1) {
			return fail(400, { message: `Round ${badRound + 1} has a category that doesn't exist` })
		}

		// Pre-built rounds claim their questions first, so random rounds can't take them.
		const picked: CachedQuestion[][] = []
		const order = [...roundSettings.keys()].sort(
			(a, b) => Number(!roundSettings[a].presetId) - Number(!roundSettings[b].presetId)
		)
		for (const index of order) {
			const setting = roundSettings[index]
			const excludeIds = picked.flat().map((question) => question.id)
			const roundQuestions = setting.presetId
				? await pickPrebuiltQuestions(org.id, setting.presetId, excludeIds)
				: await selectQuestionsForGame({
						orgId: org.id,
						count: questionsPerRound,
						category: setting.category ?? undefined,
						difficulties: setting.difficulties,
						excludeIds
					})
			if (roundQuestions.length < questionsPerRound) {
				return fail(400, {
					message: `Round ${index + 1} needs ${questionsPerRound} questions but only ${roundQuestions.length} unused ones match ${roundLabel(setting)}. Pick fewer questions per round or loosen the filters.`
				})
			}
			picked[index] = roundQuestions
		}
		const questions = picked.flat()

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
				totalQuestions: questions.length,
				rounds,
				questionsPerRound,
				roundSettings,
				category: sharedCategory,
				difficulty: sharedDifficulty,
				partykitRoomId: gameId
			})

			await tx.insert(questionUsage).values(
				questions.map((question, index) => ({
					gameId,
					questionId: question.id,
					orgId: org.id,
					questionOrder: index
				}))
			)

			await tx
				.insert(gamePlayers)
				.values({ gameId, userId: session.user.id, connectionStatus: 'invited' })
		})

		throw redirect(303, `/orgs/${params.orgSlug}/games/${gameId}`)
	}
}
