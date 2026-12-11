import { APIError } from 'better-auth/api'
import { like, or, eq } from 'drizzle-orm'
import { auth } from '$lib/auth'
import { db } from '$lib/db'
import { organization } from '$lib/schema'
import { slugify } from '$lib/utils/slugify'

/** Slugs that would collide with fixed pages under /orgs. */
const RESERVED = new Set(['new'])

/** The first slug based on the name that no group uses yet: name, name-2, name-3, … */
async function freeSlug(name: string): Promise<string> {
	const base = slugify(name).slice(0, 48) || 'group'
	const taken = new Set(
		(
			await db
				.select({ slug: organization.slug })
				.from(organization)
				.where(or(eq(organization.slug, base), like(organization.slug, `${base}-%`)))
		).map((row) => row.slug)
	)
	if (!taken.has(base) && !RESERVED.has(base)) return base
	for (let n = 2; ; n++) {
		if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
	}
}

/**
 * Creates a group for the signed-in user. The slug is always generated, never typed, and is never
 * a duplicate; if two people create the same name at the same moment, the loser retries.
 */
export async function createGroup(headers: Headers, name: string) {
	let lastError: unknown
	for (let attempt = 0; attempt < 3; attempt++) {
		const slug = await freeSlug(name)
		try {
			const created = await auth.api.createOrganization({ body: { name, slug }, headers })
			if (!created) throw new Error('Sign in again to create a group.')
			return created
		} catch (cause) {
			lastError = cause
			const duplicate = cause instanceof APIError && /already exists/i.test(cause.message)
			if (!duplicate) throw cause
		}
	}
	throw lastError
}
