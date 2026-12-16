import { and, eq, sql } from 'drizzle-orm'
import { db } from '$lib/db'
import { emailDomain, isPublicMailDomain } from '$lib/email-domains'
import { groupExclusion, invitation, member, organization } from '$lib/schema'
import { groupHasRoom } from './group-limits'

type JoinCandidate = { id: string; email: string; emailVerified: boolean }
type DomainSettings = { autoApproveEnabled?: boolean; autoApproveDomains?: string[] }

function readSettings(metadata: string | null): DomainSettings {
	try {
		return metadata ? (JSON.parse(metadata) as DomainSettings) : {}
	} catch {
		return {}
	}
}

/**
 * Adds a person as a player to every group that auto-joins their email domain. Only runs for a
 * verified address, so nobody can join a company's group by typing its domain at sign-up.
 */
export async function joinGroupsForDomain(user: JoinCandidate): Promise<void> {
	if (!user.emailVerified) return
	const domain = emailDomain(user.email)
	if (!domain || isPublicMailDomain(domain)) return

	const groups = await db
		.select({ id: organization.id, metadata: organization.metadata })
		.from(organization)
	for (const group of groups) {
		const settings = readSettings(group.metadata)
		if (!settings.autoApproveEnabled || !settings.autoApproveDomains?.includes(domain)) continue
		const [existing] = await db
			.select({ id: member.id })
			.from(member)
			.where(and(eq(member.organizationId, group.id), eq(member.userId, user.id)))
			.limit(1)
		if (existing) continue
		const [excluded] = await db
			.select({ userId: groupExclusion.userId })
			.from(groupExclusion)
			.where(and(eq(groupExclusion.organizationId, group.id), eq(groupExclusion.userId, user.id)))
			.limit(1)
		if (excluded) continue
		if (!(await groupHasRoom(group.id))) continue
		await db.insert(member).values({
			id: crypto.randomUUID(),
			organizationId: group.id,
			userId: user.id,
			role: 'member',
			createdAt: new Date()
		})
		// Their earlier request or invitation to this group is settled now.
		await db
			.update(invitation)
			.set({ status: 'accepted' })
			.where(
				and(
					eq(invitation.organizationId, group.id),
					eq(invitation.status, 'pending'),
					sql`lower(${invitation.email}) = ${user.email.toLowerCase()}`
				)
			)
	}
}
