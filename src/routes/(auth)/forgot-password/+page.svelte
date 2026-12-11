<script lang="ts">
	import { resolve } from '$app/paths'
	import { authClient } from '$lib/auth-client'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'

	let email = $state('')
	let isSubmitting = $state(false)
	let isSent = $state(false)
	let errorMessage = $state('')

	async function requestReset() {
		errorMessage = ''
		isSubmitting = true
		const result = await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' })
		isSubmitting = false
		if (result.error) {
			errorMessage = result.error.message ?? "Couldn't send the reset email. Try again."
			return
		}
		isSent = true
	}
</script>

<svelte:head>
	<title>Reset your password · Trivia Battle</title>
	<meta
		name="description"
		content="Enter your email and we'll send a link to choose a new password. The link works for one hour."
	/>
</svelte:head>

<AuthShell headline={['Lost your', 'password?', "We've got you"]}>
	<form
		class="authForm"
		onsubmit={(event) => {
			event.preventDefault()
			void requestReset()
		}}
	>
		<div>
			<h1>Reset password</h1>
			<p class="muted">Remembered it? <a href={resolve('/login')}>Log in</a></p>
		</div>
		{#if isSent}
			<p class="status statusSuccess" role="status">
				If an account uses {email}, a reset link is on its way. It works for one hour.
			</p>
			<p class="muted">No email after a few minutes? Check your spam folder, or try again.</p>
			<button class="buttonGhost" type="button" onclick={() => (isSent = false)}>Try again</button>
		{:else}
			<p class="muted">
				Enter your account's email and we'll send you a link to choose a new password.
			</p>
			<label class="layoutStack">
				<span>Email</span>
				<input type="email" autocomplete="email" bind:value={email} required />
			</label>
			{#if errorMessage}
				<p class="status buttonDanger" role="alert">{errorMessage}</p>
			{/if}
			<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Sending…' : 'Send reset link'}
			</button>
		{/if}
	</form>
</AuthShell>
