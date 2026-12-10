<script lang="ts">
	import { resolve } from '$app/paths'
	import { signIn } from '$lib/auth-client'
	import LogoMark from '$lib/components/LogoMark.svelte'

	let email = $state('')
	let password = $state('')
	let errorMessage = $state('')
	let isSubmitting = $state(false)

	async function submitLogin() {
		errorMessage = ''
		isSubmitting = true
		const result = await signIn.email({
			email,
			password,
			callbackURL: '/dashboard'
		})
		isSubmitting = false

		if (result.error) {
			errorMessage = result.error.message ?? 'Login failed'
		}
	}
</script>

<svelte:head>
	<title>Log in · Trivia Battle</title>
</svelte:head>

<div class="authShell">
	<section class="authStage">
		<a class="wordmark" href={resolve('/')}><LogoMark />Trivia<span>Battle</span></a>
		<div class="layoutStack" style="gap: 1.5rem">
			<div class="bulbs" aria-hidden="true">
				<span></span><span></span><span></span><span></span><span></span><span></span><span></span>
			</div>
			<p class="display">The show<br />can't start<br /><span class="accent">without you</span></p>
		</div>
		<p class="muted">Nine categories · 2,000+ questions · live scoring</p>
	</section>

	<section class="authPanel">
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
			<label class="layoutStack">
				<span>Email</span>
				<input type="email" autocomplete="email" bind:value={email} required />
			</label>
			<label class="layoutStack">
				<span>Password</span>
				<input type="password" autocomplete="current-password" bind:value={password} required />
			</label>
			{#if errorMessage}
				<p class="status buttonDanger" role="alert">{errorMessage}</p>
			{/if}
			<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Logging in…' : 'Log in'}
			</button>
		</form>
	</section>
</div>
