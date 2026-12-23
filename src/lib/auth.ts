import { betterAuth } from 'better-auth/minimal'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin, organization } from 'better-auth/plugins'
import { getSessionFromCtx } from 'better-auth/api'
import { passkey } from '@better-auth/passkey'
import { createAccessControl } from 'better-auth/plugins/access'
import {
	adminAc,
	defaultStatements,
	memberAc,
	ownerAc
} from 'better-auth/plugins/organization/access'
import { building } from '$app/environment'
import { env } from '$env/dynamic/private'
import { db } from './db'
import { markConfirmationLink } from './email-confirmed'
import { promoteIfListedAdmin } from './server/admin'
import {
	checkGroupUpdate,
	checkNewGroup,
	dropUnconfirmedAccess,
	guardRequests
} from './server/auth-guards'
import { joinGroupsForDomain } from './server/domain-join'
import { assertGroupHasAdminRoom, assertGroupHasRoom } from './server/group-limits'
import { assertCanOwnAnotherGroup } from './server/user-limits'
import { clearGroupData } from './server/delete-group'
import { LARGEST_GROUP } from './game-setup'
import { sendAccountEmail } from './server/email'
import { notifyNewSignUp } from './server/signup-notice'
import { enabledSocialProviders } from './server/sign-in-methods'

// Admins can stand in for the owner, but only the owner decides who is an admin:
// the default admin role is copied without permission to change member roles.
const ac = createAccessControl(defaultStatements)
const roles = {
	owner: ac.newRole(ownerAc.statements),
	admin: ac.newRole({ ...adminAc.statements, member: ['create', 'delete'] }),
	member: ac.newRole(memberAc.statements)
}

const siteUrl = new URL(env.BETTER_AUTH_URL || 'http://localhost:5173')

export const auth = betterAuth({
	database: drizzleAdapter(db, { provider: 'pg' }),
	baseURL: siteUrl.origin,
	// SvelteKit loads this module while building, where the real secret (a Cloudflare secret) is
	// absent. The placeholder is never used for requests; at runtime a missing secret still throws.
	secret: env.BETTER_AUTH_SECRET || (building ? 'build-time-placeholder' : undefined),
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 8,
		revokeSessionsOnPasswordReset: true,
		sendResetPassword: ({ user, url }) =>
			sendAccountEmail({
				to: user.email,
				subject: 'Reset your Trivia Battle password',
				heading: 'Reset your password',
				body: 'Someone (hopefully you) asked to reset the password for this account. The link works for one hour.',
				action: { label: 'Choose a new password', url }
			})
	},
	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		sendVerificationEmail: ({ user, url }) =>
			sendAccountEmail({
				to: user.email,
				subject: 'Confirm your email for Trivia Battle',
				heading: 'Confirm your email',
				body: `Hi ${user.name || 'there'}, confirm this address so you can recover your account if you ever lose your password.`,
				action: { label: 'Confirm email', url: markConfirmationLink(url) }
			})
	},
	user: {
		additionalFields: { phone: { type: 'string', required: false } }
	},
	account: {
		accountLinking: { enabled: true, trustedProviders: ['google'] }
	},
	socialProviders: enabledSocialProviders(),
	hooks: { before: guardRequests },
	databaseHooks: {
		account: {
			create: {
				before: async (account, ctx) => {
					if (account.providerId === 'credential') return
					const current = ctx ? await getSessionFromCtx(ctx) : null
					await dropUnconfirmedAccess(account.userId, current?.user.id ?? null)
				}
			}
		},
		user: {
			create: {
				after: async (user) => {
					await promoteIfListedAdmin(user)
					await joinGroupsForDomain(user)
					await notifyNewSignUp(user, siteUrl.origin)
				}
			},
			update: {
				after: async (user) => {
					await promoteIfListedAdmin(user)
					await joinGroupsForDomain(user)
				}
			}
		}
	},
	plugins: [
		organization({
			allowUserToCreateOrganization: true,
			membershipRequests: true,
			// Otherwise anyone could sign up with an invited address and take the invitation.
			requireEmailVerificationOnInvitation: true,
			// This build of better-auth only accepts a number here, and uses it when listing members.
			// The real per-group cap is enforced in the hooks below.
			membershipLimit: LARGEST_GROUP,
			organizationHooks: {
				beforeCreateOrganization: async (data) => {
					await checkNewGroup(data)
					await assertCanOwnAnotherGroup(data.user.id)
				},
				beforeDeleteOrganization: async ({ organization }) => {
					await clearGroupData(organization.id)
				},
				beforeUpdateOrganization: checkGroupUpdate,
				beforeCreateInvitation: async ({ organization }) => {
					await assertGroupHasRoom(organization.id)
				},
				beforeAcceptInvitation: async ({ invitation, organization, user }) => {
					await assertGroupHasRoom(organization.id)
					if (invitation.role === 'owner') await assertCanOwnAnotherGroup(user.id)
					if (invitation.role === 'admin') await assertGroupHasAdminRoom(organization.id)
				},
				beforeAddMember: async ({ member, organization }) => {
					await assertGroupHasRoom(organization.id)
					if (member.role === 'admin') await assertGroupHasAdminRoom(organization.id)
				},
				beforeUpdateMemberRole: async ({ member, newRole, organization }) => {
					// Handing someone ownership counts against their groups, like creating one.
					if (newRole.split(',').includes('owner') && member.role !== 'owner') {
						await assertCanOwnAnotherGroup(member.userId, false)
					}
					if (newRole === 'admin' && member.role !== 'admin' && member.role !== 'owner') {
						await assertGroupHasAdminRoom(organization.id)
					}
				}
			},
			ac,
			roles,
			sendInvitationEmail: ({ email, inviter, organization, id }) =>
				sendAccountEmail({
					to: email,
					subject: `Join ${organization.name} on Trivia Battle`,
					heading: `You're invited to ${organization.name}`,
					body: `${inviter.user.name || inviter.user.email} invited you to play trivia with ${organization.name}. Sign in or create an account with this email address to accept.`,
					action: { label: 'View invitation', url: `${siteUrl.origin}/accept-invitation/${id}` }
				})
		}),
		admin(),
		passkey({ rpID: siteUrl.hostname, rpName: 'Trivia Battle', origin: siteUrl.origin })
	]
})
