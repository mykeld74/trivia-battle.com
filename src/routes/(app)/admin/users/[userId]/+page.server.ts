import { error, fail, redirect } from '@sveltejs/kit'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { APIError } from 'better-auth/api'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { isPlanId } from '$lib/game-setup'
import { deleteAvatar } from '$lib/server/avatars'
import { leaderboardSnapshots, member, organization, user as userTable } from '$lib/schema'
import { getUserDetail } from '$lib/server/admin-stats'
import { requireAdmin } from '$lib/server/require-admin'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, request }) => {
	await requireAdmin(request.headers)
	const detail = await getUserDetail(params.userId)
	if (!detail) throw error(404, 'User not found')
	return detail
}

async function run(action: string, task: () => Promise<unknown>) {
	try {
		await task()
		return { action, ok: true as const }
	} catch (cause) {
		const message = cause instanceof APIError ? cause.message : 'Something went wrong'
		return fail(400, { action, message })
	}
}

export const actions: Actions = {
	sendReset: async ({ request, params }) => {
		await requireAdmin(request.headers)
		const detail = await getUserDetail(params.userId)
		if (!detail) throw error(404, 'User not found')
		return run('sendReset', () =>
			auth.api.requestPasswordReset({
				body: { email: detail.user.email, redirectTo: '/reset-password' }
			})
		)
	},
	setPassword: async ({ request, params }) => {
		await requireAdmin(request.headers)
		const newPassword = String((await request.formData()).get('newPassword') ?? '')
		if (newPassword.length < 8) {
			return fail(400, { action: 'setPassword', message: 'Use at least 8 characters.' })
		}
		return run('setPassword', async () => {
			await auth.api.setUserPassword({
				body: { userId: params.userId, newPassword },
				headers: request.headers
			})
			// Signs them out everywhere, like a self-service reset does.
			await auth.api.revokeUserSessions({
				body: { userId: params.userId },
				headers: request.headers
			})
		})
	},
	setPlan: async ({ request, params }) => {
		await requireAdmin(request.headers)
		const plan = (await request.formData()).get('plan')
		if (!isPlanId(plan)) return fail(400, { action: 'setPlan', message: 'Pick a plan.' })
		return run('setPlan', () =>
			db.update(userTable).set({ plan }).where(eq(userTable.id, params.userId))
		)
	},
	setRole: async ({ request, params }) => {
		const session = await requireAdmin(request.headers)
		const role = String((await request.formData()).get('role'))
		if (role !== 'admin' && role !== 'user')
			return fail(400, { action: 'setRole', message: 'Bad role' })
		if (params.userId === session.user.id && role !== 'admin') {
			return fail(400, { action: 'setRole', message: "You can't remove your own admin role." })
		}
		return run('setRole', () =>
			auth.api.setRole({ body: { userId: params.userId, role }, headers: request.headers })
		)
	},
	ban: async ({ request, params }) => {
		const session = await requireAdmin(request.headers)
		if (params.userId === session.user.id) {
			return fail(400, { action: 'ban', message: "You can't suspend yourself." })
		}
		const banReason = String((await request.formData()).get('reason') ?? '').trim() || undefined
		return run('ban', () =>
			auth.api.banUser({ body: { userId: params.userId, banReason }, headers: request.headers })
		)
	},
	unban: async ({ request, params }) => {
		await requireAdmin(request.headers)
		return run('unban', () =>
			auth.api.unbanUser({ body: { userId: params.userId }, headers: request.headers })
		)
	},
	deleteUser: async ({ request, params, platform }) => {
		const session = await requireAdmin(request.headers)
		if (params.userId === session.user.id) {
			return fail(400, { action: 'deleteUser', message: "You can't delete yourself." })
		}
		const [target] = await db
			.select({ id: userTable.id, image: userTable.image })
			.from(userTable)
			.where(eq(userTable.id, params.userId))
			.limit(1)
		if (!target) throw error(404, 'User not found')

		// A group they own that other people still use would be left without an owner.
		const owned = await db
			.select({ id: organization.id, name: organization.name })
			.from(member)
			.innerJoin(organization, eq(organization.id, member.organizationId))
			.where(and(eq(member.userId, target.id), eq(member.role, 'owner')))
		const counts = owned.length
			? await db
					.select({ orgId: member.organizationId, total: sql<number>`count(*)::int` })
					.from(member)
					.where(
						inArray(
							member.organizationId,
							owned.map((group) => group.id)
						)
					)
					.groupBy(member.organizationId)
			: []
		const shared = owned.filter(
			(group) => (counts.find((c) => c.orgId === group.id)?.total ?? 1) > 1
		)
		if (shared.length) {
			return fail(400, {
				action: 'deleteUser',
				message: `They own ${shared.map((group) => group.name).join(', ')}, which still ${shared.length === 1 ? 'has' : 'have'} other members. Make someone else the owner or remove those members first.`
			})
		}

		const result = await run('deleteUser', async () => {
			// Groups where they are the only member go with them.
			const emptyIds = owned.map((group) => group.id)
			if (emptyIds.length) await db.delete(organization).where(inArray(organization.id, emptyIds))
			await db.delete(leaderboardSnapshots).where(eq(leaderboardSnapshots.userId, target.id))
			await auth.api.removeUser({ body: { userId: target.id }, headers: request.headers })
			if (platform?.env.AVATARS) await deleteAvatar(platform.env.AVATARS, target.id, target.image)
		})
		if ('status' in result) return result
		throw redirect(303, '/admin')
	},
	signOutEverywhere: async ({ request, params }) => {
		await requireAdmin(request.headers)
		return run('signOutEverywhere', () =>
			auth.api.revokeUserSessions({ body: { userId: params.userId }, headers: request.headers })
		)
	}
}
