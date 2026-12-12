/**
 * Stops a phone or tablet dimming and locking while `active` is true, so a game doesn't drop
 * because someone was waiting. Call it while a component is being set up. Browsers without the
 * Screen Wake Lock API, or that refuse it (low battery), carry on as normal.
 */
export function keepScreenAwake(active: () => boolean) {
	const wanted = $derived(active())

	$effect(() => {
		if (!wanted || !('wakeLock' in navigator)) return
		if (!window.matchMedia('(pointer: coarse)').matches) return

		let lock: WakeLockSentinel | null = null
		let stopped = false

		// The browser drops the lock whenever the page is hidden, so ask again on return.
		async function request() {
			if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
			try {
				const next = await navigator.wakeLock.request('screen')
				if (stopped) void next.release()
				else lock = next
			} catch {
				// Refused: the screen just times out as usual.
			}
		}

		void request()
		document.addEventListener('visibilitychange', request)
		return () => {
			stopped = true
			document.removeEventListener('visibilitychange', request)
			void lock?.release()
		}
	})
}
