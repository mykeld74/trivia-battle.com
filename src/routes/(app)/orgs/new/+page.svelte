<script lang="ts">
	import { resolve } from '$app/paths'
	import { authClient } from '$lib/auth-client'
	import { goto } from '$app/navigation'
	import { slugify } from '$lib/utils/slugify'

	let name = $state('')
	let slug = $state('')
	let isSlugManuallyEdited = $state(false)
	let errorMessage = $state('')

	async function createOrganization() {
		errorMessage = ''
		const result = await authClient.organization.create({ name, slug })
		if (result.error) {
			errorMessage = result.error.message ?? 'Failed to create organization'
			return
		}
		await goto(resolve('/orgs'))
	}

	$effect(() => {
		if (!isSlugManuallyEdited) {
			slug = slugify(name)
		}
	})
</script>

<section class="page">
	<div class="card layoutStack">
		<h1>Create organization</h1>
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void createOrganization()
			}}
		>
			<label class="layoutStack">
				<span>Name</span>
				<input bind:value={name} required />
			</label>
			<label class="layoutStack">
				<span>Slug</span>
				<input
					bind:value={slug}
					required
					oninput={() => {
						isSlugManuallyEdited = true
					}}
				/>
			</label>
			<button class="buttonPrimary" type="submit">Create organization</button>
		</form>
		{#if errorMessage}
			<p class="status buttonDanger">{errorMessage}</p>
		{/if}
	</div>
</section>
