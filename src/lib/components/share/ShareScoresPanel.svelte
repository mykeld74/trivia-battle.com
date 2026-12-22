<script lang="ts">
	import { resolve } from '$app/paths'
	import { page } from '$app/state'
	import PostButtons from './PostButtons.svelte'
	import ScoreImage from './ScoreImage.svelte'
	import { headline, redactEmails, type Scoreboard } from '$lib/share-scores'

	let { scoreboard, orgSlug }: { scoreboard: Scoreboard; orgSlug: string } = $props()

	// Editable: the player has the last word on what gets posted. The picture shows the scores.
	let draft = $derived(`${headline(scoreboard)}\nThink you can beat us?`)
	const text = $derived(redactEmails(draft.trim()))
	let image = $state<Blob | null>(null)
	let preview = $state('')
	let link = $state('')
	let busy = $state(false)
	let notice = $state('')

	const file = $derived(image && new File([image], 'trivia-scores.png', { type: 'image/png' }))
	// Phones and some browsers can hand the picture itself to another app.
	const canShareImage = $derived(!!file && !!navigator.canShare?.({ files: [file] }))

	async function publish() {
		busy = true
		notice = ''
		try {
			const response = await fetch(resolve('/api/share/[orgSlug]', { orgSlug }), {
				method: 'POST',
				headers: { 'content-type': 'image/png' },
				body: image
			})
			const result = (await response.json()) as { path?: string; message?: string }
			if (!response.ok || !result.path) throw new Error(result.message)
			link = `${page.url.origin}${result.path}`
		} catch (error) {
			notice = (error as Error).message || 'Couldn’t create the post. Try again.'
		} finally {
			busy = false
		}
	}

	async function shareImage() {
		try {
			// Some apps drop a separate address when there's a file, so it goes in the text.
			await navigator.share({ files: [file!], text: `${text}\n${link || page.url.origin}` })
		} catch (error) {
			if ((error as Error).name !== 'AbortError') notice = 'Couldn’t share the picture.'
		}
	}
</script>

<ScoreImage
	{scoreboard}
	ondraw={(blob, url) => {
		image = blob
		preview = url
	}}
/>

<label class="message">
	<span class="muted">Your post (edit it however you like)</span>
	<textarea rows="3" bind:value={draft}></textarea>
</label>

{#if link}
	<PostButtons {text} {link} onnotice={(message) => (notice = message)} />
{/if}

<div class="actions">
	{#if !link}
		<button type="button" class="buttonPrimary" disabled={!image || busy} onclick={publish}>
			{busy ? 'Creating…' : 'Create social post'}
		</button>
	{/if}
	{#if canShareImage}
		<button type="button" class="buttonGhost" onclick={shareImage}>Share image…</button>
	{/if}
	{#if preview}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a local file -->
		<a class="buttonGhost" href={preview} download="trivia-scores.png">Download image</a>
	{/if}
	{#if link}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the link just published -->
		<a class="buttonGhost" href={link} target="_blank" rel="noopener">Open your link</a>
	{/if}
</div>

<p class="muted note">
	{link
		? 'Your post links here, and apps show the picture with it. Open your link to remove it.'
		: 'Creating a post puts this picture, player names included, at a public link anyone can open.'}
</p>
<p class="note" role="status">{notice}</p>

<style>
	.message {
		display: grid;
		gap: 0.35rem;
	}

	textarea {
		resize: vertical;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.note {
		margin: 0;
	}
</style>
