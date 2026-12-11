# Trivia Battle game server

A Cloudflare Worker that runs every live game. Each game is one Durable Object (`TriviaGame`)
built with [PartyServer](https://github.com/cloudflare/partykit/tree/main/packages/partyserver).
The browser connects with `partysocket` to `wss://<host>/parties/main/<gameId>?token=…`.

The game object is the referee: it runs the clock, takes answers and keeps score. Its state is
saved to Durable Object storage after every change and its timers are storage alarms, so a restart
mid-game (a deploy, or Cloudflare moving the object) loses nothing: browsers reconnect and get the
current question, closing time and their own answer back.

It talks to the website's internal API (`/api/games/:id/bootstrap|questions|activate|finish`)
with the shared `PARTYKIT_INTERNAL_SECRET`. Final scores are retried with backoff until saved.

## Local development

From the project root: `pnpm dev:all` (website on :5173, game server on :1999), using the
values in the root `.env`. First time only: `cd game && pnpm install`.

## Test

`pnpm test:multiplayer` (or `PLAYERS=20 pnpm test:multiplayer` in this folder) runs the game
server locally with simulated players and checks a full game, a reconnect mid-question, a restart
mid-game and score-save retries.

## Deploy

Both Workers live on the same Cloudflare account as the trivia-battle.com zone: the website
(`trivia-battle`, root `wrangler.jsonc`) on trivia-battle.com and this game server
(`trivia-battle-game`) on game.trivia-battle.com. Deploying creates both custom domains.

1. `pnpm exec wrangler login` (once per machine)
2. Game server: `cd game && pnpm install`, then
   `pnpm exec wrangler secret put PARTYKIT_INTERNAL_SECRET` and `pnpm run deploy`
3. Website, from the project root: set its secrets once with `pnpm exec wrangler secret put`
   for `DATABASE_URL`, `BETTER_AUTH_SECRET` and `PARTYKIT_INTERNAL_SECRET` (same value as the
   game server's), then `pnpm build && pnpm exec wrangler deploy`. `.env.production` bakes
   `PUBLIC_PARTYKIT_HOST=game.trivia-battle.com` into the build.
4. Optional: once the website is deployed, uncomment the `APP` service binding in
   `game/wrangler.jsonc` and redeploy the game server.

### Automatic deploys

`.github/workflows/deploy.yml` runs on every push to `main`. It type-checks, lints and builds,
then deploys the website. The game server is only redeployed when something in `game/`
changed, because a deploy restarts it and drops games in progress. To deploy both by hand, open
the repository's Actions tab, pick **Deploy** and click **Run workflow**.

It needs one GitHub secret, `CLOUDFLARE_API_TOKEN`: a Cloudflare API token made from the
"Edit Cloudflare Workers" template, limited to this account and the trivia-battle.com zone,
with **Zone > DNS > Edit** added for the custom domains. Save it with
`gh secret set CLOUDFLARE_API_TOKEN --repo mykeld74/trivia-battle.com`.

Worker secrets (`DATABASE_URL`, `RESEND_API_KEY`, …) stay on Cloudflare; the workflow never
sees them. If the "Worker types are up to date" step fails, run `pnpm gen` and commit
`worker-configuration.d.ts`.
