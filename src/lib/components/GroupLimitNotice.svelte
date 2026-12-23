<script lang="ts">
	import { resolve } from '$app/paths'

	type Props = {
		allowance: { owned: { name: string; slug: string }[]; max: number; plan: string }
	}

	let { allowance }: Props = $props()
</script>

<div class="layoutStack" role="status">
	<p>
		<strong>You own {allowance.owned.length} of {allowance.max} groups.</strong>
		That's the most the {allowance.plan} plan allows at once. To start a new one, delete one of yours
		first. Groups other people own, that you've joined, don't count.
	</p>
	<ul class="layoutStack">
		{#each allowance.owned as group (group.slug)}
			<li>
				<a href={resolve('/(app)/orgs/[orgSlug]/members', { orgSlug: group.slug })}>
					Manage or delete {group.name}
				</a>
			</li>
		{/each}
	</ul>
	<p class="muted">Need more groups? <a href={resolve('/contact')}>Contact us</a>.</p>
</div>
