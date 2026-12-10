import { betterAuth } from 'better-auth/minimal'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import { env } from '$env/dynamic/private'
import { db } from './db'

export const auth = betterAuth({
	database: drizzleAdapter(db, { provider: 'pg' }),
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	emailAndPassword: { enabled: true },
	plugins: [
		organization({
			allowUserToCreateOrganization: true,
			membershipRequests: true
		})
	]
})
