<script lang="ts">
	import { onMount } from 'svelte'
	import { authClient } from '$lib/auth-client'

	type MemberRow = {
		id: string
		userId: string
		role: string
		user?: { id: string; name?: string | null; email?: string | null }
	}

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

	let { data } = $props()

	let members = $state<MemberRow[]>([])
	let invitations = $state<InvitationRow[]>([])
	let inviteEmail = $state('')
	let domainInput = $state('')
	let autoApproveEnabled = $state(false)
	let autoApproveDomains = $state<string[]>([])
	let errorMessage = $state('')

	const adminRoles = new Set(['owner', 'admin'])
	const canAdmin = $derived(adminRoles.has(data.currentUserRole))
	const isOwner = $derived(data.currentUserRole === 'owner')

	function getEmailDomain(email: string): string {
		const parts = email.toLowerCase().split('@')
		return parts.length === 2 ? parts[1] : ''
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
		autoApproveDomains = domainInput
			.split(',')
			.map((domain) => domain.trim().toLowerCase())
			.filter(Boolean)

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

	async function autoApprovePendingRequests() {
		if (!autoApproveEnabled || autoApproveDomains.length === 0) return

		const matchingInvitations = invitations.filter((invite) =>
			autoApproveDomains.includes(getEmailDomain(invite.email))
		)
		if (matchingInvitations.length === 0) return

		for (const invite of matchingInvitations) {
			await authClient.organization.acceptInvitation({ invitationId: invite.id })
		}
		await loadMembers()
	}

	async function loadMembers() {
		const membersResult = await authClient.organization.listMembers({
			query: { organizationId: data.org.id }
		})
		if (!membersResult.error && membersResult.data) {
			members = membersResult.data.members as unknown as MemberRow[]
		}

		const invitationsResult = await authClient.organization.listInvitations({
			query: { organizationId: data.org.id }
		})
		if (!invitationsResult.error && invitationsResult.data) {
			const all = invitationsResult.data as unknown as InvitationRow[]
			invitations = all.filter((row) => row.status === 'pending')
		}

		await autoApprovePendingRequests()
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
		await loadMembers()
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
		parseMetadata()
		void loadMembers()
	})
</script>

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
		<ul class="layoutStack">
			{#each members as member (member.id)}
				<li class="layoutRow">
					<strong>{member.user?.name ?? member.user?.email ?? member.userId}</strong>
					<span class="status" class:statusSuccess={member.role !== 'member'}>
						{roleLabels[member.role] ?? member.role}
					</span>
					{#if isOwner && member.role !== 'owner'}
						{#if member.role === 'admin'}
							<button class="buttonGhost" onclick={() => void setAdmin(member.id, false)}>
								Remove admin
							</button>
						{:else}
							<button class="buttonPrimary" onclick={() => void setAdmin(member.id, true)}>
								Make admin
							</button>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	</section>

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
		<form
			class="layoutRow"
			onsubmit={(event) => {
				event.preventDefault()
				void sendInvite()
			}}
		>
			<input type="email" bind:value={inviteEmail} placeholder="teammate@example.com" required />
			<button class="buttonPrimary" type="submit" disabled={!canAdmin}>Invite</button>
		</form>
		{#if errorMessage}
			<p class="status buttonDanger">{errorMessage}</p>
		{/if}
	</section>

	<section class="card dashboardCard layoutStack">
		<h2>Domain auto-approval</h2>
		<p class="muted">Owner can set domains that are auto-approved for pending requests.</p>
		<form
			class="layoutStack"
			onsubmit={(event) => {
				event.preventDefault()
				void saveDomainSettings()
			}}
		>
			<label class="layoutRow">
				<input type="checkbox" bind:checked={autoApproveEnabled} disabled={!isOwner} />
				<span>Enable auto-approval by domain</span>
			</label>
			<label class="layoutStack">
				<span>Domains (comma separated)</span>
				<input bind:value={domainInput} placeholder="example.com, school.edu" disabled={!isOwner} />
			</label>
			<button class="buttonPrimary" type="submit" disabled={!isOwner}>
				Save domain settings
			</button>
		</form>
	</section>
</section>
