import { createAuthClient } from 'better-auth/svelte'
import { adminClient, inferAdditionalFields, organizationClient } from 'better-auth/client/plugins'
import { passkeyClient } from '@better-auth/passkey/client'

export const authClient = createAuthClient({
	plugins: [
		organizationClient(),
		adminClient(),
		passkeyClient(),
		inferAdditionalFields({ user: { phone: { type: 'string', required: false } } })
	]
})

export const { signIn, signUp, signOut, useSession } = authClient
