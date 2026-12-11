<script lang="ts">
	import { authClient } from '$lib/auth-client'

	let { email, verified }: { email: string; verified: boolean } = $props()

	let newEmail = $state('')
	let busy = $state(false)
	let message = $state<{ ok: boolean; text: string } | null>(null)

	async function attempt(task: () => Promise<{ error: { message?: string } | null }>, ok: string) {
		busy = true
		message = null
		const result = await task()
		busy = false
		message = result.error
			? { ok: false, text: result.error.message ?? 'That did not work. Try again.' }
			: { ok: true, text: ok }
	}

	const resend = () =>
		attempt(
			() => authClient.sendVerificationEmail({ email, callbackURL: '/profile' }),
			`Confirmation link sent to ${email}.`
		)

	const changeEmail = () =>
		attempt(
			() => authClient.changeEmail({ newEmail: newEmail.trim(), callbackURL: '/profile' }),
			verified
				? `Check ${email} to approve the change, then confirm it from ${newEmail.trim()}.`
				: `Check ${newEmail.trim()} for a confirmation link.`
		)
</script>

<section class="card layoutStack" aria-labelledby="emailHeading">
	<h2 id="emailHeading">Email</h2>
	<p>
		{email}
		<span class="status {verified ? 'statusSuccess' : ''}"
			>{verified ? 'Verified' : 'Not verified'}</span
		>
	</p>
	{#if !verified}
		<p class="muted">Confirm your email so you can get back in if you forget your password.</p>
		<button class="buttonGhost" type="button" onclick={resend} disabled={busy}>
			Send confirmation link
		</button>
	{/if}
	<form
		class="layoutStack"
		onsubmit={(event) => {
			event.preventDefault()
			void changeEmail()
		}}
	>
		<label class="layoutStack">
			<span>Change email to</span>
			<input type="email" autocomplete="email" bind:value={newEmail} required />
		</label>
		<button class="buttonGhost" type="submit" disabled={busy}>Change email</button>
	</form>
	{#if message}
		<p class="status {message.ok ? 'statusSuccess' : 'buttonDanger'}" role="status">
			{message.text}
		</p>
	{/if}
</section>
