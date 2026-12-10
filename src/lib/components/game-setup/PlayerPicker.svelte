<script lang="ts">
	type Member = { id: string; name: string | null; email: string; role: string }

	type Props = {
		members: Member[]
		currentUserId: string
		selected: string[]
		maxOthers: number
	}

	let { members, currentUserId, selected = $bindable(), maxOthers }: Props = $props()

	const others = $derived(members.filter((member) => member.id !== currentUserId))
	const allSelected = $derived(others.length > 0 && others.every((m) => selected.includes(m.id)))

	function toggleAll() {
		selected = allSelected ? [] : others.slice(0, maxOthers).map((member) => member.id)
	}
</script>

<div class="picker">
	<div class="head">
		<p class="muted">You're in automatically. {selected.length + 1} playing.</p>
		{#if others.length > 0}
			<button type="button" class="buttonGhost small" onclick={toggleAll}>
				{allSelected ? 'Clear all' : 'Select everyone'}
			</button>
		{/if}
	</div>

	{#if others.length === 0}
		<p class="muted">Invite people to the group first, from the Members page.</p>
	{:else}
		<div class="grid">
			{#each others as member (member.id)}
				<label class="player" class:on={selected.includes(member.id)}>
					<input
						type="checkbox"
						name="selectedPlayerIds"
						value={member.id}
						bind:group={selected}
						disabled={!selected.includes(member.id) && selected.length >= maxOthers}
					/>
					<span>{member.name ?? member.email}</span>
					{#if member.role !== 'member'}<span class="role">{member.role}</span>{/if}
				</label>
			{/each}
		</div>
	{/if}
</div>

<style>
	.picker {
		display: grid;
		gap: 0.75rem;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.small {
		min-height: 36px;
		padding: 0.35rem 0.8rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 0.5rem;
	}

	.player {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.7rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radiusSmall);
		cursor: pointer;
		font-weight: 600;
	}

	.player.on {
		border-color: var(--marquee);
		background: color-mix(in srgb, var(--marquee) 10%, transparent);
	}

	.role {
		margin-left: auto;
		font-size: 0.7rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}
</style>
