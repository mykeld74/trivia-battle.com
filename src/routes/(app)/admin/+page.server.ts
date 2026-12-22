import { fail } from '@sveltejs/kit'
import { eq } from 'drizzle-orm'
import { db } from '$lib/db'
import { isPlanId } from '$lib/game-setup'
import { organization } from '$lib/schema'
import { gamesPerDay, getOverview, listGroups, listUsers } from '$lib/server/admin-stats'
import { requireAdmin } from '$lib/server/require-admin'
import type { Actions, PageServerLoad } from './$types'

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

export const actions: Actions = {
	setPlan: async ({ request }) => {
		await requireAdmin(request.headers)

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
