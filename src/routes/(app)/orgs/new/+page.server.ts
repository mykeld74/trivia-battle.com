import { fail, redirect } from '@sveltejs/kit'
import { APIError } from 'better-auth/api'
import { createGroup } from '$lib/server/groups'
import type { Actions } from './$types'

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
