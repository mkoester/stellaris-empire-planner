<script lang="ts">
	// District Specializations (zones, 4.x): per district, the specialisations its slots take and
	// what each gives — jobs and housing per district, building slots and sets, cost, requirements.
	// Rows follow the empire type and the planet kind picked here (#lib/zones.ts).
	import EmpireProfileBar from '#lib/EmpireProfileBar.svelte';
	import JumpLinks from '#lib/JumpLinks.svelte';
	import RequirementChips from '#lib/RequirementChips.svelte';
	import RuleText from '#lib/RuleText.svelte';
	import TechPopup from '#lib/TechPopup.svelte';
	import Tip from '#lib/Tip.svelte';
	import { formatModifierValue, modifierColor, modifierLabel, prettyKey } from '#lib/civics.ts';
	import { sectionId } from '#lib/sections.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { evaluate, isActive, triggerText } from '#lib/triggers.ts';
	import {
		PLANET_KINDS,
		signed,
		zoneAvailable,
		zoneEffects,
		zoneLeaf,
		zoneRequirements,
		zoneSections,
		type ZoneEffect
	} from '#lib/zones.ts';
	import type { PlanetKind, Zone } from '#lib/server/db/index.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const zd = $derived(data.zoneData);
	const names = $derived({ ...data.names, ...zd.techNames });
	const profile = $derived(settings.empireProfile);

	let query = $state('');
	let kind = $state<PlanetKind>('planet');

	const sections = $derived(zoneSections(zd.zones, zd.slots, zd.districts));

	const jobName = (job: string) => zd.jobs[job]?.name ?? prettyKey(job);
	const effectsOf = (z: Zone) => zoneEffects(z.modifiers, profile, kind, names);
	const matches = (z: Zone, q: string) =>
		!q ||
		`${z.name ?? z.key} ${z.description ?? ''} ${z.modifiers
			.map((m) => (m.key.startsWith('job_') ? jobName(m.key.slice(4, -4)) : ''))
			.join(' ')}`
			.toLowerCase()
			.includes(q);

	const view = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const shown = new Set<string>();
		return sections
			.map((s) => {
				const parts = s.parts
					.map((p) => ({
						...p,
						items: p.zones
							.map((z) => ({ zone: z, avail: zoneAvailable(z, profile) }))
							.filter(
								(v) =>
									matches(v.zone, q) &&
									(!isActive(profile) || v.avail !== false || settings.showUnavailable)
							)
					}))
					.filter((p) => p.items.length);
				return { ...s, parts, count: parts.reduce((n, p) => n + p.items.length, 0) };
			})
			.filter((s) => s.count)
			.map((s) => {
				// A zone's card shows once, where it first appears; later it is a link to that card
				// (the urban specialisations recur under every resource district's second slot).
				const parts = s.parts.map((p) => {
					const cards: typeof p.items = [];
					const links: typeof p.items = [];
					for (const v of p.items) {
						if (shown.has(v.zone.key)) links.push(v);
						else {
							shown.add(v.zone.key);
							cards.push(v);
						}
					}
					return { ...p, cards, links };
				});
				return { ...s, parts };
			});
	});

	const zoneAnchor = (key: string) => key.replace(/_/g, '-');

	// "Slot 2", "Slots 2–3"; a district with one slot just "Slot".
	const slotLabel = (slots: { index: number }[], only: boolean) =>
		only
			? 'Slot'
			: slots.length === 1
				? `Slot ${slots[0].index}`
				: `Slots ${slots.map((x) => x.index).join(', ')}`;
	const costs = (z: Zone) =>
		z.cost
			.map((c) => ({ ...c, held: evaluate(c.condition, profile, { leaf: zoneLeaf(profile) }) }))
			.filter((c) => c.held !== false);
	const days = (n: number) =>
		n % 360 === 0 ? `${n / 360} year${n === 360 ? '' : 's'}` : `${n} days`;
	const label = (e: ZoneEffect) =>
		modifierLabel({
			key: e.key,
			value: e.value,
			...(zd.labels[e.key] ?? { label: null, positiveIsGood: true, percent: null })
		});
	const mod = (e: ZoneEffect, value = e.value) => ({
		key: e.key,
		value,
		label: zd.labels[e.key]?.label ?? null,
		positiveIsGood: zd.labels[e.key]?.positiveIsGood ?? true,
		percent: zd.labels[e.key]?.percent ?? null
	});
