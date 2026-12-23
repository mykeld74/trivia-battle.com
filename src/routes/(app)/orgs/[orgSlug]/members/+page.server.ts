import { error, fail, redirect } from '@sveltejs/kit'
import { APIError } from 'better-auth/api'
import { and, eq, sql } from 'drizzle-orm'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { groupExclusion, member } from '$lib/schema'
import { limitsFor, planLabel } from '$lib/game-setup'
import { deleteGroupSnapshots } from '$lib/server/score-snapshots'
import { requireOrgMember } from '$lib/server/org-access'
import type { Actions, PageServerLoad } from './$types'

export type MemberRow = {
	id: string
	userId: string
	name: string | null
	email: string
	role: string
	suspended: boolean
}

export const load: PageServerLoad = async ({ params, request }) => {
	const { session, org } = await requireOrgMember(request, params.orgSlug)
	const [details] = (
		await db.execute(sql`SELECT metadata FROM organization WHERE id = ${org.id} LIMIT 1`)
	).rows as { metadata: string | null }[]

	const rows = await db.execute(sql`
		SELECT m.id, m.user_id AS "userId", u.name, u.email, m.role, m.suspended
		FROM member m
		INNER JOIN "user" u ON u.id = m.user_id
		WHERE m.organization_id = ${org.id}
		ORDER BY m.created_at ASC
	`)

	return {
		org: {
			id: org.id,
			name: org.name,
			slug: org.slug,
			metadata: org.role === 'owner' || org.role === 'admin' ? (details?.metadata ?? null) : null
		},
		currentUserRole: org.role,
		currentUserId: session.user.id,
		members: rows.rows as unknown as MemberRow[],
		memberLimit: limitsFor(org).maxMembers,
		adminLimit: limitsFor(org).maxAdmins,
		plan: planLabel(org.plan)
	}
}

/**
 * Owners and admins manage players; only owners manage admins, and nobody manages an owner or
 * themselves. Form actions skip layout loads, so every action checks again.
 */
async function requireManageable(request: Request, params: { orgSlug: string }, memberId: string) {
	const { session, org } = await requireOrgMember(request, params.orgSlug)
	if (org.role !== 'owner' && org.role !== 'admin')
		throw error(403, 'Only owners and admins can do that')
	const [target] = await db
		.select({ id: member.id, userId: member.userId, role: member.role })
		.from(member)
		.where(and(eq(member.id, memberId), eq(member.organizationId, org.id)))
		.limit(1)
	if (!target) throw error(404, 'Member not found')
	if (target.userId === session.user.id) throw error(400, "You can't do that to yourself")
	if (target.role === 'owner') throw error(403, "Owners can't be suspended or removed")
	if (target.role === 'admin' && org.role !== 'owner') {
		throw error(403, 'Only the owner can manage admins')
	}
	return { org, target }
}

const memberIdOf = async (request: Request) =>
	String((await request.clone().formData()).get('memberId') ?? '')

export const actions: Actions = {
	deleteGroup: async ({ request, params, platform }) => {
		const typed = String((await request.clone().formData()).get('confirmName') ?? '')
		const { org } = await requireOrgMember(request, params.orgSlug)
		if (org.role !== 'owner') throw error(403, 'Only the owner can delete a group')
		if (typed.trim() !== org.name.trim()) {
			return fail(400, { deleteMessage: 'Type the group name exactly to delete it.' })
		}
		try {
			await auth.api.deleteOrganization({
				body: { organizationId: org.id },
				headers: request.headers
			})
		} catch (cause) {
			return fail(400, {
				deleteMessage: cause instanceof APIError ? cause.message : 'Could not delete the group.'
			})
		}
		if (platform?.env.AVATARS) await deleteGroupSnapshots(platform.env.AVATARS, org.id)
		throw redirect(303, '/orgs')
	},
	suspend: async ({ request, params }) => {
		const { target } = await requireManageable(request, params, await memberIdOf(request))
		await db.update(member).set({ suspended: true }).where(eq(member.id, target.id))
		return { done: 'suspended' }
	},
	unsuspend: async ({ request, params }) => {
		const { target } = await requireManageable(request, params, await memberIdOf(request))
		await db.update(member).set({ suspended: false }).where(eq(member.id, target.id))
		return { done: 'unsuspended' }
	},
	remove: async ({ request, params }) => {
		const { org, target } = await requireManageable(request, params, await memberIdOf(request))
		try {
			await auth.api.removeMember({
				body: { memberIdOrEmail: target.id, organizationId: org.id },
				headers: request.headers
			})
		} catch {
			return fail(400, { message: 'Could not remove that member.' })
		}
		// Keeps domain auto-join from adding them straight back.
		await db
			.insert(groupExclusion)
			.values({ organizationId: org.id, userId: target.userId })
			.onConflictDoNothing()
		return { done: 'removed' }
	}
}
