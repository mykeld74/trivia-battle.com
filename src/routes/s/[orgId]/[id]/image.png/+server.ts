import { error } from '@sveltejs/kit'
import { snapshotKey } from '$lib/server/score-snapshots'
import type { RequestHandler } from './$types'

/** The picture behind a shared link. Cached only briefly, so removing a link takes effect. */
export const GET: RequestHandler = async ({ params, platform }) => {
	const key = snapshotKey(params.orgId, params.id)
	const object = key ? await platform?.env.AVATARS.get(key) : null
	if (!object) throw error(404, 'Not found')
	return new Response(object.body, {
		headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=300' }
	})
}
