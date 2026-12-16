import { APIError } from 'better-auth/api'
import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { limitsFor, type GroupLimits } from '$lib/game-setup'
import { games, member, organization } from '$lib/schema'
import { OPEN_GAME_HOURS } from './game-lobby'

export async function limitsForOrgId(orgId: string): Promise<GroupLimits> {
	const [org] = await db
		.select({ plan: organization.plan })
		.from(organization)
		.where(eq(organization.id, orgId))
		.limit(1)
	if (!org) return limitsFor({})
	return limitsFor(org)
}

export async function memberCount(orgId: string): Promise<number> {
	const [row] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(member)
		.where(eq(member.organizationId, orgId))
	return row?.total ?? 0
}

/** Throws when this group already has as many people as its limit allows. */
export async function assertGroupHasRoom(orgId: string): Promise<void> {
	const limits = await limitsForOrgId(orgId)
	if ((await memberCount(orgId)) >= limits.maxMembers) {
		throw new APIError('FORBIDDEN', {
			message: `This group is full. It can have ${limits.maxMembers} people.`
		})
	}
}

export async function groupHasRoom(orgId: string): Promise<boolean> {
	const limits = await limitsForOrgId(orgId)
	return (await memberCount(orgId)) < limits.maxMembers
}

/** Games that are waiting for players or under way, ignoring ones left over from long ago. */
export async function openGameCount(orgId: string): Promise<number> {
	const [row] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(games)
		.where(
			and(
				eq(games.orgId, orgId),
				inArray(games.status, ['lobby', 'active']),
				gt(games.createdAt, sql`now() - make_interval(hours => ${OPEN_GAME_HOURS})`)
			)
		)
	return row?.total ?? 0
}

export async function adminCount(orgId: string): Promise<number> {
	const [row] = await db
		.select({ total: sql<number>`count(*)::int` })
		.from(member)
		.where(and(eq(member.organizationId, orgId), inArray(member.role, ['owner', 'admin'])))
	return row?.total ?? 0
}

export async function groupHasAdminRoom(orgId: string): Promise<boolean> {
	const limits = await limitsForOrgId(orgId)
	return (await adminCount(orgId)) < limits.maxAdmins
}

/** Throws when making one more admin would pass this group's limit. */
export async function assertGroupHasAdminRoom(orgId: string): Promise<void> {
	const limits = await limitsForOrgId(orgId)
	if ((await adminCount(orgId)) >= limits.maxAdmins) {
		throw new APIError('FORBIDDEN', {
			message: `This group can have ${limits.maxAdmins} admins, including the owner.`
		})
	}
}