</script>

<main class="mx-auto max-w-7xl space-y-6 p-4">
	<div class="space-y-1">
		<h1 class="text-2xl font-bold">District Specializations</h1>
		<p class="max-w-3xl text-sm opacity-60">
			Each district's specialization slots and what each specialization gives. Jobs are workforce
			per district (100 = 1 job) and scale with the district's level, as does housing; building
			slots come once per specialization. The planet kind below picks the job amounts: habitats,
			ecumenopolis-like worlds and ring worlds get their own. Requirements in green are met, red are
			not, grey depend on the planet or on things the planner can't know.
		</p>
	</div>

	<EmpireProfileBar
		bind:query
		archetypeOf={data.archetypeOf}
		nomadicOrigins={data.nomadicOrigins}
		placeholder="Search specializations and jobs…"
	/>

	<div class="flex flex-wrap items-center gap-2">
		<span class="text-xs opacity-60">Planet kind:</span>
		{#each PLANET_KINDS as k (k.key)}
			<Tip text={k.hint}>
				{#snippet trigger(a)}
					<button
						{...a}
						class="rounded px-2.5 py-1 text-xs {kind === k.key
							? 'preset-filled-primary-500'
							: 'preset-tonal hover:preset-filled-surface-500'}"
						onclick={() => (kind = k.key)}
					>
						{k.label}
					</button>
				{/snippet}
			</Tip>
		{/each}
	</div>

	<JumpLinks links={view.map((s) => ({ id: sectionId(s.id), label: s.label }))} />

	{#each view as s (s.id)}
		{@const only = s.parts.length === 1 && s.parts[0].slots.length === 1}
		<section id={sectionId(s.id)} class="scroll-mt-16 space-y-3">
			<div class="space-y-1">
				<h2 class="text-lg font-semibold">
					{s.label}
					<span class="text-sm font-normal opacity-40">· {s.count}</span>
				</h2>
				{#if s.districts.length}
					<p class="text-xs opacity-50">Also: {s.districts.join(', ')}</p>
				{/if}
			</div>
			{#each s.parts as part (part.slots[0].key)}
				<div class="space-y-2">
					<div class="flex flex-wrap items-center gap-2">
						<h3 class="text-sm font-semibold opacity-80">
							{slotLabel(part.slots, only)}{#if part !== s.parts[0]}<span
									class="font-normal opacity-60"
								>
									— also takes
								</span>{/if}
						</h3>
						{#each part.slots as slot (slot.key)}
							{@const lines = zoneRequirements(slot.unlock, names, profile)}
							{#if lines.length}
								<RequirementChips
									{lines}
									label={part.slots.length > 1
										? `Slot ${slot.index} unlocks with:`
										: 'Unlocks with:'}
								/>
							{/if}
						{/each}
					</div>
					{#if part.links.length}
						<div class="flex flex-wrap items-center gap-1 text-[11px]">
							<span class="opacity-50">
								{part.cards.length ? 'And, shown above:' : 'Shown above:'}
							</span>
							{#each part.links as { zone: z, avail } (z.key)}
								<a
									href="#{zoneAnchor(z.key)}"
									class="border-surface-400-500/40 rounded border px-1.5 py-0.5 hover:underline {avail ===
									false
										? 'opacity-40'
										: ''}"
								>
									{z.name ?? z.key}
								</a>
							{/each}
						</div>
					{/if}
					<div class="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
						{#each part.cards as { zone: z, avail } (z.key)}
							{@const effects = effectsOf(z)}
							<div
								class="border-surface-400-500/30 flex h-full flex-col gap-2 rounded-lg border p-3 {avail ===
								false
									? 'opacity-40'
									: ''}"
							>
								<h4 id={zoneAnchor(z.key)} class="scroll-mt-16 font-semibold">{z.name ?? z.key}</h4>

								<div class="flex flex-wrap gap-1 text-[11px]">
									{#each costs(z) as c, i (i)}
										<Tip
											text={c.held === null && c.condition
												? `if ${triggerText(c.condition, names)}`
												: 'cost'}
											class="rounded bg-surface-500/20 px-1.5 py-0.5 opacity-80"
										>
											{c.amount}
											{prettyKey(c.resource)}{#if c.held === null && c.condition}<span
													class="opacity-60"
												>
													({triggerText(c.condition, names)})
												</span>{/if}
										</Tip>
									{/each}
									{#if z.buildDays}
										<span class="rounded bg-surface-500/20 px-1.5 py-0.5 opacity-80">
											{days(z.buildDays)}
										</span>
									{/if}
								</div>

								{#if effects.length}
									<ul class="space-y-0.5 text-xs">
										{#each effects as e, i (i)}
											<li class="flex items-baseline justify-between gap-3">
												<span class="opacity-80">
													{#if e.job}<span class="text-sky-300/90">
															{jobName(e.job)}
														</span>{:else}{label(e)}{/if}
													{#if e.perDistrict}<span class="opacity-50">per district</span>{/if}
													{#if e.scope === 'country'}<span class="opacity-50">
															(empire-wide)
														</span>{/if}
													{#if e.condition}<span class="opacity-50">(if {e.condition})</span>{/if}
													{#if e.alt}<span class="opacity-50">
															({e.job
																? signed(e.alt.value)
																: formatModifierValue(mod(e, e.alt.value))} with
															{e.alt.when})
														</span>{/if}
													{#if e.multText}<span class="opacity-50">(× {e.multText})</span>{/if}
												</span>
												<span
													class="shrink-0 font-mono {e.job
														? 'text-sky-300/90'
														: modifierColor(mod(e))}"
												>
													{e.job ? signed(e.value) : formatModifierValue(mod(e))}
												</span>
											</li>
										{/each}
									</ul>
								{/if}

								{#if z.buildingSets}
									{@const bs = z.buildingSets}
									<div class="flex flex-wrap items-center gap-1 text-[11px]">
										<span class="opacity-50">Buildings:</span>
										{#if bs.buildings?.includes('all')}<span class="opacity-70">all</span>{/if}
										{#each bs.include ?? [] as set (set)}
											<span class="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200/90">
												{prettyKey(set)}
											</span>
										{/each}
										{#each bs.triggered ?? [] as t, i (i)}
											{#each t.include ?? [] as set (set)}
												<span class="rounded bg-violet-500/10 px-1.5 py-0.5 text-violet-200/70">
													{prettyKey(set)}
													{#if t.if}<span class="opacity-60">
															(with {triggerText(t.if, names)})
														</span>{/if}
												</span>
											{/each}
										{/each}
										{#if bs.exclude?.length}
											<Tip
												text={bs.exclude.map(prettyKey).join(', ')}
												class="rounded px-1.5 py-0.5 opacity-50"
											>
												not {bs.exclude.length} sets
											</Tip>
										{/if}
									</div>
								{/if}

								<RequirementChips
									lines={zoneRequirements(z.potential, names, profile)}
									label="Needs:"
								/>
								<RequirementChips
									lines={zoneRequirements(z.unlock, names, profile)}
									label="Unlocks with:"
								/>
								{#if z.tech}
									<div class="text-[11px]">
										<span class="opacity-50">Tech card:</span>
										<TechPopup tech={z.tech} class="underline decoration-dotted underline-offset-2">
											{zd.techNames[z.tech] ?? prettyKey(z.tech)}
										</TechPopup>
									</div>
								{/if}

								{#if z.description}
									<RuleText text={z.description} class="mt-auto text-xs opacity-55" />
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</section>
	{/each}
</main>
