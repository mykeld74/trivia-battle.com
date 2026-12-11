<script lang="ts">
	import { resolve } from '$app/paths'
	import { onMount } from 'svelte'
	import { authClient } from '$lib/auth-client'
	import { slugify } from '$lib/utils/slugify'

	let organizations = $state<Array<{ id: string; name: string; slug: string }>>([])
	let orgName = $state('')
	let orgSlug = $state('')
	let isSlugManuallyEdited = $state(false)
	let errorMessage = $state('')

	async function loadOrgs() {
		const result = await authClient.organization.list()
		if (!result.error && result.data) {
			organizations = result.data
		}
	}

	async function createOrg() {
		errorMessage = ''
		const result = await authClient.organization.create({
			name: orgName,
			slug: orgSlug
		})
		if (result.error) {
			errorMessage = result.error.message ?? 'Could not create org'
			return
		}
		orgName = ''
		orgSlug = ''
		isSlugManuallyEdited = false
		await loadOrgs()
	}

	onMount(() => {
		void loadOrgs()
	})

	$effect(() => {
		if (!isSlugManuallyEdited) {
			orgSlug = slugify(orgName)
		}
	})
</script>

<svelte:head>
	<title>Your organizations · Trivia Battle</title>
	<meta
		name="description"
		content="Open a group you belong to, or create one and invite people to play."
	/>
</svelte:head>

<section class="page">
	<div class="pageHeader">
		<h1>Your Organizations</h1>
		<p class="muted">Create or open an organization workspace.</p>
	</div>

	{#if errorMessage}
		<p class="status buttonDanger">{errorMessage}</p>
	{/if}

	<div class="layoutGridCards">
		{#each organizations as org (org.id)}
			<a class="card layoutStack" href={resolve('/(app)/orgs/[orgSlug]', { orgSlug: org.slug })}>
				<strong>{org.name}</strong>
				<span class="muted">/{org.slug}</span>
			</a>
		{/each}
	</div>

	<section class="card layoutStack">
		<h2>Create Organization</h2>
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void createOrg()
			}}
		>
			<label class="layoutStack">
				<span>Name</span>
				<input bind:value={orgName} required />
			</label>
			<label class="layoutStack">
				<span>Slug</span>
				<input
					bind:value={orgSlug}
					required
					oninput={() => {
						isSlugManuallyEdited = true
					}}
				/>
			</label>
			<div class="layoutRow">
				<button class="buttonPrimary" type="submit">Create</button>
				<span class="muted">Slug auto-generates from name.</span>
			</div>
		</form>
	</section>
</section>
