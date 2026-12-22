/**
 * Better Auth exposes its account and group endpoints to anyone signed in, not only through our
 * pages, so the site's own rules have to be enforced on those endpoints too.
 */
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '$lib/db'
import { account, invitation, member, organization, passkey, session, user } from '$lib/schema'
import { isOwnPicture, isValidSlug, joinSettingsProblem, nameProblem } from './auth-rules'

const refuse = (message: string): never => {
	throw new APIError('BAD_REQUEST', { message })
}

type Fields = Record<string, unknown>
const text = (value: unknown) => (typeof value === 'string' && value ? value : null)

/** Suspension is our own flag, which Better Auth knows nothing about. */
async function refuseSuspended(userId: string, input: Fields, activeOrgId: string | null) {
	const ids = [text(input.organizationId)]
	const slug = text(input.organizationSlug)
	if (slug) {
		const [row] = await db
			.select({ id: organization.id })
			.from(organization)
			.where(eq(organization.slug, slug))
		ids.push(row?.id ?? null)
	}
	const invitationId = text(input.invitationId)
	if (invitationId) {
		const [row] = await db
			.select({ id: invitation.organizationId })
			.from(invitation)
			.where(eq(invitation.id, invitationId))
		ids.push(row?.id ?? null)
	}
	let orgIds = ids.filter((id) => id !== null)
	if (orgIds.length === 0 && activeOrgId) orgIds = [activeOrgId]
	if (orgIds.length === 0) return

	const [suspended] = await db
		.select({ id: member.id })
		.from(member)
		.where(
			and(
				eq(member.userId, userId),
				inArray(member.organizationId, orgIds),
				eq(member.suspended, true)
			)
		)
		.limit(1)
	if (suspended) {
		throw new APIError('FORBIDDEN', { message: 'Your access to this group is suspended.' })
	}
}

export const guardRequests = createAuthMiddleware(async (ctx) => {
	const body = (ctx.body ?? {}) as Fields

	if (ctx.path === '/sign-up/email') {
		const problem = nameProblem(body.name)
		if (problem) refuse(problem)
		if (body.image) refuse('Add a picture from your profile after signing up.')
		return
	}

	if (ctx.path === '/update-user') {
		const current = await getSessionFromCtx(ctx)
		if (!current) return
		if (body.name !== undefined) {
			const problem = nameProblem(body.name)
			if (problem) refuse(problem)
		}
		if (!isOwnPicture(body.image, current.user.id)) refuse('Upload a picture from your profile.')
		return
	}

	if (ctx.path.startsWith('/organization/') && ctx.path !== '/organization/leave') {
		const current = await getSessionFromCtx(ctx)
		if (!current) return
		const input = { ...(ctx.query as Fields | undefined), ...body }
		const active = (current.session as { activeOrganizationId?: string | null })
			.activeOrganizationId
		await refuseSuspended(current.user.id, input, active ?? null)
	}
})

type GroupInput = { name?: string; slug?: string; logo?: string | null; metadata?: unknown }

function checkGroupFields(group: GroupInput) {
	if (group.name !== undefined) {
		const problem = nameProblem(group.name)
		if (problem) refuse(problem)
	}
	if (group.slug !== undefined && !isValidSlug(group.slug)) refuse('That address can’t be used.')
	if (group.logo) refuse('Group logos aren’t supported.')
}

export async function checkNewGroup({ organization }: { organization: GroupInput }) {
	checkGroupFields(organization)
	if (organization.metadata) refuse('Change group settings after creating the group.')
}

export async function checkGroupUpdate({
	organization,
	user: editor,
	member
}: {
	organization: GroupInput
	user: { email: string; emailVerified: boolean; role?: string | null }
	member: { role: string }
}) {
	checkGroupFields(organization)
	if (organization.metadata === undefined) return
	const problem = joinSettingsProblem(organization.metadata, {
		email: editor.email,
		emailVerified: editor.emailVerified,
		siteAdmin: editor.role === 'admin',
		role: member.role
	})
	if (problem) refuse(problem)
}

/**
 * Someone can sign up with an address that isn't theirs and wait for its owner to "Sign in with
 * Google", which joins the two. So before Google is added to an unconfirmed account, everything
 * that would let the first person back in is removed. Linking while signed in to it is left alone.
 */
export async function dropUnconfirmedAccess(userId: string, currentUserId: string | null) {
	if (currentUserId === userId) return
	const [owner] = await db
		.select({ verified: user.emailVerified })
		.from(user)
		.where(eq(user.id, userId))
	if (!owner || owner.verified) return
	await db
		.delete(account)
		.where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
	await db.delete(passkey).where(eq(passkey.userId, userId))
	await db.delete(session).where(eq(session.userId, userId))
}
