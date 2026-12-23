<script lang="ts">
	import { resolve } from '$app/paths'
	import { onMount } from 'svelte'
	import { enhance } from '$app/forms'
	import { authClient } from '$lib/auth-client'
	import GroupLimitNotice from '$lib/components/GroupLimitNotice.svelte'

	let organizations = $state<Array<{ id: string; name: string; slug: string }>>([])
	let { data, form } = $props()

	async function loadOrgs() {
		const result = await authClient.organization.list()
		if (!result.error && result.data) {
			organizations = result.data
		}
	}

	onMount(() => {
		void loadOrgs()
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
		{#if data.allowance.full}
			<GroupLimitNotice allowance={data.allowance} />
		{:else}
			<p class="muted">
				You own {data.allowance.owned.length} of {data.allowance.max} groups on the {data.allowance
					.plan} plan.
			</p>
			<form
				method="POST"
				action="?/create"
				class="layoutStack"
				use:enhance={() =>
					async ({ result, update }) => {
						await update()
						if (result.type === 'success') await loadOrgs()
					}}
			>
				<label class="layoutStack">
					<span>Name</span>
					<input name="name" required maxlength="80" />
				</label>
				<div class="layoutRow">
					<button class="buttonPrimary" type="submit">Create</button>
					<span class="muted">The short link is made from the name.</span>
				</div>
			</form>
		{/if}
		{#if form?.message}
			<p class="status buttonDanger">{form.message}</p>
		{/if}
	</section>
</section>
