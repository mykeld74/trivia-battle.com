import { and, eq, gt } from 'drizzle-orm'
import { db } from '$lib/db'
import { session as sessionTable, user as userTable } from '$lib/schema'

export type SessionUser = {
	userId: string
	email: string
	displayName: string
}

export async function getSessionUserByToken(token: string): Promise<SessionUser | null> {
	if (!token) return null

	const rows = await db
		.select({
			userId: userTable.id,
			email: userTable.email,
			name: userTable.name
		})
		.from(sessionTable)
		.innerJoin(userTable, eq(sessionTable.userId, userTable.id))
		.where(and(eq(sessionTable.token, token), gt(sessionTable.expiresAt, new Date())))
		.limit(1)

	const row = rows[0]
	if (!row) return null

	return {
		userId: row.userId,
		email: row.email,
		displayName: row.name?.trim() || row.email
	}
}
