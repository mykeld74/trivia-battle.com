import { fail, redirect } from '@sveltejs/kit'
import { APIError } from 'better-auth/api'
import { auth } from '$lib/auth'
import { createGroup } from '$lib/server/groups'
import { groupAllowance } from '$lib/server/user-limits'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ request }) => {
	const session = await auth.api.getSession({ headers: request.headers })
	if (!session) throw redirect(302, '/login')
	return { allowance: await groupAllowance(session.user.id) }
}

export const actions: Actions = {
	default: async ({ request }) => {
		const name = String((await request.formData()).get('name') ?? '').trim()
		if (!name) return fail(400, { message: 'Give the group a name.' })
		let slug: string
		try {
			slug = (await createGroup(request.headers, name)).slug
		} catch (cause) {
			return fail(400, {
				message: cause instanceof APIError ? cause.message : 'Could not create the group.'
			})
		}
		throw redirect(303, `/orgs/${slug}`)
	}
}
