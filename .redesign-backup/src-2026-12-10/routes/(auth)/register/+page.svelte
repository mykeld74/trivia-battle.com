<script lang="ts">
	import { signUp } from '$lib/auth-client'

	let name = $state('')
	let email = $state('')
	let password = $state('')
	let errorMessage = $state('')

	async function submitRegister() {
		errorMessage = ''
		const result = await signUp.email({
			name,
			email,
			password,
			callbackURL: '/dashboard'
		})

		if (result.error) {
			errorMessage = result.error.message ?? 'Registration failed'
		}
	}
</script>

<section class="authWrap">
	<div class="card authCard layoutStack">
		<div class="pageHeader">
			<h1>Register</h1>
			<p class="muted">Create your account to host or join trivia games.</p>
		</div>
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void submitRegister()
			}}
		>
			<label class="layoutStack">
				<span>Name</span>
				<input bind:value={name} required />
			</label>
			<label class="layoutStack">
				<span>Email</span>
				<input type="email" bind:value={email} required />
			</label>
			<label class="layoutStack">
				<span>Password</span>
				<input type="password" bind:value={password} required minlength="8" />
			</label>
			<button class="buttonPrimary" type="submit">Create account</button>
		</form>
		{#if errorMessage}
			<p class="status buttonDanger">{errorMessage}</p>
		{/if}
		<p class="muted">Already registered? <a href="/login">Login</a></p>
	</div>
</section>
