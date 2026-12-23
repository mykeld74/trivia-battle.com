<script lang="ts">
	import { resolve } from '$app/paths'
	import ContactForm from '$lib/components/contact/ContactForm.svelte'
	import AppHeader from '$lib/components/nav/AppHeader.svelte'

	let { data, form } = $props()
</script>

<svelte:head>
	<title>Contact us · Trivia Battle</title>
	<meta
		name="description"
		content="Report a wrong answer, a problem with Trivia Battle or anything else."
	/>
</svelte:head>

{#if data.user}
	<AppHeader user={data.user} />
{/if}

<main class="contactPage">
	{#if !data.user}
		<a class="backLink" href={resolve('/')}>← Trivia Battle</a>
	{/if}

	<section class="intro">
		<div class="eyebrowRow">
			<div class="bulbs" aria-hidden="true">
				<span></span><span></span><span></span><span></span><span></span>
			</div>
			<span class="eyebrow eyebrowAccent">We’re listening</span>
		</div>
		<h1 class="display">Contact<br /><span class="accent">us</span></h1>
		<p class="lede">Spotted a wrong answer or hit a problem? Tell us and we’ll look into it.</p>
	</section>

	<section class="card" aria-label="Contact form">
		{#if form?.sent}
			<h2>Got it</h2>
			<p class="status statusSuccess" role="status">Thanks, your message is on its way.</p>
			<a class="buttonGhost" href={resolve('/contact')} data-sveltekit-reload>
				Send another message
			</a>
		{:else}
			<ContactForm user={data.user} topic={data.topic} siteKey={data.siteKey} {form} />
		{/if}
	</section>
</main>

<style>
	.contactPage {
		display: grid;
		grid-template-columns: minmax(0, 4fr) minmax(0, 6fr);
		grid-template-rows: auto 1fr;
		gap: 2rem clamp(2rem, 5vw, 4rem);
		align-items: start;
		max-width: 1120px;
		margin-inline: auto;
		padding: clamp(1.5rem, 5vw, 3.5rem) 1.25rem 4rem;
	}

	.backLink {
		grid-column: 1 / -1;
		justify-self: start;
		color: var(--muted);
		font-weight: 700;
	}

	.backLink:hover {
		color: var(--text);
	}

	.intro {
		display: grid;
		gap: 1.5rem;
	}

	.eyebrowRow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.9rem;
	}

	h1 {
		font-size: clamp(3.5rem, 9vw, 6.5rem);
	}

	.lede {
		max-width: 26rem;
		font-size: 1.125rem;
		color: var(--textSoft);
	}

	.card {
		display: grid;
		gap: 1.25rem;
		padding: clamp(1.25rem, 3vw, 2rem);
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--surface);
	}

	@media (max-width: 820px) {
		.contactPage {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
