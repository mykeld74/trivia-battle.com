import { error } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** Serves profile pictures from R2. Keys are random per upload, so they can be cached forever. */
export const GET: RequestHandler = async ({ params, platform }) => {
	const bucket = platform?.env.AVATARS
	if (!bucket || !/^[\w-]+\/[\w-]+\.(webp|jpg|png)$/.test(params.key)) throw error(404, 'Not found')
	const object = await bucket.get(params.key)
	if (!object) throw error(404, 'Not found')
	return new Response(object.body, {
		headers: {
			'content-type': object.httpMetadata?.contentType ?? 'image/webp',
			'cache-control': 'public, max-age=31536000, immutable',
			etag: object.httpEtag
		}
	})
}
