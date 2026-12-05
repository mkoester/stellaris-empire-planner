<script lang="ts">
	import type { PageData } from './$types';
	import EmpireProfileBar from '#lib/EmpireProfileBar.svelte';
	import JumpLinks from '#lib/JumpLinks.svelte';
	import RequirementChips from '#lib/RequirementChips.svelte';
	import Tip from '#lib/Tip.svelte';
	import { settings } from '#lib/settings.svelte.ts';
	import { exclusions, PACTS, shownNotes } from '#lib/pacts.ts';
	import { matches } from '#lib/traditions.ts';
	import { requirementLines } from '#lib/triggers.ts';
	import type { Trigger } from '#lib/server/db/index.ts';

	let { data }: { data: PageData } = $props();

	let query = $state('');
	const profile = $derived(settings.empireProfile);
	const names = $derived(data.names ?? {});

	const pct = (v: number | null) => (v === null ? null : `${Math.round(v * 100)} %`);
	const fmt = (n: number) => (Number.isInteger(n) ? n : parseFloat(n.toFixed(2)));
	const pretty = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

	// What the defines say each pact gives (the rest is the game's description).
	const effect = (key: string): string | null => {
		if (key === 'research_agreement' && data.defines.researchSpeed !== null)
			return `Each side researches a technology the other already has ${pct(data.defines.researchSpeed)} faster.`;
		if (key === 'commercial_pact' && data.defines.commercialShare !== null)
			return `Each side receives ${pct(data.defines.commercialShare)} of the other's trade production.`;
		return null;
	};

	const view = $derived(
		PACTS.map((p) => {
			const action = data.actions[p.form];
			const excl = exclusions(action?.possible ?? null);
			// ours as requirement chips, coloured by the planned empire
			const ours = excl.filter((e) => !e.theirs);
			const oursTrigger: Trigger = {
				op: 'and',
				args: ours.map((e) => ({ op: 'not', args: [{ leaf: e.leaf, value: e.value }] }) as Trigger)
			};
			const upkeep = p.upkeep ? (data.upkeep[p.upkeep] ?? []) : [];
			const notes = shownNotes(p.notes, data.rules);
			return {
				pact: p,
				name: p.label,
				description: action?.description ?? null,
				aiBase: action?.aiAcceptanceBase ?? null,
				effect: effect(p.key),
				ours: ours.length ? requirementLines(oursTrigger, names, profile) : [],
				oursSameSpecies: ours.some((e) => e.unlessSameSpecies),
				theirs: excl.filter((e) => e.theirs),
				upkeep,
				free: [...new Set(upkeep.flatMap((u) => u.free))],
				notes,
				visible:
					!query ||
					matches(
						[p.label, action?.description ?? '', ...notes.map((n) => n.text)].join(' '),
						query
					)
			};
		})
	);
</script>

<main class="mx-auto max-w-7xl space-y-6 p-4">
	<div class="space-y-1">
		<h1 class="text-2xl font-bold">Pacts</h1>
		<p class="max-w-3xl text-sm opacity-60">
			The agreements two empires can sign: what each does, its influence upkeep per partner, which
			civics and origins rule it out, and how readily the AI accepts it. Exclusions on your side
			follow the empire type below (red = your planned empire cannot sign it). Trust, an embassy and
			the AI's opinion decide the rest in game.
		</p>
	</div>

	<JumpLinks links={PACTS.map((p) => ({ id: p.key, label: p.label }))} />

	<EmpireProfileBar
		bind:query
		archetypeOf={data.archetypeOf}
		nomadicOrigins={data.nomadicOrigins}
		placeholder="Search pacts…"
	/>

	<section class="grid gap-3 lg:grid-cols-2">
		{#each view.filter((v) => v.visible) as v (v.pact.key)}
			<article
				id={v.pact.key}
				class="border-surface-400-500/30 flex scroll-mt-16 flex-col gap-2 rounded-lg border p-3"
			>
				<header class="flex flex-wrap items-baseline gap-2">
					<h2 class="text-lg font-semibold">{v.name}</h2>
					{#each v.upkeep as u, i (i)}
						<span class="rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] text-red-300/90">
							{fmt(u.amount)}
							{pretty(u.resource)} a month per partner
						</span>
					{/each}
					{#if v.free.length}
						<Tip text={`Free with ${v.free.join('; or with ')}`} class="text-[11px] opacity-50">
							sometimes free
						</Tip>
					{/if}
					{#if v.aiBase !== null}
						<Tip
							text="The AI's starting acceptance; its opinion of you, its attitude, trust and other terms add to it"
							class="text-[11px] opacity-50"
						>
							AI acceptance base {v.aiBase}
						</Tip>
					{/if}
				</header>
				{#if v.description}<p class="text-xs opacity-70">{v.description}</p>{/if}
				{#if v.effect}<p class="text-xs">{v.effect}</p>{/if}

				{#if v.ours.length}
					<RequirementChips label="You may not be" lines={v.ours} />
				{/if}
				{#if v.theirs.length}
					<div class="flex flex-wrap items-center gap-1 text-[11px]">
						<span class="opacity-50">They may not be</span>
						{#each v.theirs as e (e.leaf + e.value)}
							<span class="border-surface-400-500/40 rounded border px-1.5 py-0.5 opacity-80">
								<span class="opacity-60">no</span>
								{names[e.value] ?? pretty(e.value)}
							</span>
						{/each}
					</div>
				{/if}
				{#if v.oursSameSpecies}
					<p class="text-[11px] opacity-50">
						Some of these exclusions do not apply between two empires of the same species.
					</p>
				{/if}

				{#if v.notes.length}
					<ul class="list-disc space-y-1 pl-4 text-xs">
						{#each v.notes as n, i (i)}<li>{n.text}</li>{/each}
					</ul>
				{/if}
			</article>
		{/each}
	</section>
</main>
