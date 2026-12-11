<script lang="ts">
	import { authClient } from '$lib/auth-client'

	let { email, hasPassword }: { email: string; hasPassword: boolean } = $props()

	let currentPassword = $state('')
	let newPassword = $state('')
	let busy = $state(false)
	let message = $state<{ ok: boolean; text: string } | null>(null)

	async function changePassword() {
		busy = true
		message = null
		const result = await authClient.changePassword({
			currentPassword,
			newPassword,
			revokeOtherSessions: true
		})
		busy = false
		if (result.error) {
			message = { ok: false, text: result.error.message ?? "Couldn't change your password." }
			return
		}
		currentPassword = newPassword = ''
		message = { ok: true, text: 'Password changed. Other devices were signed out.' }
	}

	async function sendSetupLink() {
		busy = true
		const result = await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' })
		busy = false
		message = result.error
			? { ok: false, text: result.error.message ?? "Couldn't send the email." }
			: { ok: true, text: `We emailed ${email} a link to set a password.` }
	}
</script>

<section class="card layoutStack" aria-labelledby="passwordHeading">
	<h2 id="passwordHeading">Password</h2>
	{#if hasPassword}
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void changePassword()
			}}
		>
			<label class="layoutStack">
				<span>Current password</span>
				<input
					type="password"
					autocomplete="current-password"
					bind:value={currentPassword}
					required
				/>
			</label>
			<label class="layoutStack">
				<span>New password</span>
				<input
					type="password"
					autocomplete="new-password"
					minlength="8"
					bind:value={newPassword}
					required
				/>
			</label>
			<button class="buttonGhost" type="submit" disabled={busy}>Change password</button>
		</form>
	{:else}
		<p class="muted">You sign in with Google or a passkey. Add a password as a backup.</p>
		<button class="buttonGhost" type="button" onclick={sendSetupLink} disabled={busy}>
			Email me a link to set a password
		</button>
	{/if}
	{#if message}
		<p class="status {message.ok ? 'statusSuccess' : 'buttonDanger'}" role="status">
			{message.text}
		</p>
	{/if}
</section>
