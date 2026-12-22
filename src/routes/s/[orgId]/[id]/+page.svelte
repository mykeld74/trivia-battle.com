<script lang="ts">
	import { resolve } from '$app/paths'

	let { data } = $props()

	const description = 'See the scoreboard, then start your own trivia night on Trivia Battle.'
</script>

<svelte:head>
	<title>{data.title} · Trivia Battle</title>
	<meta name="description" content={description} />
	<meta name="robots" content="noindex" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Trivia Battle" />
	<meta property="og:title" content={data.title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={data.imageUrl} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={data.title} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content={data.imageUrl} />
</svelte:head>

<main class="sharePage">
	<h1 class="display">{data.title}</h1>
	<img src={data.imageUrl} alt="Scoreboard: {data.title}" width="1200" height="630" />
	<div class="actions">
		<a class="buttonPrimary" href={resolve('/')}>Play Trivia Battle</a>
		{#if data.canRemove}
			<form
				method="POST"
				action="?/remove"
				onsubmit={(event) => {
					if (!confirm('Remove this public link for everyone?')) event.preventDefault()
				}}
			>
				<button class="buttonGhost" type="submit">Remove this link</button>
			</form>
		{/if}
	</div>
</main>

<style>
	.sharePage {
		max-width: 960px;
		margin: 0 auto;
		padding: clamp(1.25rem, 4vw, 3rem);
		display: grid;
		gap: 1.5rem;
	}

	h1 {
		font-size: clamp(2rem, 6vw, 3.5rem);
		overflow-wrap: anywhere;
	}

	img {
		width: 100%;
		height: auto;
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
</style>
