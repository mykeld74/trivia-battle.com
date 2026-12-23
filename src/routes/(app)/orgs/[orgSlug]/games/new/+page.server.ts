import { getQuestionAvailability, getQuestionCategories } from '$lib/trivia'
import { pickRounds } from '$lib/server/pick-rounds'
import { db } from '$lib/db'
import { gamePlayers, games, questionUsage } from '$lib/schema'
import { sql } from 'drizzle-orm'
import { fail, redirect } from '@sveltejs/kit'
import { z } from 'zod'
import { requireScoreManager } from '$lib/server/org-access'
import { openGameCount } from '$lib/server/group-limits'
import { gameAllowance } from '$lib/server/user-limits'
import { lastSetupFor } from '$lib/server/game-setup'
import {
	ALL_DIFFICULTIES,
	limitsFor,
	planLabel,
	roundSettingLabel,
	type GroupLimits
} from '$lib/game-setup'
import { mixTotal } from '$lib/question-mix'
import type { RoundSetting } from '$lib/partykit-events'
import type { Actions, PageServerLoad } from './$types'

const NOT_ALLOWED = 'Only group owners and admins can set up games'

const dailyLimitMessage = (allowance: { max: number; plan: string }) =>
	`You've set up ${allowance.max} games in the last 24 hours, the most the ${allowance.plan} plan allows.`

// "easy,medium,hard" counts per round, e.g. "3,10,2"; empty means the standard mix.
const mixField = z
	.string()
	.regex(/^(\d{1,2},\d{1,2},\d{1,2})?$/, 'Check the difficulty counts')
	.transform((value) => {
		if (!value) return null
		const [easy, medium, hard] = value.split(',').map(Number)
		return { easy, medium, hard }
	})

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
			roundMixes: z.array(mixField)
		})
		.refine((game) => game.rounds * game.questionsPerRound <= limits.maxTotalQuestions, {
			message: `Keep the game to ${limits.maxTotalQuestions} questions or fewer`
		})
		.refine(
			(game) => game.roundMixes.every((mix) => !mix || mixTotal(mix) === game.questionsPerRound),
			{ message: "Each round's difficulty counts must add up to its number of questions" }
		)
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
		// A category renamed or removed since the last game falls back to "any".
		defaults: {
			...defaults,
			roundDrafts: defaults.roundDrafts.map((draft) =>
				categories.includes(draft.category) ? draft : { ...draft, category: '' }
			)
		},
		limits,
		groupPlan: planLabel(org.plan),
		daily: await gameAllowance(session.user.id),
		isOwner: org.role === 'owner',
		openGames: await openGameCount(org.id)
	}
}

export const actions: Actions = {
	default: async ({ request, params }) => {
		const formData = await request.formData()
		const { session, org } = await requireScoreManager(request, params.orgSlug, NOT_ALLOWED)

		// Off unless the owner turns it on for this game; admins can't.
		const speedScoring = formData.get('speedScoring') === 'on'
		if (speedScoring && org.role !== 'owner') {
			return fail(403, { message: 'Only the group owner can turn on speed scoring' })
		}

		const limits = limitsFor(org)
		if ((await openGameCount(org.id)) >= limits.maxActiveGames) {
			return fail(403, {
				message: `This group already has ${limits.maxActiveGames} games open, the most its plan allows. Finish or cancel one before starting another.`
			})
		}

		const daily = await gameAllowance(session.user.id)
		if (daily.full) return fail(403, { message: dailyLimitMessage(daily) })

		const parsed = gameSchemaFor(limits).safeParse({
			rounds: formData.get('rounds'),
			questionsPerRound: formData.get('questionsPerRound'),
			timerSeconds: formData.get('timerSeconds'),
			roundCategories: formData.getAll('roundCategory').map(String),
			roundMixes: formData.getAll('roundMix').map(String)
		})
		if (!parsed.success) {
			return fail(400, { message: parsed.error.issues[0]?.message ?? 'Check the game settings' })
		}

		const { rounds, questionsPerRound, timerSeconds } = parsed.data

		const validCategories = new Set(await getQuestionCategories())
		const roundSettings: RoundSetting[] = Array.from({ length: rounds }, (_, index) => {
			// null is a real choice ("any"), so only a missing entry falls back.
			const category =
				parsed.data.roundCategories[index] !== undefined
					? parsed.data.roundCategories[index]
					: (parsed.data.roundCategories[0] ?? null)
			const mix = parsed.data.roundMixes[index]
			if (!mix) return { category, difficulties: [] }
			const on = ALL_DIFFICULTIES.filter((name) => mix[name as keyof typeof mix] > 0)
			// all three is the same as any
			return { category, mix, difficulties: on.length === ALL_DIFFICULTIES.length ? [] : on }
		})
		const badRound = roundSettings.findIndex(
			(setting) => setting.category && !validCategories.has(setting.category)
		)
		if (badRound !== -1) {
			return fail(400, { message: `Round ${badRound + 1} has a category that doesn't exist` })
		}

		const { picked, shortRound } = await pickRounds(org.id, roundSettings, questionsPerRound)
		if (shortRound) {
			const { index, found } = shortRound
			return fail(400, {
				message: `Round ${index + 1} needs ${questionsPerRound} questions but only ${found} unused ones match ${roundLabel(roundSettings[index])}. Lower a count, shorten the rounds or pick another category.`
			})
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
		const created = await db.transaction(async (tx) => {
			// One at a time per person, so two quick submits can't both take the last game of the day.
			await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${session.user.id}))`)
			if ((await gameAllowance(session.user.id, tx)).full) return false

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
				speedScoring,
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
				.values({ gameId, userId: session.user.id, connectionStatus: 'invited' })
			return true
		})
		if (!created) return fail(403, { message: dailyLimitMessage(daily) })

		throw redirect(303, `/orgs/${params.orgSlug}/games/${gameId}`)
	}
}
