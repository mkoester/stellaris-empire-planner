# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/).

## [0.2.4] - 2026-12-09

### Changed

- Game data from the public Stellaris 4.6.2 (extraction 0.2.1): the Magma Conduit district and the
  volcanic exotic-gas zone, the tenet Expanding the Dialectic, the surplus policy, the Sovereign
  and Khan civics without a civic point, the authorities' egalitarian bans that the tenet opens.

### Fixed

- Modifier values show as a percentage exactly where the game does: it says so for the modifiers
  scripts define (`percentage` in common/scripted_modifiers), and the key pattern decides only
  the game's own. 29 of the 155 the game declares were shown wrong (the ship bonuses per soldier,
  metallurgist or technician as plain numbers, a scientist's experience gain from captured fauna
  as a %); Trust Growth now reads +50 %, not +0.5.

## [0.2.3] - 2026-12-08

### Added

- The popup of an edict that a civic, origin or authority opens shows its base cost, upkeep and
  duration (before the empire's modifiers); tradition and perk edicts now say "Base cost" too.
- Empire: "Save .stellaris-empire…" opens a Save dialog to choose the folder and file name in
  Chrome, Edge and other Chromium browsers, which remember the folder. Firefox and Safari still
  download it; the button's tooltip says how to get a Save dialog there.
- Empire: each civic and origin under Gameplay Effects carries the chips its card has on the
  Civics and Origins pages (job swaps, buildings, branch office buildings, council seat, agendas
  and edicts), and the ethic, civic and trait chips at the top show their modifiers on hover,
  civics also their description.
- Empire, Civics, Origins: the names in a civic's or origin's effect text (buildings, holdings,
  jobs, traits, technologies, …) are underlined and show the game's tooltip for them on hover.
  A job shows its base output per 100 workforce, a group of jobs ("Industrial Jobs") its jobs, a
  building its numbers, a technology its card, and an auto-modding trait (Adaptive Frames) what
  it turns into for which jobs, with the effects. The cards load on first hover (`/api/ref`).
  Needs extraction's `description_ref`, `job_auto_trait` and `trait.name` (0.1.32).
- Traits carry their names from the game everywhere (Species, Portraits, Empire, effect lines):
  "Adaptive Frames" and "Power Drills", not "Auto Mod Robotic" and "Robot Power Drills" made from
  the key. A trait without a name in the game still falls back to its key.
- A building's "If worked" line adds what its jobs give besides resources: the Robot Assembly
  Plant's Roboticists "+2 Monthly Mechanical Pop Assembly" (Buildings page and building popups).
- A job that only exists through a civic's or origin's swap (Catalytic Technician) shows its
  figures from that swap, named ("With Catalytic Processing").
- The auto-modding trait popup is twice as wide and lists each trait with its effect and jobs
  below, instead of a table that ran past the popup's edge. "+N more" shows the rest on click.
- Popups can be pinned, as the game locks a tooltip: click or middle-click the name (or
  middle-click inside the popup). A pinned popup stays while the pointer moves on, scrolls, and
  opens popups of its own: the traits and jobs in an auto-modding trait's list have their cards.
  Esc or a click outside closes it.
- More popups open their own: a tech card's needed and following techs and its unlocked
  buildings, a building's jobs, a branch office's buildings, and the jobs in a "Replaces" table
  (which now pins like the other popups).
- Council seats' effects and descriptions, and edicts', agendas' and buildings' descriptions
  underline the names in them like civic and origin texts (an automation building's Farmers, a
  seat's jobs). Needs the extraction's `description_ref` for those sources (0.1.32).
- Planets: each colonizable world has an "info" popup: what a colony there gets (Gaia's +10%
  job output, an Ecumenopolis' +20%), and how to get one: the origins that start on it,
  terraforming (from which worlds, needing which ascension perk or tech, base cost and time), and
  the decisions and megastructures that make one (Arcology Project, Habitat Central Complex).
  Needs the extraction's `planet_class_modifier`, `terraform_link` and `planet_class_source`
  (0.1.32).
- Planets: with the Arkship as homeworld, pick its type — Civilian, Scientific or Military
  Arkship, each with the technology it starts with. The empire file saves it as the game's
  `ship_size`, the Empire page shows it, and a predefined nomad empire brings its own. Needs the
  extraction's `prescripted_empire.ship_size` (0.1.32).

### Changed

- Empire and Ethics: the ethics' gameplay implications are grouped by area (Government, Policies by
  category and policy, Species Rights, Diplomacy, …). A forbidden policy option always names its
  policy ("Artificial Intelligence: cannot use Outlawed", not a bare "Outlawed"), a rule the ethic
  states twice is listed once, and policies, options and living standards show the game's
  description on hover.

### Fixed

- A name with a tooltip is no longer followed by a stray space, so a comma or colon right after
  one no longer reads "Name ,".
- Ethics: Gestalt Consciousness can be picked again. Since 0.1.7, which left out 4.6's absolute
  ethics (cost 3), it was missing too: it costs 3 as well.
- Ethics: picking Materialist and then Xenophile no longer breaks the page with a 500. Xenophile
  forbids two policy options both named "Extermination", and the list was keyed by name. An
  option name that several policies share now carries its policy's: "Extermination
  (Pre-Sapients)", "Extermination (Disconnected Drones)".

## [0.2.2] - 2026-12-05

### Added

- Information → Pacts: the agreements two empires can sign (research agreement, commercial pact,
  migration treaty, defensive and non-aggression pacts, guarantee, embassy, wayline pact,
  federation association), each with what it does, its influence upkeep and when it is free, the
  civics and origins that rule it out (yours checked against the planned empire), and the AI's
  base acceptance. The research agreement's card notes that nomads may excavate dig sites and
  explore Astral Rifts in their partner's space. Needs extraction with `diplomacy_upkeep` and
  `game_rule`.

## [0.2.1] - 2026-12-01

### Added

- Information → District Specializations: per district, the specializations each of its slots
  takes and what they give — jobs and housing per district for the empire type and planet kind
  you pick, building slots and building sets, cost, build time and requirements, the slots'
  own unlocks. Needs extraction 0.1.29 (its zone tables).
- Technologies: a repeatable tech states its level cap, "max 5" or "∞".
- Ideologies: a "council seat" badge on the tenets that let one leader class sit on any council
  seat, and filters for the tenets: your empire's (ethics, civics, origin), regular or gestalt
  (also hiding the other kind's rows), badges and where the effects apply. Needs extraction
  0.1.28.

### Fixed

- Ideologies: Council Agenda Cooldown, Border Friction, Maximum Market Price Increase, Pop
  Amenities Usage (gestalt) and Empire Size from System reductions show as the bonuses they are
  (extraction 0.1.28).

## [0.2.0] - 2026-11-25

### Added

- Anonymous page statistics: each page shown is counted per day, by page only, with no
  identifier, IP address or URL stored.
- A cookie banner that asks, with two equal buttons, whether the planner may count you as a
  returning visitor. "OK" sets one cookie holding a random id; "No thanks" only remembers the
  answer. Nothing is set before a click. "Cookie settings" at the bottom of every page withdraws
  the answer and deletes what was stored for the id.
- A privacy policy and an imprint, linked from the bottom of every page.

## [0.1.8] - 2026-11-24

### Added

- Information → **Ideologies** (Willpower): the eight ideologies, one per ethic (Xenophobe's
  militarist and pacifist variants), and every tenet each can codify, with its values at
  Intensity I, II and III side by side; which tenets every ideology has a version of, and which
  come from an origin or civic. How tenets work (three, a fourth from the Force of Will
  ambition's Codification), what each Ideological Strength level gives an adopter, where
  strength comes from, and the ideological buildings. Which strength level opens a tenet slot is
  not in the game files and the page says so.
- Information → **Ambitions**: every ambition path with its levels, the currency and
  requirements each needs, the perks it offers, and the objectives with their reward formula.
- Both need the data from stellaris-data-extraction 0.1.26.

### Dependencies

- typescript-eslint 8.74. TypeScript stays on 6 until svelte-check, typescript-eslint and
  SvelteKit accept 7.

## [0.1.7] - 2026-11-23

### Changed

- Stellaris 4.6.0 and Willpower, with stellaris-data-extraction 0.1.25: the new civics and
  origins with their DLC, MegaCorps with a fanatic Authoritarian or Egalitarian ethic, Worker
  Cooperative only for fanatic Egalitarians, the policies each ethic rules out.
- The monument table is now "Ethic Bonuses on Monument Planets": per 100 civilians and per 100
  of the Culture Workers that 4.6's monuments add, with an Absolute column, from the 4.6 game
  files. Materialist civilians give +0.1 of each research, not +0.1 research. The gestalt row is
  gone: gestalt empires get no such bonus. Both tables note that civilians still get their ethic
  bonuses in 4.6.0, although the patch notes say monuments add Culture Workers "instead" (checked
  in game).

### Fixed

- Absolute ethics in requirements read "Absolute Pacifist", and `is_pacifist` counts them. They
  are not offered as a choice: they are only gained in play.

### Dependencies

- SvelteKit 3.4, Svelte 5.59, Skeleton 5.0.6 and the development tools.

## [0.1.6] - 2026-11-15

### Added

- Every tech named in a requirement, each repeatable tech's prerequisite, the precursor and
  fallen-empire techs and the techs a branch-office building needs show the game's research card
  on hover: tier, cost, what it needs and leads to, its effects and what it unlocks.
  Needs the data from stellaris-data-extraction's next release.
- Each tradition tree's card carries the tree's colour from the game on its left edge.
  Needs the data from stellaris-data-extraction's next release.

### Changed

- Pages answer faster: the game data every page shares is read from the DB once per server start
  instead of on every request.
- `pnpm build` type-checks, lints and tests before it builds, and the tests now run every DB query
  against the real DB. **Deployment:** an image is no longer built from a tree that fails its
  checks, or with a game DB older than the code expects — release stellaris-data-extraction first.

### Fixed

- A tech card that failed to load said "No card for this tech" until the page was reloaded. It now
  says it could not load, and hovering again retries.
- The starting capital lists a setup-script effect the planner does not know under "Not modelled"
  instead of leaving it out silently.
- `scripts/build-container.sh` names the missing DB path when `.env` has no `STELLARIS_DB` line,
  instead of exiting without a message.

## [0.1.5] - 2026-11-06

### Changed

- Picks work from the keyboard: Tab reaches each card or chip (outlined while focused), Space or
  Enter picks it, and screen readers announce its name and whether it is picked.
- Runs on SvelteKit 3 and Node 26 (the current LTS). **Deployment:** the `ORIGIN` setting is gone —
  the planner takes its origin from the request's `Host` header, so the reverse proxy must pass it
  through (`DEPLOY.md`); an `ORIGIN` line left in `.override.env` is ignored.

### Fixed

- Invalid HTML on the builder pages: cards were buttons holding chips, popups and other buttons,
  and tooltips sat inside paragraphs. The browser repaired that markup, so the page could differ
  from what the app expected and shift while loading.

## [0.1.4] - 2026-11-04

### Added

- Bugs and feedback go to the planner's forum on the Mirko's paradox Discord: linked from the
  home page, the footer, and a Discord icon in the header (before the versions).

## [0.1.3] - 2026-11-01

### Added

- Branch offices: a marker on each building for who may build it — every MegaCorp (a Criminal
  Syndicate only with a tie to the host), a Criminal Syndicate, a civic's (with the civics or
  origin that unlock it) or special —, what else it needs (a tech, 25+ pops on the colony, an
  upgraded capital), the civics that boost it, and "hide conflicting civics" as on council seats.
  Needs the extraction's `building.owner_trigger_json` and siblings (v0.1.9); without them
  the markers stay hidden.
  The same markers stand next to each building in "Civics that add to them".

### Fixed

- The version in the nav is git-decorated outside the container build too (`pnpm dev`, a local
  `pnpm build`): `-<hash>` off `main`, `-SNAPSHOT` with uncommitted changes
  (`scripts/version.mjs`). Before, only the server's build decorated it.

### Changed

- Branch offices: job amounts as the game's texts give them, in workforce ("+200 Trader
  jobs"), the job count on hover (before: +2, the workforce on hover).

## [0.1.2] - 2026-11-01

### Added

- "Jump to" links on the pages grouped into sections (civics, origins, jobs, buildings, repeatable
  and fallen empire techs, precursors).
- **Help me choose**, a new tab collecting the helpers that compare picks side by side:
  - **Council seats** — every seat a civic opens (who can hold it, what it gives per leader
    level), filterable by leader class, conflicting civics can be hidden; picking a row picks its
    civic.
  - **Branch offices** — each MegaCorp branch office building with what it gives the host colony
    and your capital, a badge per job it gives or adds to (↑: adds to its output) and a job
    filter, and the civics that add to which building, each a button that picks it. Needs the
    extraction's `building.owner_type` (v0.1.8).
  - **Agendas and edicts** — the council agendas and edicts a civic, origin or authority opens,
    each pick a button that picks it; conflicting picks can be hidden.
- Civic, origin and authority cards: a chip per council agenda or edict the pick opens (what it
  gives while active / once launched, what else it needs), and on civics a "Branch offices" chip
  with what the civic adds to them.
- Job amounts show the workforce they stand for on hover (200 workforce = 2 jobs).
- A floating "↑ Top" button on every page once it is scrolled down (before: traditions, ascension
  perks and federations only).

## [0.1.1] - 2026-10-27

### Added

- **Starting capital**: the empire page runs the game's own start-of-game setup scripts against
  the draft and shows the districts, zones and buildings the capital starts with — each with the
  conditions that put it there, district counts split by reason (3 base · +1 from Prosperous
  Unification), and any condition it cannot decide listed. Not yet compared with a real game start.
- Every builder page (ethics, government, civics, origins, species, planets, ships) has a table of
  what each pick adds to the starting capital.
- Starting-capital buildings show their numbers on hover, including the jobs' base output when
  worked.
- The ethics page pairs each axis side by side in its starting-capital and monument tables.

## [0.1.0] - 2026-10-20

First public release, hosted at https://stellaris-empire-planner.mirkokoester.de/.

### Added

- Build an empire step by step from the game's own data — species and traits, portrait, ethics,
  government and authority, civics, origin, planet, ships, names, flag and room — with the game's
  eligibility rules, costs and effects, and a running summary of the empire.
- Import and export empires in the game's own empire file format.
- Reference pages: precursors, tradition trees, ascension perks, federations, jobs, buildings,
  repeatable techs and Fallen Empire techs.
- The game version the data comes from, shown in the nav.
