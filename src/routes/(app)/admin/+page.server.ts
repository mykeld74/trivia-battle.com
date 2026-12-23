import { fail } from '@sveltejs/kit'
import { APIError } from 'better-auth/api'
import { eq } from 'drizzle-orm'
import { db } from '$lib/db'
import { organization } from '$lib/schema'
import { clearGroupData } from '$lib/server/delete-group'
import { deleteGroupSnapshots } from '$lib/server/score-snapshots'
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
	deleteGroup: async ({ request, platform }) => {
		await requireAdmin(request.headers)
		const orgId = String((await request.formData()).get('orgId') ?? '')
		const [group] = await db
			.select({ name: organization.name })
			.from(organization)
			.where(eq(organization.id, orgId))
			.limit(1)
		if (!group) return fail(404, { message: 'Group not found.' })
		try {
			await clearGroupData(orgId)
		} catch (cause) {
			const message = cause instanceof APIError ? cause.message : 'Could not delete the group.'
			return fail(400, { message: `${group.name}: ${message}` })
		}
		// Members and invitations go with it.
		await db.delete(organization).where(eq(organization.id, orgId))
		if (platform?.env.AVATARS) await deleteGroupSnapshots(platform.env.AVATARS, orgId)
		return { deleted: group.name }
	}
}
