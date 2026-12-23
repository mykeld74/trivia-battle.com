import { and, asc, gt, lte } from 'drizzle-orm'
import { db } from '$lib/db'
import { user } from '$lib/schema'
import { sendAdminEmail } from './email'

/** When the last digest went out. Three segments, so the /avatars route can never serve it. */
export const LAST_SENT_KEY = 'digest/signups/last-sent'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Emails the site's admin everyone who has signed up since the last digest, and nothing when
 * nobody has. The time only moves on after the email is accepted, so a failed week is included
 * in the next one.
 */
export async function sendSignUpDigest(
	bucket: R2Bucket,
	siteOrigin: string,
	now = new Date()
): Promise<number> {
	const stored = await bucket.get(LAST_SENT_KEY)
	const lastSent = stored ? new Date(await stored.text()) : null
	const since =
		lastSent && !Number.isNaN(lastSent.getTime()) ? lastSent : new Date(now.getTime() - WEEK_MS)

	const signUps = await db
		.select({ name: user.name, email: user.email, emailVerified: user.emailVerified })
		.from(user)
		.where(and(gt(user.createdAt, since), lte(user.createdAt, now)))
		.orderBy(asc(user.createdAt))

	if (signUps.length) {
		const count = `${signUps.length} new ${signUps.length === 1 ? 'sign-up' : 'sign-ups'}`
		await sendAdminEmail({
			subject: `[Trivia Battle] ${count}`,
			heading: count,
			details: signUps.map((person) => [
				person.name || '(no name)',
				`${person.email}${person.emailVerified ? '' : ' (not confirmed)'}`
			]),
			action: { label: 'View accounts', url: `${siteOrigin}/admin` }
		})
	}
	await bucket.put(LAST_SENT_KEY, now.toISOString())
	return signUps.length
}
