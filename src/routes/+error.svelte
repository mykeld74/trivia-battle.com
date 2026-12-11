<script lang="ts">
	import { resolve } from '$app/paths'
	import { page } from '$app/state'

	const title = $derived(page.status === 404 ? 'Page not found' : 'Something went wrong')
	const description = $derived(
		page.status === 404
			? 'That page is not part of Trivia Battle.'
			: 'Trivia Battle could not load this page.'
	)
</script>

<svelte:head>
	<title>{title} · Trivia Battle</title>
	<meta name="description" content={description} />
</svelte:head>

<section class="page">
	<p class="eyebrow">{page.status}</p>
	<h1 class="display">{title}</h1>
	<p class="muted">{page.error?.message ?? description}</p>
	<p><a href={resolve('/')}>Back to Trivia Battle</a></p>
</section>
