import { error } from '@sveltejs/kit'
import { isAdmin } from '$lib/server/admin'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = async ({ parent }) => {
	const { user } = await parent()
	if (!isAdmin(user) || !user.emailVerified) throw error(404, 'Not found')
	return {}
}
