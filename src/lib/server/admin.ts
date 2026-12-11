import { eq } from 'drizzle-orm'
import { env } from '$env/dynamic/private'
import { db } from '$lib/db'
import { user as userTable } from '$lib/schema'

/** Addresses that become site admins once verified, from ADMIN_EMAILS (comma separated). */
export function adminEmails(): string[] {
	return (env.ADMIN_EMAILS ?? '')
		.split(',')
		.map((email) => email.trim().toLowerCase())
		.filter(Boolean)
}

type AdminCandidate = { id: string; email: string; emailVerified: boolean; role?: string | null }

/**
 * Gives the admin role to a listed address, but only after it is verified, so nobody can claim it
 * by signing up with someone else's email first.
 */
export async function promoteIfListedAdmin(user: AdminCandidate): Promise<void> {
	if (user.role === 'admin' || !user.emailVerified) return
	if (!adminEmails().includes(user.email.toLowerCase())) return
	await db.update(userTable).set({ role: 'admin' }).where(eq(userTable.id, user.id))
}

export function isAdmin(user: { role?: string | null } | null | undefined): boolean {
	return user?.role === 'admin'
}
