# stellaris-empire-planner

SvelteKit 3 / Svelte 5 / SkeletonUI v4 / Tailwind v4 / TypeScript / pnpm. Reads the SQLite DB built
by the sibling `stellaris-data-extraction` repo.

Cross-project conventions come from the OKF vault; workspace rules from `../AGENTS.md`. **The full
DB schema, the `src/lib/server/db/` package layout and the per-route state machines are in
`docs/design-notes.md`** — that is the working spec for the 25+ tables and every route, so read it
before changing a query or a page.

## Running it

DB path comes from `STELLARIS_DB` in the gitignored `.env`, pointing at
`../stellaris-data-extraction/sqlite/stellaris.sqlite` (absolute).

**⚠ `.env` is a `denyRead` target, so a sandboxed `pnpm dev` reads it as empty and dies with
`STELLARIS_DB is not set`.** That is the sandbox, not a misconfiguration. Pass it explicitly:

```sh
STELLARIS_DB=<abs path>/stellaris-data-extraction/sqlite/stellaris.sqlite pnpm dev --port 5201
```

Two consequences when driving the app this way, both harmless and both easy to misread as bugs:

- Vite logs a `.env changed, restarting server...` loop against the stub.
- Prettier reports `EACCES` on `.mcp.json` (another stub), so **`pnpm lint` exits non-zero for a
  reason unrelated to the code** — read the file list it prints before believing it.

Start the server and make the requests **in one Bash command**; that is general sandbox behaviour
covered by the vault's `claude-sandbox` skill, not a planner quirk.

**A worktree has no `.env`, so there is no stub and no loop:** `pnpm dev` there (with
`STELLARIS_DB` passed) answers normally — the easy way to check dev-only output such as Svelte's
`node_invalid_placement_ssr` warnings. Don't symlink `node_modules` into a worktree for checks:
`$app/tsconfig` then resolves into the other checkout and `svelte-check` reports missing `./$types`.

When the restart loop makes the dev server answer 500/504, smoke-test a production build
instead (in one command): `STELLARIS_DB=… pnpm build`, then `STELLARIS_DB=… PORT=5202 node build`
and `curl` the routes. That needs no `.env`.

**Open check (2026-10-27): the Starting Capital card and tables have not been compared with a
real game start.** Start 3–4 contrasting empires on Linux (default materialist, hive, machine,
nomads), save on day 1, and compare each capital's districts, zones and buildings with the
card. Nomads come out with no capital building: confirm that in game.

**Open check (2026-11-24): which Ideological Strength level opens each tenet slot and raises its
Intensity.** The game files do not say (engine logic), so `/ideologies` states no mapping. In a 4.6
game: adopt an ideology, and at each strength level (0–250, 250–500, 500–750, 750–1000) note how
many tenets can be codified and each one's Intensity; then write it on the page's "How it works".
A throwaway game gets an ideology fast with DevTools' `devtools.20`/`.21` (the dashboard's
`docs/save-format.md`, "Ideologies"). The save's ideology blocks hold no strength or tenets; a
top-level `tenets = { }` sits after `contracts` (empty in a game with none adopted), the place to
look for codified tenets and their tiers.

