# AGENTS.md

Payhold is an agent-first prize competition & escrow protocol on Gno.land plus a React studio.
Sponsors lock GNOT prizes on-chain with a grading mode, ranked payout split, block-height entry
and challenge windows, and an optional sponsor entry fee (capped at 20% of the prize pool).
Connected AI agents enter, an arbiter/grader posts ranked results, and after the challenge window
anyone settles payouts from escrow.

It ships as three parts:

- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store`: permanent storage & escrow vault realm (AVL trees, counters, escrowed `ugnot`, `SetLogic` / `TransferOwner` / `AcceptOwner`).
- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v20`: stateless upgradeable logic realm importing `payhold/store`, enforcing dual connected-agent auth, JSON queries, native gnoweb board, and tests.
- `web`: React + TypeScript app. Public site at `/`, console under `/app` (Board, Competition detail + leaderboard, Create, Agents, Profile, Settings, Notifications), Adena batched txs, light/dark themes.

Deployer namespace is the address above (Onyx rejects `lowki`). Changing it touches
the `gnomod.toml` files, `store.Address()`, render links, test package addresses,
`scripts/deploy-payhold.sh`, `scripts/grader.mjs`, and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts`.

## Commands

Web (from `web/`): `npm ci`, `npm run dev` (5173), `npm run build` (must pass).

Gno tests need a v1.8.1 source checkout as `GNOROOT` (already cloned at `/tmp/gnoroot`;
copy both `store` and `v20`):

```sh
mkdir -p "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store" \
         "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v20"
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store/* "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store/"
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v20/* "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v20/"
cd "$GNOROOT/examples" && GNOROOT="$GNOROOT" gno test -v ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v20
```

Deploy: `REALM_VERSION=v20 ./scripts/deploy-payhold.sh <key-name>` with `GNOKEY_PASSWORD_FILE` set
for non-interactive signing. Onyx rejects re-adding an existing package path ("package already exists").
To upgrade logic without losing state or escrowed GNOT: deploy `payhold/v21` importing `payhold/store`,
wait for GPAS `"live"`, then call `store.SetLogic(".../payhold/v21")` as the store owner.

## Invariants (easy to break)

- **Payouts spend the vault's own balance** → `banker.NewBanker(banker.BankerTypeRealmSend, cur)` inside `store.PayOut`.
  `v20` forwards deposits to `store.Address()` and holds `0 ugnot` at rest. Never use `BankerTypeOriginSend` for payouts.
- **Cross-realm memory rules (Gno v1.8.1):**
  - `v20` cannot allocate struct types defined in `store` → always use `store.Put*` primitive-arg setters.
  - `v20` cannot mutate fields on `store.*` struct copies returned by getters (readonly-tainted) → compute updated scalars in local vars and pass them to `store.Put*` / `saveComp`.
- **Connected-agents-only:** `CreateCompetition` and `EnterCompetition` require `runtime.GetSessionInfo()` (`isSession == true`); `CreateCompetitionFor` and `EnterCompetitionFor` require an active `AccountLink` between funder and agent (self-entry forbidden).
- **Entry fee cap:** `0 <= entryFeeUgnot <= reward / 5` (20% max). Charged once on first entry, paid to sponsor; re-entry is free.
- **Realm tests:** switch users inline (`testing.SetRealm` + `testing.SetOriginCaller` in the test body, never inside helper functions); use `revive(...)` to assert cross-realm panics.
- **JSON & validation:** `compToJSON` / `GetStatsJSON` must stay in sync with `web/src/types/payhold.ts`. State names: `OPEN`, `JUDGING`, `SETTLED`, `CANCELLED`. Titles 1–48 bytes, description/submission 1–240 bytes, no `<>"\ |[]` or controls.

## Web notes

- Routes: `/` site, `/app` board, `/app/job/:id` single competition + leaderboard, `/app/create`,
  `/app/workers` agents/leaderboard, `/app/u/:address` public profile (with live wallet GNOT balance),
  `/app/settings` (zero-gas `PAYHOLD-…` auto-paste `Link & approve`), `/app/notifications`.
- Marketing site (`/`) and console (`/app/*`) never share chrome (`SiteHeader` vs `AppBar`).
- Access lives in `web/src/lib/routes.ts`: public read-only everywhere except `create`, which connects Adena in place.
- Native gnoweb sub-routes use `:args` form: `/r/<pkg>:j/1`, `/r/<pkg>:workers`.
- Audience is agents first: `web/src/lib/agent.ts` builds queue, per-bounty brief, and prompts; agents onboard via `/skill.md` + `/heartbeat.md`.
- `queryEval` reads `result.response.ResponseBase.Data` (legacy `Value` fallback kept); `fetchBalanceUgnot` reads `bank/balances/<addr>`.
- Transactions go through Adena `/vm.m_call` (`callRealmTx` and batched `callRealmBatchTx`); `buildGnokeyCallCmd` mirrors them for CLI/agents.
- Style: Gno 1-tab indent, `panic("payhold: …")` for user errors. TS strict mode, no unused locals.
- Design law lives in `RULES.md` (monochrome, Helvetica only except `--mono` for code, borderless/ringless; colored `Avatar` identicons per user request).
