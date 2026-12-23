<script lang="ts">
	import { onMount } from 'svelte'
	import { enhance } from '$app/forms'
	import { invalidateAll } from '$app/navigation'
	import { resolve } from '$app/paths'
	import { authClient } from '$lib/auth-client'
	import DeleteGroup from '$lib/components/DeleteGroup.svelte'
	import { isPublicMailDomain, parseDomains } from '$lib/email-domains'

	type InvitationRow = {
		id: string
		email: string
		role?: string | null
		status: string
	}

	type OrgMetadata = {
		autoApproveEnabled?: boolean
		autoApproveDomains?: string[]
	}

	let { data, form } = $props()

	let invitations = $state<InvitationRow[]>([])
	let inviteEmail = $state('')
	let domainInput = $state('')
	let autoApproveEnabled = $state(false)
	let autoApproveDomains = $state<string[]>([])
	let errorMessage = $state('')

	const members = $derived(data.members)
	const adminRoles = new Set(['owner', 'admin'])
	const canAdmin = $derived(adminRoles.has(data.currentUserRole))
	const isOwner = $derived(data.currentUserRole === 'owner')
	const groupFull = $derived(data.members.length >= data.memberLimit)
	const adminSeats = $derived(data.members.filter((row) => adminRoles.has(row.role)).length)
	const adminsFull = $derived(adminSeats >= data.adminLimit)

	// Owners can't be touched, only the owner manages admins, and nobody manages themselves.
	function canManageMember(row: { userId: string; role: string }): boolean {
		if (!canAdmin || row.role === 'owner' || row.userId === data.currentUserId) return false
		return row.role !== 'admin' || isOwner
	}

	function parseMetadata() {
		try {
			if (!data.org.metadata) return
			const raw = data.org.metadata
			const parsed: OrgMetadata =
				typeof raw === 'string' ? (JSON.parse(raw) as OrgMetadata) : (raw as OrgMetadata)
			autoApproveEnabled = parsed.autoApproveEnabled ?? false
			autoApproveDomains = parsed.autoApproveDomains ?? []
			domainInput = autoApproveDomains.join(', ')
		} catch {
			autoApproveEnabled = false
			autoApproveDomains = []
		}
	}

	async function saveDomainSettings() {
		if (!isOwner) return
		errorMessage = ''
		autoApproveDomains = parseDomains(domainInput)
		const publicDomain = autoApproveDomains.find(isPublicMailDomain)
		if (publicDomain) {
			errorMessage = `${publicDomain} is open to anyone, so it can't be used to join automatically.`
			return
		}
		domainInput = autoApproveDomains.join(', ')

		const result = await authClient.organization.update({
			data: {
				metadata: {
					autoApproveEnabled,
					autoApproveDomains
				}
			}
		})
		if (result.error) {
			errorMessage = result.error.message ?? 'Could not save domain settings'
		}
	}

	async function loadMembers() {
		const invitationsResult = await authClient.organization.listInvitations({
			query: { organizationId: data.org.id }
		})
		if (!invitationsResult.error && invitationsResult.data) {
			const all = invitationsResult.data as unknown as InvitationRow[]
			const memberEmails = new Set(data.members.map((row) => row.email.toLowerCase()))
			invitations = all.filter(
				(row) => row.status === 'pending' && !memberEmails.has(row.email.toLowerCase())
			)
		}
	}

	async function approveMembership(invitationId: string) {
		await authClient.organization.acceptInvitation({ invitationId })
		await loadMembers()
	}

	async function rejectMembership(invitationId: string) {
		await authClient.organization.rejectInvitation({ invitationId })
		await loadMembers()
	}

	async function sendInvite() {
		errorMessage = ''
		const result = await authClient.organization.inviteMember({
			organizationId: data.org.id,
			email: inviteEmail,
			role: 'member'
		})
		if (result.error) {
			errorMessage = result.error.message ?? 'Invite failed'
			return
		}
		inviteEmail = ''
		await invalidateAll()
	}

	const roleLabels: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Player' }

	async function setAdmin(memberId: string, makeAdmin: boolean) {
		if (!isOwner) return
		errorMessage = ''
		const result = await authClient.organization.updateMemberRole({
			memberId,
			role: makeAdmin ? 'admin' : 'member'
		})
		if (result.error) {
			errorMessage = result.error.message ?? 'Could not update role'
			return
		}
		await loadMembers()
	}

	onMount(() => {
		// Pending requests and domain settings belong to owners and admins only.
		if (!canAdmin) return
		parseMetadata()
		void loadMembers()
	})
</script>

<svelte:head>
	<title>Members · {data.org.name} · Trivia Battle</title>
	<meta
		name="description"
		content="Invite players, approve requests, and manage roles in {data.org.name}."
	/>
</svelte:head>

