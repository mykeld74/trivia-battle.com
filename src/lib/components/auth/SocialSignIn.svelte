<script lang="ts">
	import { authClient } from '$lib/auth-client'

	type Props = { google: boolean; callbackURL?: string }

	let { google, callbackURL = '/dashboard' }: Props = $props()
	let pending = $state(false)
	let errorMessage = $state('')

	async function continueWithGoogle() {
		pending = true
		errorMessage = ''
		// On success the browser leaves for Google's sign-in page.
		const result = await authClient.signIn.social({ provider: 'google', callbackURL })
		if (result.error) {
			errorMessage = result.error.message ?? "Couldn't start Google sign-in"
			pending = false
		}
	}
</script>

{#if google}
	<div class="socialSignIn">
		<button type="button" onclick={continueWithGoogle} disabled={pending}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
					fill="#4285F4"
				/>
				<path
					d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
					fill="#34A853"
				/>
				<path d="M6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9L6.4 14Z" fill="#FBBC05" />
				<path
					d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5L6.4 10C7.2 7.8 9.4 6 12 6Z"
					fill="#EA4335"
				/>
			</svg>
			{pending ? 'Opening Google…' : 'Continue with Google'}
		</button>
		{#if errorMessage}<p class="status buttonDanger" role="alert">{errorMessage}</p>{/if}
		<p class="divider"><span>or use email</span></p>
	</div>
{/if}

<style>
	.socialSignIn {
		display: grid;
		gap: 0.75rem;
	}
	button {
		display: inline-grid;
		grid-auto-flow: column;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
	}
	svg {
		width: 1.15rem;
		height: 1.15rem;
	}
	.divider {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.75rem;
		color: var(--muted);
		font-size: 0.85rem;
	}
	.divider::before,
	.divider::after {
		content: '';
		border-top: 1px solid var(--line);
	}
</style>
