<script lang="ts">
	import { onMount } from 'svelte'
	import { goto } from '$app/navigation'
	import { resolve } from '$app/paths'
	import { authClient, signIn } from '$lib/auth-client'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'
	import SocialSignIn from '$lib/components/auth/SocialSignIn.svelte'

	let { data } = $props()

	let email = $state('')
	let password = $state('')
	let errorMessage = $state('')
	let isSubmitting = $state(false)

	async function submitLogin() {
		errorMessage = ''
		isSubmitting = true
		const result = await signIn.email({ email, password, callbackURL: '/dashboard' })
		isSubmitting = false
		if (result.error) errorMessage = result.error.message ?? 'Login failed'
	}

	async function signInWithPasskey(autoFill = false) {
		if (!autoFill) errorMessage = ''
		const result = await authClient.signIn.passkey({ autoFill })
		if (!result) return
		if (result.error) {
			// Autofill fails quietly when the person just types a password instead.
			if (!autoFill) errorMessage = result.error.message ?? 'Passkey sign-in failed'
			return
		}
		await goto(resolve('/dashboard'))
	}

	onMount(() => {
		// Offers saved passkeys in the email field's autofill list, where the browser supports it.
		if (typeof window.PublicKeyCredential?.isConditionalMediationAvailable === 'function') {
			void PublicKeyCredential.isConditionalMediationAvailable().then((available) => {
				if (available) void signInWithPasskey(true)
			})
		}
	})
</script>

<svelte:head>
	<title>Log in · Trivia Battle</title>
</svelte:head>

<AuthShell headline={['The show', "can't start", 'without you']}>
	<form
		class="authForm"
		onsubmit={(event) => {
			event.preventDefault()
			void submitLogin()
		}}
	>
		<div>
			<h1>Log in</h1>
			<p class="muted">New here? <a href={resolve('/register')}>Create an account</a></p>
		</div>
		<SocialSignIn google={data.signInMethods.google} />
		<label class="layoutStack">
			<span>Email</span>
			<input type="email" autocomplete="username webauthn" bind:value={email} required />
		</label>
		<label class="layoutStack">
			<span class="labelRow">
				Password <a href={resolve('/forgot-password')}>Forgot password?</a>
			</span>
			<input type="password" autocomplete="current-password" bind:value={password} required />
		</label>
		{#if errorMessage}
			<p class="status buttonDanger" role="alert">{errorMessage}</p>
		{/if}
		<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
			{isSubmitting ? 'Logging in…' : 'Log in'}
		</button>
		<button class="buttonGhost" type="button" onclick={() => signInWithPasskey()}>
			Sign in with a passkey
		</button>
	</form>
</AuthShell>

<style>
	.labelRow {
		display: grid;
		grid-template-columns: 1fr auto;
		font-size: inherit;
	}
	.labelRow a {
		font-size: 0.85rem;
	}
</style>
