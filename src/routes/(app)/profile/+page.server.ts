import { error, fail } from '@sveltejs/kit'
import { sql } from 'drizzle-orm'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { deleteAvatar, storeAvatar } from '$lib/server/avatars'
import { withinLimit } from '$lib/server/rate-limit'
import { signInMethods } from '$lib/server/sign-in-methods'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ parent, platform }) => {
	const { user } = await parent()
	const [accounts, passkeys] = await Promise.all([
		db.execute(sql`SELECT provider_id FROM account WHERE user_id = ${user.id}`),
		db.execute(sql`
			SELECT id, name, device_type,
				to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at
			FROM passkey WHERE user_id = ${user.id} ORDER BY created_at
		`)
	])
	return {
		providers: accounts.rows.map((row) => row.provider_id as string),
		passkeys: passkeys.rows.map((row) => ({
			id: row.id as string,
			name: (row.name as string | null) ?? 'Passkey',
			synced: row.device_type === 'multiDevice',
			createdAt: row.created_at as string | null
		})),
		socialProviders: signInMethods(),
		canUploadPhoto: Boolean(platform?.env.AVATARS)
	}
}

async function requireSession(headers: Headers) {
	const session = await auth.api.getSession({ headers })
	if (!session) throw error(401, 'Sign in again')
	return session
}

const SLOW_DOWN = 'Too many picture changes. Wait a minute and try again.'

export const actions: Actions = {
	uploadPhoto: async ({ request, platform }) => {
		const bucket = platform?.env.AVATARS
		if (!bucket) return fail(503, { message: 'Picture uploads are not set up yet.' })
		const { user } = await requireSession(request.headers)
		if (!(await withinLimit(platform?.env.UPLOAD_LIMITER, user.id))) {
			return fail(429, { message: SLOW_DOWN })
		}
		const file = (await request.formData()).get('photo')
		if (!(file instanceof File) || file.size === 0)
			return fail(400, { message: 'Choose a picture.' })
		try {
			const image = await storeAvatar(bucket, user.id, file)
			await auth.api.updateUser({ body: { image }, headers: request.headers })
			await deleteAvatar(bucket, user.id, user.image)
			return { photoSaved: true }
		} catch (cause) {
			return fail(400, { message: cause instanceof Error ? cause.message : 'Upload failed.' })
		}
	},
	removePhoto: async ({ request, platform }) => {
		const { user } = await requireSession(request.headers)
		if (!(await withinLimit(platform?.env.UPLOAD_LIMITER, user.id))) {
			return fail(429, { message: SLOW_DOWN })
		}
		await auth.api.updateUser({ body: { image: null }, headers: request.headers })
		if (platform?.env.AVATARS) await deleteAvatar(platform.env.AVATARS, user.id, user.image)
		return { photoRemoved: true }
	}
}
