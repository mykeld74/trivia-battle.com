import { gamesPerDay, getOverview, listGroups, listUsers } from '$lib/server/admin-stats'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ url }) => {
	const search = url.searchParams.get('q') ?? ''
	const [overview, users, groups, daily] = await Promise.all([
		getOverview(),
		listUsers(search),
		listGroups(),
		gamesPerDay()
	])
	return { overview, users, groups, daily, search }
}
