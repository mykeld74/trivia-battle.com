const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** "3 days ago", "yesterday", or "Never" for activity columns. */
export function timeAgo(value: string | null): string {
	if (!value) return 'Never'
	const seconds = (new Date(value).getTime() - Date.now()) / 1000
	const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
		['year', 31536000],
		['month', 2592000],
		['week', 604800],
		['day', 86400],
		['hour', 3600],
		['minute', 60]
	]
	for (const [unit, size] of steps) {
		if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
	}
	return 'Just now'
}
