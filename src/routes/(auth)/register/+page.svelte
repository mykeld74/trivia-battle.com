<script lang="ts">
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import { safeNext } from '$lib/next-url'
	import { resolve } from '$app/paths'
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

	async function submitRegister() {
		errorMessage = ''
		isSubmitting = true
		const result = await signUp.email({
			name,
			email,
			password,
			callbackURL: next
		})
		isSubmitting = false

		if (result.error) {
			errorMessage = result.error.message ?? 'Registration failed'
			return
		}
		// Sign-up signs the user in but, unlike sign-in, does not redirect on its own.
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
			{isSubmitting ? 'Creating account…' : 'Create account'}
		</button>
	</form>
</AuthShell>
