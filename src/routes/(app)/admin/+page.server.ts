import { error, fail } from '@sveltejs/kit'
import { eq } from 'drizzle-orm'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { isPlanId } from '$lib/game-setup'
import { organization } from '$lib/schema'
import { isAdmin } from '$lib/server/admin'
import { gamesPerDay, getOverview, listGroups, listUsers } from '$lib/server/admin-stats'
import type { Actions, PageServerLoad } from './$types'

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

export const actions: Actions = {
	setPlan: async ({ request }) => {
		const session = await auth.api.getSession({ headers: request.headers })
		if (!session || !isAdmin(session.user) || !session.user.emailVerified) {
			throw error(404, 'Not found')
		}

		const form = await request.formData()
		const orgId = String(form.get('orgId') ?? '')
		const plan = form.get('plan')
		if (!orgId) return fail(400, { message: 'Pick a group.' })
		if (!isPlanId(plan)) return fail(400, { message: 'Pick a plan.' })

		const updated = await db
			.update(organization)
			.set({ plan })
			.where(eq(organization.id, orgId))
			.returning({ id: organization.id })
		if (updated.length === 0) return fail(404, { message: 'Group not found.' })
		return { ok: true }
	}
}
