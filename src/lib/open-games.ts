export type OpenGame = {
	gameId: string
	orgSlug: string
	orgName: string
	status: string
	hostName: string
	/** Set when someone invited this person and they haven't answered yet. */
	invitedBy: string | null
}
