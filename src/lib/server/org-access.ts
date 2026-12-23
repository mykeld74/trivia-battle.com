import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { error, redirect } from '@sveltejs/kit'
import { ownerPlan } from './owner-plan'

export type OrgMembership = {
	id: string
	name: string
	slug: string
	role: string
	plan: string
}

/** Roles that may manage seasons, resets and the points explorer. */
const SCORE_MANAGER_ROLES = new Set(['owner', 'admin'])

export function canManageScores(role: string): boolean {
	return SCORE_MANAGER_ROLES.has(role)
}

/** Resolves the signed-in user and their membership in the org, or throws. */
export async function requireOrgMember(request: Request, orgSlug: string) {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw redirect(302, '/login')
	}

	const result = await db.execute(sql`
		SELECT o.id, o.name, o.slug, ${ownerPlan} AS plan, m.role, m.suspended
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${orgSlug} AND m.user_id = ${session.user.id}
		LIMIT 1
	`)

	const org = result.rows[0] as (OrgMembership & { suspended: boolean }) | undefined
	if (!org) {
		throw error(404, 'Group not found')
	}
	if (org.suspended) {
		throw error(403, 'Your access to this group is suspended. Ask a group owner.')
	}

	return { session, org }
}

/** Same as requireOrgMember, but only for owners and admins. */
export async function requireScoreManager(
	request: Request,
	orgSlug: string,
	message = 'Only group owners and admins can manage scores'
) {
	const membership = await requireOrgMember(request, orgSlug)
	if (!canManageScores(membership.org.role)) {
		throw error(403, message)
	}
	return membership
}
