<script lang="ts">
	import { goto } from '$app/navigation'
	import { resolve } from '$app/paths'
	import LegalLinks from '$lib/components/legal/LegalLinks.svelte'
	import { signUp } from '$lib/auth-client'
	import LogoMark from '$lib/components/LogoMark.svelte'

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
			callbackURL: '/dashboard'
		})
		isSubmitting = false

		if (result.error) {
			errorMessage = result.error.message ?? 'Registration failed'
			return
		}
		// Sign-up signs the user in but, unlike sign-in, does not redirect on its own.
		await goto(resolve('/dashboard'))
	}
</script>

<svelte:head>
	<title>Create an account · Trivia Battle</title>
</svelte:head>

<div class="authShell">
	<section class="authStage">
		<a class="wordmark" href={resolve('/')}><LogoMark />Trivia<span>Battle</span></a>
		<div class="layoutStack" style="gap: 1.5rem">
			<div class="bulbs" aria-hidden="true">
				<span></span><span></span><span></span><span></span><span></span><span></span><span></span>
			</div>
			<p class="display">Take your<br />place on<br /><span class="accent">the stage</span></p>
		</div>
		<p class="muted">Host a game or join your group's next round.</p>
	</section>

	<section class="authPanel">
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
	</section>
</div>
