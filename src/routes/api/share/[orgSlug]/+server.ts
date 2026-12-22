import { error, json } from '@sveltejs/kit'
import { requireOrgMember } from '$lib/server/org-access'
import { withinLimit } from '$lib/server/rate-limit'
import { isScoreImage, storeSnapshot } from '$lib/server/score-snapshots'
import { redactEmails } from '$lib/share-scores'
import type { RequestHandler } from './$types'

/** Publishes a scoreboard picture at a public, unguessable link. Any group member may. */
export const POST: RequestHandler = async ({ params, request, platform }) => {
	const { session, org } = await requireOrgMember(request, params.orgSlug)
	const bucket = platform?.env.AVATARS
	if (!bucket) throw error(503, 'Sharing isn’t available right now.')
	if (!(await withinLimit(platform?.env.UPLOAD_LIMITER, `share:${session.user.id}`))) {
		throw error(429, 'Too many links at once. Wait a minute and try again.')
	}
	// A cross-site page can't send this content type without a preflight, which we don't grant.
	if (request.headers.get('content-type') !== 'image/png') throw error(415, 'Expected a PNG')

	const image = await request.arrayBuffer()
	if (!isScoreImage(image)) throw error(400, 'That isn’t a scoreboard picture.')

	const id = await storeSnapshot(bucket, org.id, image, {
		title: `${redactEmails(org.name)} trivia scores`,
		userId: session.user.id
	})
	return json({ path: `/s/${org.id}/${id}` })
}
