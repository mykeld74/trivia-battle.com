import { error, fail } from '@sveltejs/kit'
import { APIError } from 'better-auth/api'
import { auth } from '$lib/auth'
import { isAdmin } from '$lib/server/admin'
import { getUserDetail } from '$lib/server/admin-stats'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params }) => {
	const detail = await getUserDetail(params.userId)
	if (!detail) throw error(404, 'User not found')
	return detail
}

/** Form actions skip layout loads, so each one checks the caller again. */
async function requireAdmin(headers: Headers) {
	const session = await auth.api.getSession({ headers })
	if (!session || !isAdmin(session.user) || !session.user.emailVerified) {
		throw error(404, 'Not found')
	}
	return session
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
	signOutEverywhere: async ({ request, params }) => {
		await requireAdmin(request.headers)
		return run('signOutEverywhere', () =>
			auth.api.revokeUserSessions({ body: { userId: params.userId }, headers: request.headers })
		)
	}
}
