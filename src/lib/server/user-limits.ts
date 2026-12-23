import { APIError } from 'better-auth/api'
import { and, eq, gt, ne, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { planLabel, userLimitsFor } from '$lib/game-setup'
import { games, member, organization, user } from '$lib/schema'

async function planOf(userId: string): Promise<string | undefined> {
	const [row] = await db.select({ plan: user.plan }).from(user).where(eq(user.id, userId)).limit(1)
	return row?.plan
}

/** The groups this person owns, against how many their plan allows. */
export async function groupAllowance(userId: string) {
	const [plan, owned] = await Promise.all([
		planOf(userId),
		db
			.select({ name: organization.name, slug: organization.slug })
			.from(member)
			.innerJoin(organization, eq(organization.id, member.organizationId))
			.where(and(eq(member.userId, userId), eq(member.role, 'owner')))
			.orderBy(organization.name)
	])
	const max = userLimitsFor(plan).maxGroups
	return { owned, max, full: owned.length >= max, plan: planLabel(plan) }
}

/** Throws when this person can't own one more group. `isSelf` picks who the message speaks to. */
export async function assertCanOwnAnotherGroup(userId: string, isSelf = true): Promise<void> {
	const { max, full, plan } = await groupAllowance(userId)
	if (!full) return
	throw new APIError('FORBIDDEN', {
		message: isSelf
			? `The ${plan} plan lets you own ${max} groups at a time. Delete one of yours to make room for a new one.`
			: `They already own ${max} groups, the most their ${plan} plan allows.`
	})
}

type Reader = Pick<typeof db, 'select'>

/**
 * Games this person has set up in the last 24 hours, against how many their plan allows.
 * Cancelled games don't count. `nextAt` is when the oldest one stops counting.
 */
export async function gameAllowance(userId: string, reader: Reader = db) {
	const plan = await planOf(userId)
	const [row] = await reader
		.select({
			used: sql<number>`count(*)::int`,
			nextAt: sql<
				string | null
			>`to_char(min(${games.createdAt}) + interval '24 hours', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`
		})
		.from(games)
		.where(
			and(
				eq(games.hostUserId, userId),
				ne(games.status, 'cancelled'),
				gt(games.createdAt, sql`now() - interval '24 hours'`)
			)
		)
	const max = userLimitsFor(plan).maxGamesPerDay
	const used = row?.used ?? 0
	return { used, max, full: used >= max, nextAt: row?.nextAt ?? null, plan: planLabel(plan) }
}
