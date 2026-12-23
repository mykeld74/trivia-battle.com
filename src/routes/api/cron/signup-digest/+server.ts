import { error, json } from '@sveltejs/kit'
import { env } from '$env/dynamic/private'
import { sendSignUpDigest } from '$lib/server/signup-digest'
import type { RequestHandler } from './$types'

/**
 * Run by the Monday schedule (scripts/add-cron.mjs). Only the scheduled handler sets CRON on the
 * environment, so a request from outside can't reach this.
 */
export const POST: RequestHandler = async ({ platform }) => {
	if (!platform || !(platform.env as Env & { CRON?: boolean }).CRON) throw error(404, 'Not found')
	const origin = new URL(env.BETTER_AUTH_URL || 'https://trivia-battle.com').origin
	return json({ signUps: await sendSignUpDigest(platform.env.AVATARS, origin) })
}
