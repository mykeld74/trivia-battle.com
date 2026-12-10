<script lang="ts">
	import { signIn } from '$lib/auth-client'

	let email = $state('')
	let password = $state('')
	let errorMessage = $state('')

	async function submitLogin() {
		errorMessage = ''
		const result = await signIn.email({
			email,
			password,
			callbackURL: '/dashboard'
		})

		if (result.error) {
			errorMessage = result.error.message ?? 'Login failed'
		}
	}
</script>

<section class="authWrap">
	<div class="card authCard layoutStack">
		<div class="pageHeader">
			<h1>Login</h1>
			<p class="muted">Sign in to manage organizations and play trivia.</p>
		</div>
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void submitLogin()
			}}
		>
			<label class="layoutStack">
				<span>Email</span>
				<input type="email" bind:value={email} required />
			</label>
			<label class="layoutStack">
				<span>Password</span>
				<input type="password" bind:value={password} required />
			</label>
			<button class="buttonPrimary" type="submit">Sign in</button>
		</form>
		{#if errorMessage}
			<p class="status buttonDanger">{errorMessage}</p>
		{/if}
		<p class="muted">New here? <a href="/register">Create account</a></p>
	</div>
</section>
