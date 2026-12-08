<script lang="ts">
	import type { PageData } from './$types';
	import type { PlanetClass } from '#lib/server/db/index.ts';
	import { groupPlanetClasses, climateBadge } from '#lib/planets.ts';
	import { ARKSHIP, empire } from '#lib/empire.svelte.ts';
	import TechPopup from '#lib/TechPopup.svelte';
	import Tip from '#lib/Tip.svelte';
	import PlanetInfoPopup from '#lib/PlanetInfoPopup.svelte';
	import PickCard from '#lib/PickCard.svelte';
	import { compatChecker } from '#lib/compat.ts';
	import { conflictClass } from '#lib/conflict.ts';
	import CapitalContributions from '#lib/CapitalContributions.svelte';
	import { completeDraft, contributionRows, isHomeworld, mentioned } from '#lib/startCapital.ts';

	let { data }: { data: PageData } = $props();
	const groups = $derived(groupPlanetClasses(data.planetClasses as PlanetClass[]));
	// what an Arkship homeworld starts with when no type is picked
	const DEFAULT_ARKSHIP = 'civilian_arkship_tier_1';
	const initializers = $derived(data.initializers);
	const draft = $derived(empire.draft);
	// Debug: render selectable cards as plain elements so their text can be copied.
	const debug = $derived(data.debugDisableSelection);
	// Cross-section conflicts (warn only — see #lib/compat): civic/origin/trait homeworld gates.
	const compat = $derived(compatChecker(empire.draft, data));
	// What each homeworld the setup scripts test adds to the starting capital. An origin that
	// forces another world is dropped for the row (the default origin stands in).
	const capitalRows = $derived.by(() => {
		const tested = mentioned(data.gameStartScripts, ['is_planet_class']);
		const forced = (o: string | null) => (o ? (data.originStarts[o]?.world ?? null) : null);
		return contributionRows(
			(data.planetClasses as PlanetClass[])
				.filter((pc) => tested.has(pc.key) || pc.key === 'pc_volcanic')
				.map((pc) => ({
					key: pc.key,
					label: pc.name ?? pc.key,
					active: draft.planetClass === pc.key,
					apply: (d) => ({
						...d,
						planetClass: pc.key,
						origin: forced(d.origin) && forced(d.origin) !== pc.key ? null : d.origin
					}),
					own: (r) => isHomeworld(r, pc.key)
				})),
			empire.draft,
			data
		);
	});
</script>

<main class="mx-auto max-w-7xl space-y-6 p-4">
	<h1 class="text-2xl font-bold">Planets</h1>

	<p class="max-w-3xl text-sm opacity-60">
		The world types your empire can settle. A species has full habitability on its
		<strong>preferred climate</strong>, reduced on others in the same family (wet / dry / cold), and
		least on a different family — so the climate group, not the individual world, drives
		habitability.
	</p>

	<!-- Home system (starting solar-system initializer) -->
	<section class="border-surface-400-500/30 space-y-2 rounded-lg border p-4">
		<div>
			<h2 class="text-lg font-semibold">Home system</h2>
			<p class="text-xs opacity-50">
				The starting system. Most empires leave this random; a few origins need a specific one.
			</p>
		</div>
		<label class="flex max-w-xs flex-col gap-1 text-sm">
			<span class="opacity-60">Starting system</span>
			<select
				class="select"
				value={draft.initializer}
				onchange={(e) => empire.setInitializer(e.currentTarget.value)}
			>
				<option value="">Default (random)</option>
				{#each initializers as init (init.key)}
					<option value={init.key}>{init.name || init.key}</option>
				{/each}
			</select>
		</label>
	</section>

	<!-- Arkship type: a nomad empire picks which arkship it starts on -->
	{#if draft.planetClass === ARKSHIP}
		<section class="space-y-2 rounded-lg border border-primary-500/40 p-4">
			<div>
				<h2 class="text-lg font-semibold">Arkship type</h2>
				<p class="text-xs opacity-50">
					The arkship your nomads start on; the game grants its technology at the start. No pick:
					the game's default, a Civilian Arkship.
				</p>
			</div>
			<div class="flex flex-wrap gap-2">
				{#each data.arkshipTypes as a (a.shipSize)}
					{@const selected = (draft.shipSize ?? DEFAULT_ARKSHIP) === a.shipSize}
					<PickCard
						class="flex flex-col items-start gap-0.5 rounded border px-3 py-2 text-sm transition-colors {selected
							? 'border-primary-500 bg-primary-500/10'
							: 'border-surface-400-500/30 hover:border-surface-400-500/60'}"
						{debug}
						{selected}
						label={a.name ?? a.shipSize}
						onToggle={() => empire.setShipSize(a.shipSize)}
					>
						<span class="font-medium">{a.name ?? a.shipSize}</span>
						<span class="text-xs opacity-70">
							starts with <TechPopup
								tech={a.tech}
								class="underline decoration-dotted decoration-1 underline-offset-2"
							>
								{a.techName ?? a.tech}
							</TechPopup>
						</span>
					</PickCard>
				{/each}
			</div>
		</section>
	{/if}

	{#each groups as group (group.label)}
		<section class="space-y-2">
			<h2 class="text-lg font-semibold">
				{group.label}
				<span class="text-sm font-normal opacity-40">· {group.items.length}</span>
			</h2>
			{#if group.note}<p class="text-xs opacity-45">{group.note}</p>{/if}

			<div class="flex flex-wrap gap-2">
				{#each group.items as pc (pc.key)}
					{@const selected = empire.draft.planetClass === pc.key}
					{@const warn = pc.colonizable ? compat.reasons('planet_class', pc.key) : []}
					{#if pc.colonizable}
						<Tip
							text={debug
								? undefined
								: [...warn.map((r) => `⚠ ${r}`), 'Set as homeworld'].join('\n')}
						>
							{#snippet trigger(a)}
								<PickCard
									{...a}
									class="flex items-center gap-1.5 rounded border px-2 py-1 text-sm transition-colors {selected
										? 'border-primary-500 bg-primary-500/10'
										: 'border-surface-400-500/30 hover:border-surface-400-500/60'} {conflictClass(
										warn,
										selected
									)}"
									{debug}
									{selected}
									label={pc.name ?? pc.key}
									onToggle={() => empire.setPlanetClass(selected ? null : pc.key)}
								>
									{pc.name ?? pc.key}
									{#if pc.climate}
										<span class="rounded px-1 text-[10px] {climateBadge(pc.climate)}">
											{pc.climate}
										</span>
									{/if}
									{#if pc.isStandard}
										<Tip text="A default startable climate" class="text-[10px] opacity-40">
											start
										</Tip>
									{/if}
									{#if data.planetInfo.info[pc.key]}
										<PlanetInfoPopup
											name={pc.name ?? pc.key}
											info={data.planetInfo.info[pc.key]}
											names={data.planetInfo.names}
										/>
									{/if}
								</PickCard>
							{/snippet}
						</Tip>
					{:else}
						<span
							class="border-surface-400-500/30 flex items-center gap-1.5 rounded border px-2 py-1 text-sm opacity-55"
						>
							{pc.name ?? pc.key}
						</span>
					{/if}
				{/each}
			</div>
		</section>
	{/each}
	<CapitalContributions
		rows={capitalRows}
		assumed={completeDraft(empire.draft, data).assumed}
		names={{ ...data.names, ...data.capitalNames }}
		buildings={data.capitalBuildings}
		pick="Homeworld"
	/>
</main>
