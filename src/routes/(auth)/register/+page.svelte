<script lang="ts">
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import { safeNext } from '$lib/next-url'
	import { resolve } from '$app/paths'
	import Modal from '$lib/components/Modal.svelte'
	import LegalLinks from '$lib/components/legal/LegalLinks.svelte'
	import { signUp } from '$lib/auth-client'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'
	import SocialSignIn from '$lib/components/auth/SocialSignIn.svelte'

	let { data } = $props()

	const next = $derived(safeNext(page.url.searchParams.get('next')))
	let name = $state('')
	let email = $state('')
	let password = $state('')
	let errorMessage = $state('')
	let isSubmitting = $state(false)
	let confirmNotice = $state(false)

	async function submitRegister() {
		errorMessage = ''
		isSubmitting = true
		const result = await signUp.email({
			name,
			email,
			password,
			callbackURL: next
		})

		if (result.error) {
			isSubmitting = false
			errorMessage = result.error.message ?? 'Registration failed'
			return
		}
		// The button stays disabled: the account exists now, so the form can't be sent again.
		confirmNotice = true
	}

	// Sign-up signs the user in but, unlike sign-in, does not redirect on its own.
	async function leaveForm() {
		confirmNotice = false
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(next)
	}
</script>

<svelte:head>
	<title>Create an account · Trivia Battle</title>
	<meta
		name="description"
		content="Create an account to host a live quiz or join your group's next round."
	/>
</svelte:head>

<AuthShell
	headline={['Take your', 'place on', 'the stage']}
	footnote="Host a game or join your group's next round."
>
	<form
		class="authForm"
		onsubmit={(event) => {
			event.preventDefault()
			void submitRegister()
		}}
	>
		<div>
			<h1>Create account</h1>
			<p class="muted">Already registered? <a href={resolve('/login')}>Log in</a></p>
		</div>
		<SocialSignIn google={data.signInMethods.google} callbackURL={next} />
		<label class="layoutStack">
			<span>Name</span>
			<input autocomplete="name" bind:value={name} required />
		</label>
		<label class="layoutStack">
			<span>Email</span>
			<input type="email" autocomplete="email" bind:value={email} required />
		</label>
		<label class="layoutStack">
			<span>Password</span>
			<input
				type="password"
				autocomplete="new-password"
				bind:value={password}
				required
				minlength="8"
			/>
			<span class="muted" style="font-size: 0.875rem">At least 8 characters.</span>
		</label>
		{#if errorMessage}
			<p class="status buttonDanger" role="alert">{errorMessage}</p>
		{/if}
		<LegalLinks mode="agreement" />
		<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
			{confirmNotice ? 'Account created' : isSubmitting ? 'Creating account…' : 'Create account'}
		</button>
	</form>
</AuthShell>

<Modal open={confirmNotice} title="Check your email" onclose={leaveForm}>
	<p>We’ll ask you to verify your email. Open the link we sent to <strong>{email}</strong>.</p>
	<p>If you don’t get it, check your spam folder.</p>
	<button class="buttonPrimary" type="button" onclick={leaveForm}>Got it</button>
</Modal>
