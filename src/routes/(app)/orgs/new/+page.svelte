<script lang="ts">
	import { enhance } from '$app/forms'
	import GroupLimitNotice from '$lib/components/GroupLimitNotice.svelte'

	let { data, form } = $props()
</script>

<svelte:head>
	<title>Create organization · Trivia Battle</title>
	<meta name="description" content="Name a new group. Its short link is made for you." />
</svelte:head>

<section class="page">
	<div class="card layoutStack">
		<h1>Create organization</h1>
		{#if data.allowance.full}
			<GroupLimitNotice allowance={data.allowance} />
		{:else}
			<form method="POST" class="layoutStack" use:enhance>
				<label class="layoutStack">
					<span>Name</span>
					<input name="name" required maxlength="80" />
				</label>
				<button class="buttonPrimary" type="submit">Create organization</button>
			</form>
		{/if}
		{#if form?.message}
			<p class="status buttonDanger">{form.message}</p>
		{/if}
	</div>
</section>
