import { betterAuth } from 'better-auth/minimal'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import { createAccessControl } from 'better-auth/plugins/access'
import {
	adminAc,
	defaultStatements,
	memberAc,
	ownerAc
} from 'better-auth/plugins/organization/access'
import { env } from '$env/dynamic/private'
import { db } from './db'

// Admins can stand in for the owner, but only the owner decides who is an admin:
// the default admin role is copied without permission to change member roles.
const ac = createAccessControl(defaultStatements)
const roles = {
	owner: ac.newRole(ownerAc.statements),
	admin: ac.newRole({ ...adminAc.statements, member: ['create', 'delete'] }),
	member: ac.newRole(memberAc.statements)
}

export const auth = betterAuth({
	database: drizzleAdapter(db, { provider: 'pg' }),
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	emailAndPassword: { enabled: true },
	plugins: [
		organization({
			allowUserToCreateOrganization: true,
			membershipRequests: true,
			ac,
			roles
		})
	]
})
