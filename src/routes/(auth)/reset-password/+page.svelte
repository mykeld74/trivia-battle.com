<script lang="ts">
	import { page } from '$app/state'
	import { resolve } from '$app/paths'
	import { authClient } from '$lib/auth-client'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'

	// The emailed link lands here with ?token=…, or ?error=INVALID_TOKEN when it has expired.
	const token = $derived(page.url.searchParams.get('token') ?? '')
	const linkError = $derived(page.url.searchParams.get('error'))

	let password = $state('')
	let confirmPassword = $state('')
	let isSubmitting = $state(false)
	let isDone = $state(false)
	let errorMessage = $state('')

	async function resetPassword() {
		errorMessage = ''
		if (password !== confirmPassword) {
			errorMessage = "The two passwords don't match."
			return
		}
		isSubmitting = true
		const result = await authClient.resetPassword({ newPassword: password, token })
		isSubmitting = false
		if (result.error) {
			errorMessage = result.error.message ?? "Couldn't reset the password. Ask for a new link."
			return
		}
		isDone = true
	}
</script>

<svelte:head>
	<title>Choose a new password · Trivia Battle</title>
	<meta name="description" content="Choose a new password for your Trivia Battle account." />
</svelte:head>

<AuthShell headline={['Fresh', 'password,', 'fresh start']}>
	<form
		class="authForm"
		onsubmit={(event) => {
			event.preventDefault()
			void resetPassword()
		}}
	>
		<h1>New password</h1>
		{#if isDone}
			<p class="status statusSuccess" role="status">
				Password changed. You've been signed out everywhere else.
			</p>
			<a class="buttonPrimary" href={resolve('/login')}>Log in</a>
		{:else if linkError || !token}
			<p class="status buttonDanger" role="alert">This reset link is invalid or has expired.</p>
			<a class="buttonPrimary" href={resolve('/forgot-password')}>Send a new link</a>
		{:else}
			<label class="layoutStack">
				<span>New password</span>
				<input
					type="password"
					autocomplete="new-password"
					minlength="8"
					bind:value={password}
					required
				/>
				<span class="muted" style="font-size: 0.875rem">At least 8 characters.</span>
			</label>
			<label class="layoutStack">
				<span>Confirm new password</span>
				<input type="password" autocomplete="new-password" bind:value={confirmPassword} required />
			</label>
			{#if errorMessage}
				<p class="status buttonDanger" role="alert">{errorMessage}</p>
			{/if}
			<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Saving…' : 'Save new password'}
			</button>
		{/if}
	</form>
</AuthShell>
