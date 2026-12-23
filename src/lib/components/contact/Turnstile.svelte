<script lang="ts" module>
	type TurnstileApi = {
		render: (element: HTMLElement, options: Record<string, string>) => string
		reset: (id: string) => void
		remove: (id: string) => void
	}

	const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
	let loading: Promise<TurnstileApi> | null = null

	const api = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile

	function loadTurnstile(): Promise<TurnstileApi> {
		return (loading ??= new Promise((resolve, reject) => {
			const script = document.createElement('script')
			script.src = SCRIPT_URL
			script.onload = () => resolve(api()!)
			script.onerror = () => {
				loading = null // let the next visit try again
				script.remove()
				reject(new Error('Turnstile did not load'))
			}
			document.head.appendChild(script)
		}))
	}
</script>

<script lang="ts">
	let { siteKey }: { siteKey: string } = $props()

	let widgetId: string | null = null
	let failed = $state(false)

	/** A token is spent once the form is sent, so ask for a new one. */
	export function reset() {
		if (widgetId) api()?.reset(widgetId)
	}

	function widget(element: HTMLElement) {
		let gone = false
		loadTurnstile()
			.then((turnstile) => {
				if (gone) return
				widgetId = turnstile.render(element, {
					sitekey: siteKey,
					action: 'contact',
					// Match the page rather than the device, and fill the form's width.
					theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
					size: 'flexible'
				})
			})
			.catch(() => (failed = true))
		return () => {
			gone = true
			if (widgetId) api()?.remove(widgetId)
			widgetId = null
		}
	}
</script>

<div {@attach widget}></div>
{#if failed}
	<p class="status buttonDanger" role="alert">
		The spam check didn't load. Reload the page, or turn off anything blocking Cloudflare.
	</p>
{/if}
<noscript><p>Turn on JavaScript to send this form.</p></noscript>
