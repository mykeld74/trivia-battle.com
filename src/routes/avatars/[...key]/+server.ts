import { error } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/**
 * Serves profile pictures from R2. Keys are random per upload, so responses never change: they
 * are cached for a year by browsers and in Cloudflare's edge cache, which keeps R2 reads (billed
 * past the free tier) to about one per picture per location.
 */
export const GET: RequestHandler = async ({ params, platform, request }) => {
	const bucket = platform?.env.AVATARS
	if (!bucket || !/^[\w-]+\/[\w-]+\.(webp|jpg|png)$/.test(params.key)) throw error(404, 'Not found')

	const edgeCache = (platform?.caches as { default?: Cache } | undefined)?.default
	const cached = await edgeCache?.match(request)
	if (cached) return cached

	const object = await bucket.get(params.key)
	if (!object) throw error(404, 'Not found')
	const response = new Response(object.body, {
		headers: {
			'content-type': object.httpMetadata?.contentType ?? 'image/webp',
			'cache-control': 'public, max-age=31536000, immutable',
			etag: object.httpEtag
		}
	})
	if (edgeCache) platform?.ctx.waitUntil(edgeCache.put(request, response.clone()))
	return response
}
