import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { sql } from 'drizzle-orm'
import { error, redirect } from '@sveltejs/kit'
import { canManageScores } from '$lib/server/org-access'
import { snapshotKey } from '$lib/server/score-snapshots'
import type { Actions, PageServerLoad } from './$types'

/** The snapshot, and whether this visitor may take it down: its publisher, an owner or an admin. */
async function findSnapshot(
	platform: App.Platform | undefined,
	request: Request,
	orgId: string,
	id: string
) {
	const bucket = platform?.env.AVATARS
	const key = snapshotKey(orgId, id)
	const object = bucket && key ? await bucket.head(key) : null
	if (!bucket || !key || !object) throw error(404, 'This scoreboard link has been removed')

	const session = await auth.api.getSession({ headers: request.headers })
	let canRemove = !!session && session.user.id === object.customMetadata?.userId
	if (session && !canRemove) {
		const result = await db.execute(sql`
			SELECT role FROM member
			WHERE organization_id = ${orgId} AND user_id = ${session.user.id} AND suspended = false
			LIMIT 1
		`)
		canRemove = canManageScores(String(result.rows[0]?.role ?? ''))
	}
	return { bucket, key, title: object.customMetadata?.title ?? 'Trivia scores', canRemove }
}

/** Public on purpose: this is what a shared link opens, signed in or not. */
export const load: PageServerLoad = async ({ params, platform, request, url }) => {
	const { title, canRemove } = await findSnapshot(platform, request, params.orgId, params.id)
	return { title, canRemove, imageUrl: `${url.origin}${url.pathname}/image.png` }
}

export const actions: Actions = {
	remove: async ({ params, platform, request }) => {
		const found = await findSnapshot(platform, request, params.orgId, params.id)
		if (!found.canRemove) throw error(403, 'You can’t remove this link')
		await found.bucket.delete(found.key)
		throw redirect(303, '/')
	}
}