<section class="page">
	<div class="pageHeader">
		<h1>{data.org.name} members</h1>
		<p class="muted">Manage members, approvals, and organization policies.</p>
	</div>

	<section class="card dashboardCard layoutStack">
		<h2>Active members</h2>
		{#if isOwner}
			<p class="muted">
				Make someone an admin so they can run things when you can't be there. Admins can take over
				hosting a game when the host isn't in the lobby, reset scores and manage seasons on the
				scoreboard, and approve or invite players. Only you can add or remove admins.
			</p>
		{/if}
		{#if isOwner && adminsFull}
			<p class="muted">
				All {data.adminLimit} admin places on the {data.plan} plan are used, including yours. Remove an
				admin to make someone else one.
			</p>
		{/if}
		<ul class="layoutStack">
			{#each members as member (member.id)}
				<li class="layoutRow">
					<strong>{member.name ?? member.email}</strong>
					<span class="status" class:statusSuccess={member.role !== 'member'}>
						{roleLabels[member.role] ?? member.role}
					</span>
					{#if member.suspended}<span class="status buttonDanger">Suspended</span>{/if}
					{#if isOwner && member.role !== 'owner'}
						{#if member.role === 'admin'}
							<button class="buttonGhost" onclick={() => void setAdmin(member.id, false)}>
								Remove admin
							</button>
						{:else}
							<button
								class="buttonPrimary"
								disabled={adminsFull}
								title={adminsFull ? `Up to ${data.adminLimit} admins, including you` : undefined}
								onclick={() => void setAdmin(member.id, true)}
							>
								Make admin
							</button>
						{/if}
					{/if}
					{#if canManageMember(member)}
						<form method="POST" use:enhance class="layoutRow">
							<input type="hidden" name="memberId" value={member.id} />
							{#if member.suspended}
								<button class="buttonGhost" formaction="?/unsuspend">Restore access</button>
							{:else}
								<button
									class="buttonGhost"
									formaction="?/suspend"
									onclick={(event) => {
										if (!confirm(`Suspend ${member.name ?? member.email} from this group?`)) {
											event.preventDefault()
										}
									}}
								>
									Suspend
								</button>
							{/if}
							<button
								class="buttonDanger"
								formaction="?/remove"
								onclick={(event) => {
									if (!confirm(`Remove ${member.name ?? member.email} from this group?`)) {
										event.preventDefault()
									}
								}}
							>
								Remove
							</button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	{#if canAdmin}
		<section class="card dashboardCard layoutStack">
			<h2>Pending requests</h2>
			{#if invitations.length === 0}
				<p class="muted">No pending requests.</p>
			{:else}
				<ul class="layoutStack">
					{#each invitations as invite (invite.id)}
						<li class="layoutRow">
							<span>{invite.email}</span>
							{#if canAdmin}
								<button class="buttonPrimary" onclick={() => void approveMembership(invite.id)}>
									Approve
								</button>
								<button class="buttonDanger" onclick={() => void rejectMembership(invite.id)}>
									Reject
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card dashboardCard layoutStack">
			<h2>Invite by email</h2>
			<p class="muted">
				{data.members.length} of {data.memberLimit} places filled. {adminSeats} of {data.adminLimit}
				admin places used.
			</p>
			{#if groupFull}
				<p class="status buttonDanger" role="status">This group is full.</p>
				<p>
					The {data.plan} plan allows {data.memberLimit} people in a group. Remove someone to make room,
					or <a href={resolve('/contact')}>contact us</a> if you need more.
				</p>
			{/if}
			<form
				class="layoutRow"
				onsubmit={(event) => {
					event.preventDefault()
					void sendInvite()
				}}
			>
				<input
					type="email"
					bind:value={inviteEmail}
					placeholder="teammate@example.com"
					required
					disabled={groupFull}
				/>
				<button class="buttonPrimary" type="submit" disabled={!canAdmin || groupFull}>Invite</button
				>
			</form>
			{#if errorMessage}
				<p class="status buttonDanger">{errorMessage}</p>
			{/if}
			{#if form?.message}
				<p class="status buttonDanger">{form.message}</p>
			{/if}
		</section>

		<section class="card dashboardCard layoutStack">
			<h2>Join automatically by email domain</h2>
			<p class="muted">
				Anyone who signs up with a confirmed email at one of these domains is added to this group as
				a player. Free mail domains such as gmail.com can't be used.
			</p>
			<form
				class="layoutStack"
				onsubmit={(event) => {
					event.preventDefault()
					void saveDomainSettings()
				}}
			>
				<label class="layoutRow">
					<input type="checkbox" bind:checked={autoApproveEnabled} disabled={!isOwner} />
					<span>Add people with these domains automatically</span>
				</label>
				<label class="layoutStack">
					<span>Domains (comma separated)</span>
					<input
						bind:value={domainInput}
						placeholder="example.com, school.edu"
						disabled={!isOwner}
					/>
				</label>
				<button class="buttonPrimary" type="submit" disabled={!isOwner}>
					Save domain settings
				</button>
			</form>
		</section>
	{/if}

	{#if isOwner}
		<DeleteGroup name={data.org.name} message={form?.deleteMessage} />
	{/if}
</section>
