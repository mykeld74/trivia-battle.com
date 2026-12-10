import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) {
		throw error(401, 'Unauthorized')
	}

	const orgResult = await db.execute(sql`
		SELECT o.id, o.name, o.slug, o.metadata, m.role
		FROM organization o
		INNER JOIN member m ON m.organization_id = o.id
		WHERE o.slug = ${params.orgSlug} AND m.user_id = ${session.user.id}
		LIMIT 1
	`)
	const org = orgResult.rows[0] as
		| { id: string; name: string; slug: string; metadata: string | null; role: string }
		| undefined
	if (!org) {
		throw error(404, 'Organization not found')
	}

	return {
		org,
		currentUserRole: org.role
	}
}
