<script lang="ts">
	import { enhance } from '$app/forms'
	import { PLANS, PLAN_IDS } from '$lib/game-setup'
	import type { SubmitFunction } from '@sveltejs/kit'

	type User = {
		email: string
		role: string
		plan: string
		banned: boolean
		banReason: string | null
	}
	type FormResult = { action: string; ok?: boolean; message?: string } | null | undefined

	let { user, form }: { user: User; form: FormResult } = $props()

	const done: Record<string, string> = $derived({
		sendReset: `Reset link sent to ${user.email}.`,
		setPassword: 'Password changed and the user was signed out everywhere.',
		setRole: 'Role updated.',
		setPlan: 'Plan updated.',
		ban: 'User suspended and signed out.',
		unban: 'Suspension lifted.',
		signOutEverywhere: 'Signed out of every device.'
	})

	// use:enhance ignores preventDefault, so ask inside its own submit hook.
	const confirmFirst =
		(message: string): SubmitFunction =>
		({ cancel }) => {
			if (!confirm(message)) cancel()
		}
</script>

<section class="card layoutStack">
	<h2>Account actions</h2>
	{#if form?.ok}
		<p class="status statusSuccess" role="status">{done[form.action]}</p>
	{:else if form?.message}
		<p class="status buttonDanger" role="alert">{form.message}</p>
	{/if}

	<form method="POST" action="?/sendReset" use:enhance class="layoutStack">
		<h3>Password reset email</h3>
		<p class="muted">Emails {user.email} a link to choose a new password.</p>
		<button class="buttonGhost" type="submit">Send reset link</button>
	</form>

	<form method="POST" action="?/setPassword" use:enhance class="layoutStack">
		<h3>Set a new password</h3>
		<label class="layoutStack">
			<span>New password (tell the user over a safe channel)</span>
			<input
				name="newPassword"
				type="password"
				autocomplete="new-password"
				minlength="8"
				required
			/>
		</label>
		<button class="buttonGhost" type="submit">Set password</button>
	</form>

	<form method="POST" action="?/setPlan" use:enhance class="layoutStack">
		<h3>Plan</h3>
		<p class="muted">Sets their own limits and those of every group they own.</p>
		<select name="plan" aria-label="Plan" value={user.plan}>
			{#each PLAN_IDS as id (id)}
				<option value={id}>{PLANS[id].label}</option>
			{/each}
		</select>
		<button class="buttonGhost" type="submit">Save plan</button>
	</form>

	<form
		method="POST"
		action="?/setRole"
		class="layoutStack"
		use:enhance={confirmFirst(
			user.role === 'admin' ? 'Remove admin access?' : 'Give this user full admin access?'
		)}
	>
		<h3>Role: {user.role}</h3>
		<input type="hidden" name="role" value={user.role === 'admin' ? 'user' : 'admin'} />
		<button class="buttonGhost" type="submit">
			{user.role === 'admin' ? 'Remove admin access' : 'Make admin'}
		</button>
	</form>

	{#if user.banned}
		<form method="POST" action="?/unban" use:enhance class="layoutStack">
			<h3>Suspended</h3>
			<p class="muted">{user.banReason ?? 'No reason given.'}</p>
			<button class="buttonGhost" type="submit">Lift suspension</button>
		</form>
	{:else}
		<form
			method="POST"
			action="?/ban"
			class="layoutStack"
			use:enhance={confirmFirst('Suspend this user? They are signed out and cannot sign in.')}
		>
			<h3>Suspend</h3>
			<input name="reason" placeholder="Reason (optional)" />
			<button class="buttonDanger" type="submit">Suspend user</button>
		</form>
	{/if}

	<form
		method="POST"
		action="?/deleteUser"
		class="layoutStack"
		use:enhance={confirmFirst(
			`Permanently delete ${user.email}? Their account, sign-ins, memberships and scores are removed. This cannot be undone.`
		)}
	>
		<h3>Delete account</h3>
		<p class="muted">
			Removes the account and its data for good. Suspending is reversible; this is not. Games they
			played in stay in the history.
		</p>
		<button class="buttonDanger" type="submit">Delete user permanently</button>
	</form>

	<form method="POST" action="?/signOutEverywhere" use:enhance>
		<button class="buttonGhost" type="submit">Sign out of all devices</button>
	</form>
</section>
