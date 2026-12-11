import { error, fail, redirect } from '@sveltejs/kit'
import { and, eq } from 'drizzle-orm'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { groupExclusion, invitation, organization } from '$lib/schema'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, request, url }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) throw redirect(302, `/login?next=${encodeURIComponent(url.pathname)}`)

	const [row] = await db
		.select({
			status: invitation.status,
			email: invitation.email,
			expiresAt: invitation.expiresAt,
			groupName: organization.name,
			groupSlug: organization.slug
		})
		.from(invitation)
		.innerJoin(organization, eq(organization.id, invitation.organizationId))
		.where(
			and(
				eq(invitation.id, params.invitationId),
				eq(invitation.email, session.user.email.toLowerCase())
			)
		)
		.limit(1)
	// Same answer whether the invitation is missing or meant for someone else.
	if (!row) throw error(404, 'This invitation was not found for your account.')

	return {
		groupName: row.groupName,
		groupSlug: row.groupSlug,
		status: row.expiresAt < new Date() && row.status === 'pending' ? 'expired' : row.status,
		signedInAs: session.user.email
	}
}

async function respond(event: Parameters<Actions[string]>[0], accept: boolean) {
	const headers = event.request.headers
	const invitationId = event.params.invitationId
	try {
		if (accept) await auth.api.acceptInvitation({ headers, body: { invitationId } })
		else await auth.api.rejectInvitation({ headers, body: { invitationId } })
	} catch (cause) {
		return fail(400, { message: cause instanceof Error ? cause.message : 'That did not work.' })
	}
	return null
}

export const actions: Actions = {
	accept: async (event) => {
		const failure = await respond(event, true)
		if (failure) return failure
		// Accepting an invitation is a deliberate return, so lift any earlier removal.
		const [accepted] = await db
			.select({ orgId: invitation.organizationId })
			.from(invitation)
			.where(eq(invitation.id, event.params.invitationId))
			.limit(1)
		const session = await auth.api.getSession({ headers: event.request.headers })
		if (accepted && session) {
			await db
				.delete(groupExclusion)
				.where(
					and(
						eq(groupExclusion.organizationId, accepted.orgId),
						eq(groupExclusion.userId, session.user.id)
					)
				)
		}
		const [row] = await db
			.select({ slug: organization.slug })
			.from(invitation)
			.innerJoin(organization, eq(organization.id, invitation.organizationId))
			.where(eq(invitation.id, event.params.invitationId))
			.limit(1)
		throw redirect(303, row ? `/orgs/${row.slug}` : '/dashboard')
	},
	decline: async (event) => {
		const failure = await respond(event, false)
		if (failure) return failure
		throw redirect(303, '/dashboard')
	}
}