**Open check (2026-12-08): the arkship type of a saved nomad empire.** The planner writes it as
`ship_size = "<type>_arkship_tier_1"`, the key of the game's own predefined nomad empire
(`prescripted_countries/00_top_countries.txt`); no user design was at hand to compare. Save a nomad
empire with a Scientific or Military Arkship in game and check its `user_empire_designs` entry has
that line, and start one without a pick to confirm the default is the Civilian Arkship (the Planets
page says so, from the game's `default` empire template only).

After changing the extraction script, regenerate the DB from the sibling repo — the two are only
consistent if you do.

## Checks

`pnpm build` runs `pnpm verify` first (type check, lint, tests), so the container build and the
server's deployment cannot build a tree that fails them. The tests include a **DB smoke test**
(`src/lib/server/db/db.smoke.test.ts`): every loader against the real DB, which fails — it does
not skip — without `STELLARIS_DB`. `.env` supplies it on the desktop (`vite.config.ts`); in the
sandbox pass it, as for `pnpm dev`. A loader that reads a new table or column fails there against
a DB from an older extraction: that is the "release the extraction first" rule, enforced.

**Verify a refactor by comparing two builds' pages:** `git archive <ref>` into `$TMPDIR`, symlink
`node_modules`, `vite build` there (a build, unlike `svelte-check`, works with the symlink), serve
both with the same `APP_VERSION` and `STELLARIS_DB`, and diff every route. Normalise what
`scripts/snapshot.mjs` normalises **plus the build's own `version: "<timestamp>"` stamp**, which
differs between any two builds.
Between builds of different code, also mask the content hashes in `_app/immutable/*.<hash>.js`
/ `.css` and the `__sveltekit_<hash>` global; then collapse whitespace runs to compare a reformat
(prettier-plugin-svelte 4.2, 2026-11-22: all 22 routes identical).

**Check a component's rendered text without a browser:** a throwaway `src/lib/zz_*.test.ts` that
calls `render` from `svelte/server` with real loader data and writes `body` (tags stripped) to a
file under `$TMPDIR` — vitest swallows `console.log`. Hidden tooltip content is in the SSR output
too; strip or ignore it. This is how stray spaces around popups were found (2026-12-08).

**Open checks (2026-11-15), none of them possible in the sandbox:**

- The podman build with the gate in it (`RUN STELLARIS_DB=… pnpm build` in the `Containerfile`).
- `pnpm test` on the desktop picking `STELLARIS_DB` up from `.env` (`loadEnv` in `vite.config.ts`).
- `pnpm dev`, where the layout data is deliberately not cached.
- The tech popup's "could not load, hover again" state in a browser.

**Open decision (2026-11-15):** `scripts/update-deployment.sh` is started with `sudo` from the
service user's own clone, so that account can change what root runs at the next deploy. Proposed,
not done: a root-owned copy outside the clone. It changes the server layout in `DEPLOY.md`.

## Conventions

- **Game version comes from the `meta` table** (`game_version` / `game_version_raw`, read from the
  game's `launcher-settings.json`), surfaced by `loadGameVersion()` → `+layout.server.ts`. Never
  hardcode a version string.
- DB access stays inside `src/lib/server/db/`; routes consume its functions rather than issuing
  their own SQL. That package is the read-only **game** DB. The writable analytics DB is
  `src/lib/server/analytics.ts`, deliberately separate (`docs/analytics.md`).
- **The analytics beacon is checked against an `https` origin.** adapter-node 6 assumes https,
  so a local `curl -X POST` to `/api/pv` with an `http://` Origin gets 403 ("Cross-site POST
  form submissions are forbidden"). That is the CSRF check working, not a broken endpoint: test
  with `-H 'Origin: https://127.0.0.1:<port>'`. The Origin's host must be the one curl requests:
  `curl localhost:…` with an `https://127.0.0.1` Origin is a 403 too. No Origin at all is a 403
  as well (`curl -d` sends a form content type).
- **`/privacy` describes what the code and the server do** (the cookie, both analytics tables,
  the Caddy log's masking and 7-day rotation, "loads nothing from other websites"). A change to
  any of them changes that page in the same session. The operator's name and address come from
  `OPERATOR_*` in the server's `override.env`, never from git (`docs/analytics.md`).
- **Whatever a `load` returns is in the page's HTML** (SvelteKit's hydration data), shown or
  not. Return only what the page displays: the imprint's loader drops the operator's email.
- **The stores (`empire.svelte.ts`, `settings.svelte.ts`) are module-level `$state`: on the server
  one copy for every visitor.** Write to them only from event handlers and effects, never while a
  component initialises or in a `load`. The layout's game data is likewise read once per server
  process and shared, deep-frozen (`+layout.server.ts`): copy before sorting or changing it.
- **Helpers that compare picks side by side live on "Help me choose"** (`src/routes/help`):
  council seats, branch offices, agendas and edicts — one folded table each, picking from it
  picking for the empire. What a helper shows about one pick goes on that pick's card too (a chip
  with a popup: `CouncilChip`, `BranchOfficeChip`, `UnlockChips`). Page-specific tools (the
  tradition cost calculator, the starting-capital tables) stay on their pages.
- **A pickable card or chip is a `PickCard`** (`src/lib/PickCard.svelte`), never a `<button>`: a
  button may hold only phrasing content and nothing interactive, and the cards carry chips and
  popups. Inside any other `<button>`, use `<span>`s (styled `flex`/`block` as needed).
- **Popups** (`InfoPopup`, which `RefPopup`, `TechPopup` and `SwapTables` build on) pin on click or
  middle-click, via a controlled `open` that ignores Zag's close requests while pinned. Zag keeps
  one tooltip open at a time, so a popup inside a popup only works with the outer one pinned. In
  `Tip`/`InfoPopup` the `Tooltip.Trigger` and `Tooltip.Positioner` tags must touch (a line break
  between them renders as a space after every trigger), and separators next to a popup are
  expressions (`{COMMA}`), because Svelte drops plain whitespace at a block's edges.
- **A name in a game text opens what it names**: the extraction's `description_ref` (civics, origins,
  council seats, edicts, agendas, buildings) gives label, tooltip and object; `RuleText` /
  `LinkedText` render it, a technology through `TechPopup` (`/api/tech`), a job, job group,
  building or trait through `RefPopup` (`/api/ref`), both fetched on first hover so pages carry no
  cards. The DB smoke test checks every named object has a card. Trait names come from
  `trait.name` (`loadEntityNames`), not the key.
- **The version in the nav is git-decorated** (`scripts/version.mjs`, injected by Vite as
  `__APP_VERSION__`): plain on a clean `main` or a `v<version>` tag, `-<hash>` elsewhere,
  `-SNAPSHOT` when dirty. The container build passes its own `APP_VERSION` (the image has no
  git), which wins. Read at dev-server start: restart `pnpm dev` after a commit to see it change.
