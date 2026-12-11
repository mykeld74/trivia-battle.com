<script lang="ts">
	import { applyAction, deserialize } from '$app/forms'
	import { invalidateAll } from '$app/navigation'
	import { squareThumbnail } from '$lib/images'

	type Props = { image: string | null | undefined; initials: string; canUpload: boolean }
	let { image, initials, canUpload }: Props = $props()

	let busy = $state(false)
	let message = $state('')

	async function send(action: 'uploadPhoto' | 'removePhoto', body = new FormData()) {
		busy = true
		message = ''
		try {
			// The same request use:enhance sends, so SvelteKit answers with JSON.
			const response = await fetch(`?/${action}`, {
				method: 'POST',
				body,
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' }
			})
			const result = deserialize(await response.text())
			if (result.type === 'failure') message = String(result.data?.message ?? 'That did not work.')
			else if (result.type === 'success') await invalidateAll()
			else await applyAction(result)
		} catch {
			message = 'Upload failed. Check your connection and try again.'
		} finally {
			busy = false
		}
	}

	async function upload(event: Event) {
		const input = event.currentTarget as HTMLInputElement
		const file = input.files?.[0]
		if (!file) return
		try {
			const thumbnail = await squareThumbnail(file)
			const body = new FormData()
			const extension = thumbnail.type === 'image/webp' ? 'webp' : 'jpg'
			body.set('photo', new File([thumbnail], `photo.${extension}`, { type: thumbnail.type }))
			await send('uploadPhoto', body)
		} catch (cause) {
			message = cause instanceof Error ? cause.message : "Couldn't read that picture."
		}
		input.value = ''
	}
</script>

<section class="card photoSection" aria-labelledby="photoHeading">
	{#if image}
		<img src={image} alt="Your profile" width="112" height="112" />
	{:else}
		<span class="placeholder" aria-hidden="true">{initials}</span>
	{/if}
	<div class="layoutStack">
		<h2 id="photoHeading">Profile picture</h2>
		{#if canUpload}
			<p class="muted">Square pictures work best. We crop and shrink it for you.</p>
			<div class="layoutRow">
				<label class="buttonGhost" aria-disabled={busy}>
					{busy ? 'Saving…' : image ? 'Change picture' : 'Upload picture'}
					<input type="file" accept="image/*" onchange={upload} disabled={busy} />
				</label>
				{#if image}
					<button
						class="buttonGhost"
						type="button"
						onclick={() => send('removePhoto')}
						disabled={busy}>Remove</button
					>
				{/if}
			</div>
		{:else}
			<p class="muted">Picture uploads aren't switched on yet.</p>
		{/if}
		{#if message}<p class="status buttonDanger" role="alert">{message}</p>{/if}
	</div>
</section>

<style>
	.photoSection {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 1.5rem;
	}
	img,
	.placeholder {
		width: 112px;
		height: 112px;
		border-radius: 50%;
		object-fit: cover;
	}
	.placeholder {
		display: grid;
		place-items: center;
		background: var(--marquee);
		color: var(--onAccent);
		font-family: var(--fontDisplay);
		font-size: 2.5rem;
	}
	input[type='file'] {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	label.buttonGhost {
		position: relative;
		cursor: pointer;
	}
	label.buttonGhost:focus-within {
		outline: 2px solid var(--marquee);
		outline-offset: 2px;
	}
</style>
