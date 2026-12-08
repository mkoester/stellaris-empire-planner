<script lang="ts">
	import { onMount } from 'svelte';
	import type { PageData } from './$types';
	import type {
		Empire,
		ModifierSource,
		Ethic,
		Civic,
		Origin,
		JobSwap
	} from '#lib/server/db/index.ts';
	import { ARKSHIP, empire } from '#lib/empire.svelte.ts';
	import { parseEmpireFile, serializeEmpire, keyName, shipTypeLabel } from '#lib/empireFile.ts';
	import {
		collectEffects,
		collectSpeciesEffects,
		groupEffects,
		type EffectEntry
	} from '#lib/effects.ts';
	import {
		formatModifierValue,
		formatScalingModifier,
		modifierColor,
		modifierLabel
	} from '#lib/civics.ts';
	import { groupGameplay, MONUMENT_BONUSES, type GameplayRefs } from '#lib/ethics.ts';
	import GameplayImplications from '#lib/GameplayImplications.svelte';
	import RuleText from '#lib/RuleText.svelte';
	import LockIcon from '#lib/LockIcon.svelte';
	import {
		allowedAscensionPaths,
		ascensionGates,
		compatChecker,
		grantedTraits,
		ASCENSION_PATHS
	} from '#lib/compat.ts';
	import { ethicLimits, traitLimits } from '#lib/limits.ts';
	import AscensionChips from '#lib/AscensionChips.svelte';
	import StartingCapital from '#lib/StartingCapital.svelte';
	import Tip from '#lib/Tip.svelte';
	import SwapTables from '#lib/SwapTables.svelte';
	import BuildingChips from '#lib/BuildingChips.svelte';
	import CouncilChip from '#lib/CouncilChip.svelte';
	import BranchOfficeChip from '#lib/BranchOfficeChip.svelte';
	import UnlockChips from '#lib/UnlockChips.svelte';
	import { civicBoosts } from '#lib/branchOffices.ts';

	let { data }: { data: PageData } = $props();
	const predefined = $derived(data.predefined as Empire[]);
	const names = $derived(data.names as Record<string, string>);
	const modifierIndex = $derived(data.modifierIndex as Record<string, ModifierSource>);
	const name = (key: string | null) => keyName(key, names);

	// Trait chip colour: amber for the species' auto-included base trait (matching the
	// builder), red for negative-cost (drawback) traits, emerald otherwise.
	const traitCosts = $derived((data.traitCosts ?? {}) as Record<string, number>);
	const baseTraitByClass = $derived((data.baseTraitByClass ?? {}) as Record<string, string>);
	const traitChipClass = (k: string, base: string | undefined) =>
		k === base
			? 'bg-amber-500/15 text-amber-300/90'
			: (traitCosts[k] ?? 0) < 0
				? 'bg-red-500/15 text-red-300/90'
				: 'bg-emerald-500/15 text-emerald-300/90';
	// Prepend the species' auto-included base trait (Organic/Lithoid/…) so its modifiers
	// (e.g. −1 Food upkeep) are attributed too — deduped if the empire already lists it.
	const withBase = (classKey: string | null, traits: string[]) => {
		const base = classKey ? baseTraitByClass[classKey] : undefined;
		return base && !traits.includes(base) ? [base, ...traits] : traits;
	};

	// Species-trait effects are shown in three blocks: the base resource upkeep first,
	// then the other modifiers (alphabetical), then habitability preferences/modifiers.
	const RESOURCE_KEYS = new Set([
		'food',
		'minerals',
		'energy',
		'alloys',
		'consumer_goods',
		'unity',
		'influence',
		'exotic_gases',
		'volatile_motes',
		'rare_crystals',
		'sr_living_metal',
		'sr_dark_matter',
		'sr_zro',
		'nanites'
	]);
	const isResourceMod = (k: string) => RESOURCE_KEYS.has(k);
	const isHabitabilityMod = (k: string) =>
		k.includes('habitability') || k === 'pop_environment_tolerance';
	function partitionEffects(entries: EffectEntry[]) {
		const upkeep: EffectEntry[] = [];
		const hab: EffectEntry[] = [];
		const other: EffectEntry[] = [];
		for (const e of entries) {
			if (isResourceMod(e.mod.key)) upkeep.push(e);
			else if (isHabitabilityMod(e.mod.key)) hab.push(e);
			else other.push(e);
		}
		const byLabel = (a: EffectEntry, b: EffectEntry) =>
			modifierLabel(a.mod).localeCompare(modifierLabel(b.mod));
		other.sort(byLabel);
		hab.sort(byLabel);
		return { upkeep, hab, other };
	}

	let filter = $state(''); // predefined-empire table search
	let showPicker = $state(false); // the predefined-empire table is toggled open/closed
	let fileEmpires = $state<Empire[]>([]); // when an uploaded file holds several
	let fileError = $state('');
	let pending = $state<Empire | null>(null); // awaiting an override decision
	let confirmReset = $state(false); // two-step "reset everything" confirmation

	// A predefined empire's display name (the machine-age DLC alternates share a base name).
	const empireLabel = (p: Empire) =>
		`${p.name}${p.key.endsWith('_machine_age') ? ' (Machine Age)' : ''}`;
	// Show the phenotype (species class, e.g. "Fungoid"), not the species' proper name — the
	// loader table is about picking by archetype; proper names belong in Names / the overview.
	const phenotypeOf = (p: Empire) => name(p.speciesClass);

	const filteredPredefined = $derived.by(() => {
		const q = filter.trim().toLowerCase();
		if (!q) return predefined;
		return predefined.filter((p) =>
			`${empireLabel(p)} ${name(p.origin)} ${phenotypeOf(p)} ${p.ethics
				.map(name)
				.join(' ')} ${p.civics.map(name).join(' ')}`
				.toLowerCase()
				.includes(q)
		);
	});

	function resetEmpire() {
		empire.reset();
		confirmReset = false;
		resetControls();
	}

	// Reset the import controls after a load completes (or is cancelled).
	function resetControls() {
		fileEmpires = [];
	}

	// Single entry point for loading an empire: prompt about overrides only if some
	// sections already hold a value, otherwise just load everything.
	function tryLoad(e: Empire) {
		if (empire.anySet()) {
			pending = e;
		} else {
			empire.apply(e, 'all');
			resetControls();
		}
	}
	function resolve(mode: 'all' | 'partial') {
		if (pending) empire.apply(pending, mode);
		pending = null;
		resetControls();
	}
	function cancel() {
		pending = null;
		resetControls();
	}

	// Save the current draft as a single-empire .stellaris-empire file (game format). Chromium
	// browsers open a Save dialog for folder and file name (the folder is remembered under `id`);
	// the others have no such API for a page and download it instead.
	type SavePicker = (options: {
		id?: string;
		suggestedName?: string;
		types?: { description: string; accept: Record<string, string[]> }[];
	}) => Promise<FileSystemFileHandle>;
	const savePicker = () =>
		(window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
	// Set in the browser only, so the server's HTML and the first client render agree.
	let canPickFolder = $state(true);
	onMount(() => {
		canPickFolder = !!savePicker();
	});

	async function saveEmpire() {
		const d = empire.draft;
		const text = serializeEmpire(empire.toSerializable(), d.name || 'empire');
		const base = (d.name || 'empire').trim().replace(/[^\w-]+/g, '_') || 'empire';
		const fileName = `${base}.stellaris-empire`;
		const pick = savePicker();
		if (pick) {
			try {
				const handle = await pick({
					id: 'stellaris-empire',
					suggestedName: fileName,
					types: [
						{ description: 'Stellaris empire', accept: { 'text/plain': ['.stellaris-empire'] } }
					]
				});
				const out = await handle.createWritable();
				await out.write(text);
				await out.close();
				return;
			} catch (e) {
				if ((e as DOMException).name === 'AbortError') return; // dialog cancelled
				// anything else (e.g. not allowed in an iframe): fall back to a download
			}
		}
		const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = fileName;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	}

	async function onFile(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		fileError = '';
		try {
			const parsed = parseEmpireFile(await file.text());
			if (parsed.length === 0) fileError = 'No empires found in that file.';
			else if (parsed.length === 1) tryLoad(parsed[0]);
			else fileEmpires = parsed; // let the user pick one
		} catch {
			fileError = 'Could not parse that file.';
		}
		input.value = ''; // allow re-selecting the same file
	}

	const draft = $derived(empire.draft);
	// Rules the draft breaks across sections (warn only — see #lib/compat), and the traits
	// its civics/origin grant the founder species (shown with its traits and effects).
	const compat = $derived(compatChecker(draft, data));
	// Plus each section's own limits (ethic points/axes, trait picks/points/opposites), per
	// species; a species' budget is only known once its class (archetype) is picked.
	const traitInfo = $derived({
		costs: traitCosts,
		opposites: data.compat.opposites,
		uncounted: new Set(data.historyTraits)
	});
	const traitBudget = (classKey: string | null) => {
		const a = classKey ? data.archetypes[data.compat.archetypeByClass[classKey]] : undefined;
		return a ? { maxTraits: a.maxTraits, maxPoints: a.traitPoints } : null;
	};
	const conflicts = $derived([
		...compat.all(),
		...ethicLimits(draft.ethics, data.ethics, compat.name).map((c) => c.text),
		...traitLimits(draft.traits, traitBudget(draft.speciesClass), traitInfo, compat.name).map(
			(c) => `Founder species: ${c.text}`
		),
		...(draft.secondary
			? traitLimits(
					draft.secondary.traits,
					traitBudget(draft.secondary.speciesClass),
					traitInfo,
					compat.name
				).map((c) => `Secondary species: ${c.text}`)
			: [])
	]);
	// Which ascension paths the civics/origin leave open, and who restricts them.
	const ascGates = $derived(ascensionGates(compat.picks, data.compat));
	const ascOpen = $derived(allowedAscensionPaths(ascGates));
	const founderTraits = $derived([
		...grantedTraits(compat.picks, data.compat)
			.map((g) => g.trait)
			.filter((t) => !draft.traits.includes(t)),
		...draft.traits
	]);
	const hasEmpire = $derived(empire.anySet());
	const effectGroups = $derived(groupEffects(collectEffects(draft, modifierIndex, names)));

	// ── Gameplay block: ethic implications + civic/origin effect descriptions ────
	const ethics = $derived(data.ethics as Ethic[]);
	const civics = $derived(data.civics as Civic[]);
	const origins = $derived(data.origins as Origin[]);

	// Civics that can't be added/removed after game start — marked with a lock icon.
	const lockedCivics = $derived(new Set(civics.filter((c) => c.locked).map((c) => c.key)));

	// An origin can force the starting world (Shattered Ring → Ring Segment, …) and/or a
	// fixed home system, overriding what was picked on the Planets page.
	const selectedOrigin = $derived(origins.find((o) => o.key === draft.origin) ?? null);
	const forcedWorld = $derived(selectedOrigin?.startingColony ?? null);
	const forcesSystem = $derived(selectedOrigin?.forcesHomeSystem ?? false);

	const ethicMap = $derived(new Map(ethics.map((e) => [e.key, e])));
	const selectedEthics = $derived(ethics.filter((e) => draft.ethics.includes(e.key)));
	const ethicGroups = $derived(groupGameplay(selectedEthics, data.gameplayRefs as GameplayRefs));

	// "Gameplay effects" = the cleaned rule descriptions of the chosen civics + origin.
	const gameplayEffects = $derived([
		...civics
			.filter((c) => draft.civics.includes(c.key) && c.description)
			.map((c) => ({
				kind: 'civic' as const,
				key: c.key,
				name: c.name ?? c.key,
				description: c.description!
			})),
		...origins
			.filter((o) => o.key === draft.origin && o.description)
			.map((o) => ({
				kind: 'origin' as const,
				key: o.key,
				name: o.name ?? o.key,
				description: o.description!
			}))
	]);
	// Their chips, as on the Civics and Origins pages: what each one adds beyond its modifiers.
	const jobSwaps = $derived((data.jobSwaps ?? {}) as Record<string, JobSwap[]>);
	const boosts = $derived(
		new Map(
			civicBoosts(
				data.owned.filter((b) => b.ownerType === 'corporate'),
				civics
			).map((b) => [b.civic.key, b])
		)
	);

	// Hover text of an ethic, civic or trait chip: its modifiers, then its description.
	const descriptions = $derived(
		new Map<string, string | null>(civics.map((c) => [c.key, c.description]))
	);
	function pickTip(key: string): string {
		const src = modifierIndex[key];
		const lines = [
			...(src?.modifiers ?? []).map((m) => `${formatModifierValue(m)}  ${modifierLabel(m)}`),
			...(src?.scaling ?? []).map(formatScalingModifier)
		];
		const desc = descriptions.get(key);
		return [...lines, ...(desc ? [lines.length ? `\n${desc}` : desc] : [])].join('\n');
	}

	// Monument-planet ethic bonuses for exactly the ethics this empire holds (regular vs fanatic).
	const monumentRows = $derived.by(() => {
		const out: {
			ethic: string;
			job: string;
			effect: string;
			value: string;
			good: boolean;
			fanatic: boolean;
		}[] = [];
		for (const { ethicKey, rows } of MONUMENT_BONUSES) {
			const e = ethicMap.get(ethicKey);
			const hasFanatic = !!(e?.fanatic_variant && draft.ethics.includes(e.fanatic_variant));
			const hasRegular =
				draft.ethics.includes(ethicKey) ||
				!!(e?.regular_variant && draft.ethics.includes(e.regular_variant));
			if (!hasFanatic && !hasRegular) continue;
			const ethicName = e?.label ?? ethicKey;
			for (const row of rows) {
				out.push({
					ethic: ethicName,
					job: row.job,
					effect: row.label,
					value: hasFanatic ? row.fanatic : row.regular,
					good: row.good,
					fanatic: hasFanatic
				});
			}
		}
		return out;
	});
	// Species traits, grouped per species — the founder plus an optional secondary
	// founding species (Syncretic Evolution / Necrophage / …).
	const speciesGroups = $derived(
		collectSpeciesEffects(
			[
				{
					name:
						draft.speciesName ||
						(draft.speciesClass ? name(draft.speciesClass) : 'Founder species'),
					traits: withBase(draft.speciesClass, founderTraits)
				},
				...(draft.secondary
					? [
							{
								name:
									draft.secondary.speciesName ||
									(draft.secondary.speciesClass
										? name(draft.secondary.speciesClass)
										: 'Secondary species'),
								traits: withBase(draft.secondary.speciesClass, draft.secondary.traits)
							}
						]
					: [])
			],
			modifierIndex,
			names
		)
	);
</script>

<main class="mx-auto max-w-5xl space-y-6 p-4">
	<h1 class="text-2xl font-bold">Empire</h1>
	<p class="max-w-3xl text-sm opacity-60">
		Import a predefined empire or load a <code>user_empire_designs.txt</code> as a starting point —
		it populates the builder sections (Ethics, Species Builder, …). Save the current empire back out
		as a single-empire <code>.stellaris-empire</code> file below.
	</p>

	<!-- Import / load controls -->
	<div class="border-surface-400-500/30 space-y-4 rounded-lg border p-4">
		<div class="space-y-2">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<button
					class="btn text-sm {showPicker ? 'preset-filled' : 'preset-filled-primary-500'}"
					onclick={() => (showPicker = !showPicker)}
				>
					{showPicker ? 'Hide predefined empires' : 'Choose a predefined empire'}
				</button>
				{#if showPicker}
					<input
						class="input max-w-xs text-sm"
						type="search"
						placeholder="Filter empires…"
						bind:value={filter}
					/>
				{/if}
			</div>
			{#if showPicker}
				<p class="text-xs opacity-50">Click a row to import.</p>
				<div class="border-surface-400-500/30 max-h-96 overflow-auto rounded border">
					<table class="w-full text-left text-xs">
						<thead
							class="sticky top-0 z-10 bg-surface-50-950/95 backdrop-blur"
							style="background-color: var(--color-surface-50-950)"
						>
							<tr class="border-surface-400-500/40 border-b">
								<th class="px-2 py-1.5 font-medium opacity-60">Name</th>
								<th class="px-2 py-1.5 font-medium opacity-60">Origin</th>
								<th class="px-2 py-1.5 font-medium opacity-60">Phenotype</th>
								<th class="px-2 py-1.5 font-medium opacity-60">Ethics</th>
								<th class="px-2 py-1.5 font-medium opacity-60">Civics</th>
							</tr>
						</thead>
						<tbody>
							{#each filteredPredefined as p (p.key)}
								<tr
									class="border-surface-400-500/20 cursor-pointer border-b align-top hover:bg-primary-500/10"
									onclick={() => {
										tryLoad(p);
										showPicker = false;
									}}
								>
									<td class="px-2 py-1.5 font-medium whitespace-nowrap">{empireLabel(p)}</td>
									<td class="px-2 py-1.5 opacity-80">{name(p.origin)}</td>
									<td class="px-2 py-1.5 opacity-80">{phenotypeOf(p)}</td>
									<td class="px-2 py-1.5 opacity-70">{p.ethics.map(name).join(', ')}</td>
									<td class="px-2 py-1.5 opacity-70">{p.civics.map(name).join(', ')}</td>
								</tr>
							{/each}
							{#if filteredPredefined.length === 0}
								<tr>
									<td class="px-2 py-3 opacity-50" colspan="5">No empires match “{filter}”.</td>
								</tr>
							{/if}
						</tbody>
					</table>
				</div>
			{/if}
		</div>

		<label class="flex max-w-md flex-col gap-1 text-sm">
			<span class="opacity-60">Load empire file</span>
			<input class="input" type="file" accept=".txt,.stellaris-empire" onchange={onFile} />
		</label>
	</div>

	{#if fileError}<p class="text-sm text-red-400">{fileError}</p>{/if}

	{#if fileEmpires.length > 1}
		<div class="space-y-2">
			<p class="text-sm opacity-60">That file holds {fileEmpires.length} empires — pick one:</p>
			<div class="flex flex-wrap gap-2">
				{#each fileEmpires as e (e.key)}
					<button class="btn preset-filled text-sm card-hover" onclick={() => tryLoad(e)}>
						{e.name}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Override prompt (only when sections already hold values) -->
	{#if pending}
		<div class="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4">
			<p class="text-sm">
				Some sections already have selections (<span class="opacity-70">
					{empire.setSectionLabels().join(', ')}
				</span>). How should <strong>{pending.name}</strong> be applied?
			</p>
			<div class="flex flex-wrap gap-2">
				<button class="btn preset-filled-primary-500 text-sm" onclick={() => resolve('all')}>
					Override everything
				</button>
				<button class="btn preset-filled text-sm" onclick={() => resolve('partial')}>
					Only fill empty sections
				</button>
				<button class="btn preset-filled text-sm opacity-70" onclick={cancel}>Cancel</button>
			</div>
		</div>
	{/if}

	<!-- Current empire -->
	{#if hasEmpire}
		{@const rows = [
			{ label: 'Species', value: name(draft.speciesClass) },
			...(draft.secondary
				? [
						{
							label: 'Secondary species',
							value: draft.secondary.speciesName || name(draft.secondary.speciesClass)
						}
					]
				: []),
			{ label: 'Government', value: name(draft.authority) },
			{ label: 'Origin', value: name(draft.origin) },
			{
				label: 'Homeworld',
				value: forcedWorld ? `${name(forcedWorld)} (forced by origin)` : name(draft.planetClass)
			},
			...(forcesSystem
				? [{ label: 'Home system', value: 'Set by origin' }]
				: draft.initializer
					? [{ label: 'Home system', value: name(draft.initializer) }]
					: []),
			...(draft.planetClass === ARKSHIP
				? [
						{
							label: 'Arkship',
							value:
								data.arkshipTypes.find(
									(a) => a.shipSize === (draft.shipSize ?? 'civilian_arkship_tier_1')
								)?.name ?? '—'
						}
					]
				: []),
			{ label: 'Ship type', value: shipTypeLabel(draft.graphicalCulture) }
		]}
		<section class="border-surface-400-500/30 space-y-4 rounded-lg border p-4">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-xl font-semibold">{draft.name || 'Current empire'}</h2>
				<div class="flex flex-wrap items-center gap-2">
					<Tip
						text={canPickFolder
							? ''
							: 'This browser saves to its download folder. To choose the folder and file name, turn on "Always ask where to save files" in its settings (Firefox: Settings → General → Files and Applications), or use a Chromium browser.'}
					>
						{#snippet trigger(a)}
							<button {...a} class="btn preset-filled-primary-500 text-sm" onclick={saveEmpire}>
								Save .stellaris-empire{canPickFolder ? '…' : ''}
							</button>
						{/snippet}
					</Tip>
					{#if confirmReset}
						<span class="text-sm opacity-70">Reset everything?</span>
						<button
							class="btn border border-red-500/50 text-sm text-red-300 hover:bg-red-500/10"
							onclick={resetEmpire}
						>
							Yes, reset
						</button>
						<button
							class="btn preset-filled text-sm opacity-70"
							onclick={() => (confirmReset = false)}
						>
							Cancel
						</button>
					{:else}
						<button class="btn preset-filled text-sm" onclick={() => (confirmReset = true)}>
							Reset all
						</button>
					{/if}
				</div>
			</div>

			<dl class="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
				{#each rows as r (r.label)}
					<div class="flex flex-col">
						<dt class="text-[11px] uppercase opacity-40">{r.label}</dt>
						<dd>{r.value}</dd>
					</div>
				{/each}
			</dl>

			{#snippet chips(label: string, keys: string[], cls: string, locked?: Set<string>)}
				{#if keys.length}
					<div>
						<div class="mb-1 text-[11px] uppercase opacity-40">{label}</div>
						<div class="flex flex-wrap gap-1.5">
							{#each keys as k (k)}
								<Tip
									text={pickTip(k)}
									class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs {cls}"
								>
									{name(k)}{#if locked?.has(k)}<LockIcon size={11} />{/if}
								</Tip>
							{/each}
						</div>
					</div>
				{/if}
			{/snippet}

			{#snippet traitChips(label: string, classKey: string | null, traitKeys: string[])}
				{@const base = classKey ? baseTraitByClass[classKey] : undefined}
				{@const all = base && !traitKeys.includes(base) ? [base, ...traitKeys] : traitKeys}
				{#if all.length}
					<div>
						<div class="mb-1 text-[11px] uppercase opacity-40">{label}</div>
						<div class="flex flex-wrap gap-1.5">
							{#each all as k (k)}
								<Tip
									text={pickTip(k)}
									class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs {traitChipClass(
										k,
										base
									)}"
								>
									{name(k)}
								</Tip>
							{/each}
						</div>
					</div>
				{/if}
			{/snippet}

			{@render chips('Ethics', draft.ethics, 'bg-primary-500/15 text-primary-300/90')}
			{@render chips('Civics', draft.civics, 'bg-sky-500/15 text-sky-300/90', lockedCivics)}
			{@render traitChips('Traits', draft.speciesClass, founderTraits)}
			{#if draft.secondary}
				{@render traitChips(
					'Secondary species traits',
					draft.secondary.speciesClass,
					draft.secondary.traits
				)}
			{/if}
		</section>

		<!-- Rules the current picks break (warn only; the builder pages mark the same) -->
		{#if conflicts.length}
			<section class="space-y-2 rounded-lg border border-red-500/40 bg-red-500/5 p-4">
				<h2 class="text-xl font-semibold">
					Conflicts <span class="text-sm font-normal opacity-50">· {conflicts.length}</span>
				</h2>
				<p class="text-sm opacity-50">The game won't accept this combination as it stands.</p>
				<ul class="list-inside list-disc space-y-0.5 text-sm text-red-300">
					{#each conflicts as c, i (i)}<li>{c}</li>{/each}
				</ul>
			</section>
		{/if}

		<!-- Aggregated numeric effects of the current choices, grouped by theme -->
		{#if effectGroups.length}
			<section class="border-surface-400-500/30 space-y-4 rounded-lg border p-4">
				<h2 class="text-xl font-semibold">Effects</h2>
				{#each effectGroups as group (group.label)}
					<div class="space-y-1">
						<h3 class="text-xs font-semibold tracking-wide uppercase opacity-50">
							{group.label}
							<span class="font-normal opacity-60">· {group.entries.length}</span>
						</h3>
						{#each group.entries as e, i (i)}
							<div class="flex items-baseline gap-3 text-sm">
								<span class="flex-1">
									{modifierLabel(e.mod)}
									<span class="opacity-45">(from {e.sourceKind} {e.sourceName})</span>
								</span>
								<span class="shrink-0 text-right font-medium tabular-nums {modifierColor(e.mod)}">
									{formatModifierValue(e.mod)}
								</span>
							</div>
						{/each}
					</div>
				{/each}
			</section>
		{/if}

		<!-- Species traits, grouped per species: base upkeep · other (alphabetical) · habitability -->
		{#if speciesGroups.length}
			{#snippet effectRow(e: EffectEntry)}
				<div class="flex items-baseline gap-3 text-sm">
					{#if e.scaling}
						<span class="flex-1 {modifierColor(e.mod)}">
							{formatScalingModifier(e.scaling)}
							<span class="opacity-45">(from trait {e.sourceName})</span>
						</span>
					{:else}
						<span class="flex-1">
							{modifierLabel(e.mod)}
							<span class="opacity-45">(from trait {e.sourceName})</span>
						</span>
						<span class="shrink-0 text-right font-medium tabular-nums {modifierColor(e.mod)}">
							{formatModifierValue(e.mod)}
						</span>
					{/if}
				</div>
			{/snippet}
			<section class="border-surface-400-500/30 space-y-4 rounded-lg border p-4">
				<h2 class="text-xl font-semibold">Species traits</h2>
				{#each speciesGroups as sg, i (sg.species)}
					{@const parts = partitionEffects(sg.entries)}
					{@const home = i === 0 ? draft.planetClass : null}
					<div class="space-y-1">
						<h3 class="text-xs font-semibold tracking-wide uppercase opacity-50">
							{sg.species}
							<span class="font-normal opacity-60">· {sg.entries.length}</span>
						</h3>

						{#each parts.upkeep as e, j (j)}{@render effectRow(e)}{/each}

						{#if parts.upkeep.length && (parts.other.length || parts.hab.length || home)}
							<hr class="border-surface-400-500/20 my-1" />
						{/if}
						{#each parts.other as e, j (j)}{@render effectRow(e)}{/each}

						{#if (parts.upkeep.length || parts.other.length) && (parts.hab.length || home)}
							<hr class="border-surface-400-500/20 my-1" />
						{/if}
						{#if home}
							<div class="flex items-baseline gap-3 text-sm">
								<span class="flex-1">Preferred climate <span class="opacity-45">(home)</span></span>
								<span class="shrink-0 text-right font-medium text-emerald-400">{name(home)}</span>
							</div>
						{/if}
						{#each parts.hab as e, j (j)}{@render effectRow(e)}{/each}
					</div>
				{/each}
			</section>
		{/if}

		<StartingCapital {draft} {data} names={{ ...names, ...data.capitalNames }} />

		<!-- Gameplay: ethic implications + civic/origin effect descriptions, with sources -->
		{#if ethicGroups.length || gameplayEffects.length || ascGates.length}
			<section class="border-surface-400-500/30 space-y-4 rounded-lg border p-4">
				<h2 class="text-xl font-semibold">Gameplay</h2>

				{#if ethicGroups.length}
					<div class="space-y-1">
						<h3 class="text-xs font-semibold tracking-wide uppercase opacity-50">
							Gameplay Implications <span class="font-normal opacity-60">(from ethics)</span>
						</h3>
						<GameplayImplications groups={ethicGroups} />
					</div>
				{/if}

				{#if ascGates.length}
					<div class="space-y-1">
						<h3 class="text-xs font-semibold tracking-wide uppercase opacity-50">
							Ascension <span class="font-normal opacity-60">(from civics &amp; origins)</span>
						</h3>
						<p class="text-sm">
							{#if ascOpen.length === ASCENSION_PATHS.length}
								All paths open
							{:else if ascOpen.length}
								Open: <span class="font-medium">{ascOpen.join(', ')}</span>
							{:else}
								<span class="text-red-300">No ascension path left</span>
							{/if}
						</p>
						<ul class="space-y-1">
							{#each ascGates as g (g.source)}
								{@const r = data.compat.ascension[g.source]}
								<li class="flex flex-wrap items-center gap-1.5 text-sm">
									<span class="opacity-80">{name(g.source)}</span>
									<span class="text-xs opacity-45">({g.kind})</span>
									<AscensionChips lock={r.lock} blocks={r.blocks} />
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if gameplayEffects.length}
					<div class="space-y-3">
						<h3 class="text-xs font-semibold tracking-wide uppercase opacity-50">
							Gameplay Effects <span class="font-normal opacity-60">
								(from civics &amp; origins)
							</span>
						</h3>
						{#each gameplayEffects as eff (eff.kind + eff.key)}
							{@const swaps = jobSwaps[eff.key] ?? []}
							{@const unlocks = data.unlocks[`${eff.kind}:${eff.key}`]}
							{@const council = eff.kind === 'civic' ? data.council[eff.key] : undefined}
							{@const boost = eff.kind === 'civic' ? boosts.get(eff.key) : undefined}
							<div class="space-y-1">
								<div class="flex flex-wrap items-center gap-1.5 text-sm font-medium">
									{eff.name}
									<span class="text-xs font-normal opacity-45">({eff.kind})</span>
									{#if swaps.length}<SwapTables {swaps} />{/if}
									{#if council}<CouncilChip position={council} />{/if}
									{#if boost}<BranchOfficeChip {boost} />{/if}
									<UnlockChips {unlocks} {names} />
									<BuildingChips buildings={data.buildings[eff.key] ?? []} />
								</div>
								<RuleText
									text={eff.description}
									refs={data.descriptionRefs[`${eff.kind}:${eff.key}`]}
									class="text-xs opacity-60"
								/>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/if}

		<!-- Ethic bonuses on a monument planet, per 100 civilians and culture workers -->
		{#if monumentRows.length}
			<section class="border-surface-400-500/30 space-y-3 rounded-lg border p-4">
				<h2 class="text-xl font-semibold">Ethic Bonuses on Monument Planets</h2>
				<p class="text-sm opacity-50">
					Per 100 workforce, on a colony with a monument, memorial, artist patron or lifecrypt. The
					building also adds the Culture Worker jobs. Civilians still get theirs in 4.6.0, although
					the patch notes say otherwise (checked in game).
				</p>
				<table class="w-full text-sm">
					<thead>
						<tr class="border-surface-400-500/40 border-b text-left">
							<th class="py-1.5 pr-4 font-medium opacity-60">Ethic</th>
							<th class="py-1.5 pr-4 font-medium opacity-60">Job</th>
							<th class="py-1.5 pr-4 font-medium opacity-60">Effect</th>
							<th class="py-1.5 text-right font-medium opacity-60">Per 100</th>
						</tr>
					</thead>
					<tbody>
						{#each monumentRows as row, i (i)}
							<tr class="border-surface-400-500/20 border-b">
								<td class="py-1.5 pr-4">
									{row.ethic}
									{#if row.fanatic}<span class="text-xs opacity-40">(fanatic)</span>{/if}
								</td>
								<td class="py-1.5 pr-4 opacity-70">{row.job}</td>
								<td class="py-1.5 pr-4 opacity-70">{row.effect}</td>
								<td
									class="py-1.5 text-right font-mono {row.good
										? 'text-emerald-400'
										: 'text-red-400'}"
								>
									{row.value}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}
	{:else}
		<p class="text-sm opacity-50">No empire loaded yet.</p>
	{/if}
</main>
