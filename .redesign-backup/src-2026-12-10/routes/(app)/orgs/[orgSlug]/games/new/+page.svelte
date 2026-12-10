<script lang="ts">
	import { enhance } from '$app/forms'
	import { goto } from '$app/navigation'
	let { data, form } = $props()
	let timerSeconds = $state(10)
	let isSubmitting = $state(false)
</script>

<section class="page">
	<div class="pageHeader">
		<h1>Create game for {data.org.name}</h1>
		<p class="muted">Configure the match and choose who will play.</p>
	</div>

	{#if form?.message}
		<p class="status buttonDanger">{form.message}</p>
	{/if}

	<form
		class="card layoutStack"
		method="POST"
		use:enhance={() => {
			isSubmitting = true
			return async ({ result, update }) => {
				if (result.type === 'redirect') {
					await goto(result.location)
					return
				}
				await update()
				isSubmitting = false
			}
		}}
	>
		<label class="layoutStack" for="timerSeconds">
			<span>Timer ({timerSeconds}s)</span>
			<input
				id="timerSeconds"
				type="range"
				name="timerSeconds"
				min="10"
				max="30"
				bind:value={timerSeconds}
			/>
		</label>

		<label class="layoutStack" for="totalQuestions">
			<span>Questions</span>
			<select id="totalQuestions" name="totalQuestions">
				<option value="5">5</option>
				<option value="10" selected>10</option>
				<option value="15">15</option>
				<option value="20">20</option>
			</select>
		</label>

		<label class="layoutStack" for="category">
			<span>Category</span>
			<select id="category" name="category">
				<option value="">Random</option>
				{#each data.categories as category (category)}
					<option value={category}>{category}</option>
				{/each}
			</select>
		</label>

		<label class="layoutStack" for="difficulty">
			<span>Difficulty</span>
			<select id="difficulty" name="difficulty">
				<option value="">Any</option>
				<option value="easy">Easy</option>
				<option value="medium">Medium</option>
				<option value="hard">Hard</option>
			</select>
		</label>

		<h2>Select players (host included automatically)</h2>
		{#if data.members.length <= 1}
			<p class="muted">Invite teammates to your organization first.</p>
		{:else}
			<div class="layoutGridCards">
				{#each data.members as member (member.id)}
					{#if member.id !== data.currentUserId}
						<label class="card layoutRow">
							<input type="checkbox" name="selectedPlayerIds" value={member.id} />
							<span>{member.name ?? member.email}</span>
						</label>
					{/if}
				{/each}
			</div>
		{/if}

		<button class="buttonPrimary" type="submit" disabled={isSubmitting}>
			{isSubmitting ? 'Creating...' : 'Create game'}
		</button>
	</form>
</section>
