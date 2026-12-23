import { gamesPerDay, getOverview, listGroups, listUsers } from '$lib/server/admin-stats'
import { requireAdmin } from '$lib/server/require-admin'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ url, request }) => {
	await requireAdmin(request.headers)
	const search = url.searchParams.get('q') ?? ''
	const [overview, users, groups, daily] = await Promise.all([
		getOverview(),
		listUsers(search),
		listGroups(),
		gamesPerDay()
	])
	return { overview, users, groups, daily, search }
}
