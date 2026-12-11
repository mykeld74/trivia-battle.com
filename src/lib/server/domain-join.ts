import { and, eq } from 'drizzle-orm'
import { db } from '$lib/db'
import { emailDomain, isPublicMailDomain } from '$lib/email-domains'
import { member, organization } from '$lib/schema'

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
		await db.insert(member).values({
			id: crypto.randomUUID(),
			organizationId: group.id,
			userId: user.id,
			role: 'member',
			createdAt: new Date()
		})
	}
}
