<script lang="ts">
	import { enhance } from '$app/forms'
	import type { ActionResult } from '@sveltejs/kit'
	import { untrack } from 'svelte'
	import { MESSAGE_MAX, type ContactTopic } from '$lib/contact'
	import TopicPicker from './TopicPicker.svelte'
	import Turnstile from './Turnstile.svelte'

	type Props = {
		user: { name: string; email: string } | null
		topic: ContactTopic | null
		/** Null when the spam check is off. */
		siteKey: string | null
		/** What came back from a refused send, so nothing typed is lost. */
		form: { message?: string; values?: Record<string, string> } | null
		/** Where to send, when the form isn't on the contact page itself. */
		action?: string
		/** Takes the result in place of the page's usual update. */
		onresult?: (result: ActionResult) => void
	}

	let { user, topic, siteKey, form, action, onresult }: Props = $props()

	let chosen = $state(untrack(() => form?.values?.topic ?? topic ?? ''))
	let sending = $state(false)
	let turnstile = $state<ReturnType<typeof Turnstile> | null>(null)
</script>

<form
	class="contactForm"
	method="POST"
	{action}
	use:enhance={() => {
		sending = true
		return async ({ result, update }) => {
			if (onresult) onresult(result)
			else await update({ reset: false })
			turnstile?.reset()
			sending = false
		}
	}}
>
	<TopicPicker bind:chosen />
	{#if chosen === 'answer'}
		<label class="layoutStack">
			<span>Which question? (optional, but if you don’t tell me I can’t fix it)</span>
			<input name="question" maxlength="500" value={form?.values?.question ?? ''} />
		</label>
	{/if}
	<div class="who">
		<label class="layoutStack">
			<span>Name</span>
			<input
				name="name"
				autocomplete="name"
				maxlength="100"
				value={form?.values?.name ?? user?.name ?? ''}
				required
			/>
		</label>
		{#if !user}
			<label class="layoutStack">
				<span>Email we can reply to</span>
				<input
					type="email"
					name="email"
					autocomplete="email"
					value={form?.values?.email ?? ''}
					required
				/>
			</label>
		{/if}
	</div>
	{#if user}
		<p class="replyTo">Watch this email for your reply: <strong>{user.email}</strong></p>
	{/if}
	<label class="layoutStack">
		<span>Message</span>
		<textarea
			name="message"
			placeholder="What happened, and what did you expect?"
			rows="7"
			minlength="10"
			maxlength={MESSAGE_MAX}
			required>{form?.values?.message ?? ''}</textarea
		>
	</label>
	<label class="trap" aria-hidden="true">
		Leave this empty
		<input name="website" tabindex="-1" autocomplete="off" />
	</label>
	{#if siteKey}
		<Turnstile bind:this={turnstile} {siteKey} />
	{/if}
	{#if form?.message}
		<p class="status buttonDanger" role="alert">{form.message}</p>
	{/if}
	<button class="buttonPrimary send" type="submit" disabled={sending}>
		{sending ? 'Sending…' : 'Send message'}
	</button>
</form>

<style>
	.contactForm {
		display: grid;
		gap: 1.35rem;
	}

	input,
	textarea {
		background: var(--bg);
	}

	textarea {
		resize: vertical;
	}

	.who {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: 1.35rem 0.75rem;
	}

	.replyTo {
		margin: 0;
		padding: 0.85rem 1rem;
		border-left: 3px solid var(--marquee);
		border-radius: var(--radiusSmall);
		background: var(--surfaceRaised);
		color: var(--textSoft);
		overflow-wrap: anywhere;
	}

	.replyTo strong {
		color: var(--text);
	}

	.send {
		min-height: 56px;
		font-size: 1.125rem;
	}

	.trap {
		position: absolute;
		left: -9999px;
	}
</style>
