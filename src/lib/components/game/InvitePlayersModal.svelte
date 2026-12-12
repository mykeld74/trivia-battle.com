<script lang="ts">
	import { enhance } from '$app/forms'
	import { invalidate } from '$app/navigation'
	import Modal from '$lib/components/Modal.svelte'

	type Candidate = { userId: string; name: string; online: boolean; invite: string | null }
	type Props = { open: boolean; candidates: Candidate[]; inGameIds: string[]; onclose: () => void }
	let { open, candidates, inGameIds, onclose }: Props = $props()

	let sent = $state<number | null>(null)
	let problem = $state('')

	// Who is signed in changes while this is open, so keep the list fresh.
	$effect(() => {
		if (!open) return
		const timer = setInterval(() => void invalidate('app:game-members'), 5000)
		return () => clearInterval(timer)
	})

	function stateOf(person: Candidate): { label: string; canInvite: boolean } {
		if (inGameIds.includes(person.userId)) return { label: 'In the game', canInvite: false }
		if (person.invite === 'pending') return { label: 'Invited', canInvite: false }
		if (!person.online) return { label: 'Not signed in', canInvite: false }
		return {
			label: person.invite === 'declined' ? 'Declined earlier' : 'Signed in',
			canInvite: true
		}
	}
</script>

<Modal {open} title="Invite players" {onclose}>
	<form
		method="POST"
		action="?/invite"
		class="layoutStack"
		use:enhance={() =>
			async ({ result, update }) => {
				sent = result.type === 'success' ? Number(result.data?.invited ?? 0) : null
				problem = result.type === 'failure' ? String(result.data?.message ?? '') : ''
				await update({ reset: true })
			}}
	>
		<p class="muted">
			Only people who are signed in right now can be invited. They get a prompt and join with one
			tap.
		</p>
		<ul class="layoutStack">
			{#each candidates as person (person.userId)}
				{@const info = stateOf(person)}
				<li class="layoutRow">
					<label class="layoutRow">
						<input type="checkbox" name="userId" value={person.userId} disabled={!info.canInvite} />
						<span>{person.name}</span>
					</label>
					<span class={['status', { statusSuccess: info.canInvite }]}>{info.label}</span>
				</li>
			{:else}
				<li class="muted">Nobody else is in this group yet.</li>
			{/each}
		</ul>
		{#if sent}<p class="status statusSuccess" role="status">Invited {sent}.</p>{/if}
		{#if problem}<p class="status buttonDanger" role="alert">{problem}</p>{/if}
		<button class="buttonPrimary" type="submit">Send invites</button>
	</form>
</Modal>
