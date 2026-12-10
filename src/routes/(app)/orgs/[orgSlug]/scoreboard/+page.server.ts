import { db } from '$lib/db'
import { seasons } from '$lib/schema'
import { and, eq, gt, isNull, lte, or } from 'drizzle-orm'
import { fail } from '@sveltejs/kit'
import { z } from 'zod'
import { requireScoreManager } from '$lib/server/org-access'
import {
	countGames,
	customPeriod,
	getLeaderboard,
	listSeasons,
	parseDay,
	presetPeriods,
	resolvePeriod,
	seasonPeriod,
	type Period
} from '$lib/server/leaderboard'
import type { PeriodSummary } from '$lib/leaderboard'
import type { Actions, PageServerLoad } from './$types'

const DAY_MS = 86_400_000

function summary({ key, label, kind, rangeLabel, isHidden, isCurrent }: Period): PeriodSummary {
	return { key, label, kind, rangeLabel, isHidden, isCurrent }
}

export const load: PageServerLoad = async ({ params, request, url }) => {
	const { session, org } = await requireScoreManager(request, params.orgSlug)

	const now = new Date()
	const seasonList = await listSeasons(org.id, true)
	const seasonPeriods = seasonList.map((season) => seasonPeriod(season, now))
	const presets = presetPeriods(now)

	const from = url.searchParams.get('from')
	const to = url.searchParams.get('to')
	const period =
		customPeriod(from, to) ??
		resolvePeriod(url.searchParams.get('period'), [...seasonPeriods, ...presets])

	const [leaderboard, gameCount] = await Promise.all([
		getLeaderboard(org.id, period),
		countGames(org.id, period)
	])

	return {
		org: { id: org.id, name: org.name, slug: org.slug },
		seasons: seasonList,
		currentSeason: seasonList.find((season) => seasonPeriod(season, now).isCurrent) ?? null,
		period: summary(period),
		customRange: { from: from ?? '', to: to ?? '' },
		seasonPeriods: seasonPeriods.map(summary),
		presetPeriods: presets.map(summary),
		leaderboard,
		gameCount,
		currentUserId: session.user.id
	}
}

const checkbox = z.union([z.literal('on'), z.null()]).transform((value) => value === 'on')

const dayField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')

const seasonSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, 'Give the season a name')
		.max(60, 'Keep the name under 60 characters'),
	startsOn: dayField,
	endsOn: z.union([dayField, z.literal('')]),
	isPublic: checkbox
})

function readSeasonForm(form: FormData) {
	const parsed = seasonSchema.safeParse({
		name: form.get('name') ?? '',
		startsOn: form.get('startsOn') ?? '',
		endsOn: form.get('endsOn') ?? '',
		isPublic: form.get('isPublic')
	})
	if (!parsed.success) {
		return { error: parsed.error.issues[0]?.message ?? 'Check the season details' } as const
	}
	const startsAt = parseDay(parsed.data.startsOn)!
	const endDay = parseDay(parsed.data.endsOn)
	// The end date is inclusive: the season runs until midnight after it.
	const endsAt = endDay ? new Date(endDay.getTime() + DAY_MS) : null
	if (endsAt && endsAt <= startsAt) {
		return { error: 'The end date must be on or after the start date' } as const
	}
	return { values: { name: parsed.data.name, startsAt, endsAt, isPublic: parsed.data.isPublic } }
}

export const actions: Actions = {
	startSeason: async ({ params, request }) => {
		const form = await request.formData()
		const { session, org } = await requireScoreManager(request, params.orgSlug)

		const parsed = z
			.object({
				name: seasonSchema.shape.name,
				isPublic: checkbox
			})
			.safeParse({
				name: form.get('name') ?? '',
				isPublic: form.get('isPublic')
			})
		if (!parsed.success) {
			return fail(400, { action: 'startSeason', error: parsed.error.issues[0]?.message })
		}

		const now = new Date()
		await db.transaction(async (tx) => {
			// Close every season still open, then begin the new one at the same instant.
			await tx
				.update(seasons)
				.set({ endsAt: now })
				.where(
					and(
						eq(seasons.orgId, org.id),
						// a season scheduled to start later is left alone
						lte(seasons.startsAt, now),
						or(isNull(seasons.endsAt), gt(seasons.endsAt, now))
					)
				)
			await tx.insert(seasons).values({
				orgId: org.id,
				name: parsed.data.name,
				startsAt: now,
				isPublic: parsed.data.isPublic,
				createdBy: session.user.id
			})
		})

		return {
			action: 'startSeason',
			success: `${parsed.data.name} has started. Scores are back to zero.`
		}
	},

	createSeason: async ({ params, request }) => {
		const form = await request.formData()
		const { session, org } = await requireScoreManager(request, params.orgSlug)
		const result = readSeasonForm(form)
		if ('error' in result) return fail(400, { action: 'createSeason', error: result.error })

		await db.insert(seasons).values({ ...result.values, orgId: org.id, createdBy: session.user.id })
		return { action: 'createSeason', success: `Added ${result.values.name}.` }
	},

	updateSeason: async ({ params, request }) => {
		const form = await request.formData()
		const { org } = await requireScoreManager(request, params.orgSlug)
		const id = String(form.get('id') ?? '')
		const result = readSeasonForm(form)
		if ('error' in result) return fail(400, { action: 'updateSeason', id, error: result.error })

		const updated = await db
			.update(seasons)
			.set(result.values)
			.where(and(eq(seasons.id, id), eq(seasons.orgId, org.id)))
			.returning({ id: seasons.id })
		if (updated.length === 0)
			return fail(404, { action: 'updateSeason', id, error: 'Season not found' })
		return { action: 'updateSeason', id, success: 'Season saved.' }
	},

	deleteSeason: async ({ params, request }) => {
		const form = await request.formData()
		const { org } = await requireScoreManager(request, params.orgSlug)
		const id = String(form.get('id') ?? '')

		// Only the season's definition goes; games and scores are untouched.
		const removed = await db
			.delete(seasons)
			.where(and(eq(seasons.id, id), eq(seasons.orgId, org.id)))
			.returning({ name: seasons.name })
		if (removed.length === 0)
			return fail(404, { action: 'deleteSeason', id, error: 'Season not found' })
		return {
			action: 'deleteSeason',
			success: `Removed ${removed[0].name}. No games were deleted.`
		}
	}
}
