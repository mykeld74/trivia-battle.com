<script lang="ts">
	import { resolve } from '$app/paths'
	import LegalText from '$lib/components/legal/LegalText.svelte'

	let { data } = $props()
</script>

<svelte:head>
	<title>{data.doc.title} · Trivia Battle</title>
	<meta name="description" content={data.doc.summary} />
</svelte:head>

<main class="legalPage">
	<a class="backLink" href={resolve('/')}>← Trivia Battle</a>
	<LegalText doc={data.doc} />
</main>

<style>
	.legalPage {
		display: grid;
		gap: 2rem;
		max-width: 760px;
		margin-inline: auto;
		padding: clamp(2rem, 6vw, 4rem) 1.5rem 5rem;
	}

	.backLink {
		color: var(--muted);
		font-weight: 700;
		text-decoration: none;
	}

	.backLink:hover {
		color: var(--text);
	}
</style>
