import { auth } from '$lib/auth'
import { redirect } from '@sveltejs/kit'
import { getBankStats, getCategoryCounts } from '$lib/trivia'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (session) {
		throw redirect(302, '/dashboard')
	}

	const [bankStats, categories] = await Promise.all([getBankStats(), getCategoryCounts()])
	return { bankStats, categories }
}
