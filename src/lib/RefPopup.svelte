<script lang="ts">
	// A name in an effect text with the card of the game object behind it (`/api/ref/<object>`,
	// fetched on first hover like TechPopup's): a job's base output per 100 workforce, a job
	// group's jobs, a building's numbers, a trait's effects — for an auto-modding trait, the trait
	// it turns into for which jobs. Until the card is there, or when there is none, the game's
	// own tooltip text (`tip`).
	import type { Snippet } from 'svelte';
	import type { Job, Modifier, RefCard } from '#lib/server/db/index.ts';
	import { formatModifierValue, modifierColor, modifierLabel } from '#lib/civics.ts';
	import BuildingDetails from '#lib/BuildingDetails.svelte';
	import InfoPopup from '#lib/InfoPopup.svelte';
	import RefPopup from '#lib/RefPopup.svelte'; // itself: a name in a card opens its own card

	let {
		object,
		tip = null,
		children,
		class: cls = ''
	}: { object: string; tip?: string | null; children: Snippet; class?: string } = $props();

	// null: not asked yet · 'missing': no such object (404) · 'failed': ask again on next hover
	let card = $state<RefCard | null | 'loading' | 'missing' | 'failed'>(null);
	const load = async () => {
		if (card !== null && card !== 'failed') return;
		card = 'loading';
		try {
			const r = await fetch(`/api/ref/${encodeURIComponent(object)}`);
			card = r.ok ? ((await r.json()) as RefCard) : r.status === 404 ? 'missing' : 'failed';
		} catch {
			card = 'failed';
		}
	};

	const JOBS_SHOWN = 6; // per auto-mod row; Logic Engines alone fits 39 jobs
	const COMMA = ', ';
	const UNDERLINE = 'underline decoration-dotted decoration-1 underline-offset-2';
	// auto-mod rows showing all their jobs ("+33 more" clicked)
	let expanded = $state(new Set<string>());
	const toggleExpanded = (trait: string) => {
		const next = new Set(expanded);
		if (!next.delete(trait)) next.add(trait);
		expanded = next;
	};
	const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
	const num = (n: number) => (Number.isInteger(n) ? n : parseFloat(n.toFixed(2)));
	const resources = (j: Job) =>
		j.resources.map((r) => ({
			key: r.kind + r.resource,
			text: `${r.kind === 'produces' ? '+' : '−'}${num(r.amount)} ${titleCase(r.resource)}`,
			cls: r.kind === 'produces' ? 'text-emerald-400' : 'text-red-400'
		}));
</script>

{#snippet jobLine(j: Job)}
	<span class="font-medium">{j.name ?? titleCase(j.key)}</span>
	{#if j.category}<span class="opacity-45"> · {j.category}</span>{/if}
	<span class="flex flex-wrap gap-x-2">
		{#each resources(j) as r (r.key)}<span class={r.cls}>{r.text}</span>{/each}
	</span>
{/snippet}

{#snippet modifiers(mods: Modifier[])}
	<ul class="space-y-0.5">
		{#each mods as m (m.key)}
			<li class="flex items-baseline gap-1.5">
				<span class="font-mono font-semibold {modifierColor(m)}">{formatModifierValue(m)}</span>
				<span class="opacity-75">{modifierLabel(m)}</span>
			</li>
		{/each}
	</ul>
{/snippet}

<span role="presentation" onpointerenter={load} onfocusin={load}>
	<InfoPopup
		class={cls}
		size={typeof card === 'object' && card?.kind === 'trait' && card.autoMod.length > 0
			? 'wide'
			: 'normal'}
	>
		{@render children()}
		{#snippet content()}
			{#if card === null || card === 'loading' || card === 'missing' || card === 'failed'}
				{#if tip}<p class="whitespace-pre-line opacity-80">{tip}</p>{/if}
				{#if card === 'failed'}
					<p class="opacity-60">Could not load the details. Hover again to retry.</p>
				{:else if card !== 'missing' && !tip}
					<p class="opacity-60">Loading…</p>
				{/if}
			{:else if card.kind === 'job'}
				<div>{@render jobLine(card.job)}</div>
				<p class="opacity-50">
					{card.via ? `With ${card.via}, per` : 'Base output per'} 100 workforce.
				</p>
				{#if card.job.modifiers.length}{@render modifiers(card.job.modifiers)}{/if}
				{#if tip}<p class="whitespace-pre-line opacity-60">{tip}</p>{/if}
			{:else if card.kind === 'jobs'}
				<ul class="space-y-1">
					{#each card.jobs as j (j.key)}<li>{@render jobLine(j)}</li>{/each}
				</ul>
				<p class="opacity-50">Base output per 100 workforce.</p>
			{:else if card.kind === 'building'}
				<p class="text-sm font-semibold">{card.building.name ?? card.building.key}</p>
				<BuildingDetails building={card.building} />
			{:else}
				<p class="text-sm font-semibold">{card.name ?? card.trait.key}</p>
				{#if card.trait.modifiers.length}{@render modifiers(card.trait.modifiers)}{/if}
				{#if card.trait.effect}<p class="whitespace-pre-line opacity-75">
						{card.trait.effect}
					</p>{/if}
				{#if card.autoMod.length}
					<p class="opacity-60">Turns into, by the pop's job:</p>
					<ul class="space-y-1.5">
						{#each card.autoMod as row (row.trait)}
							{@const all = expanded.has(row.trait)}
							<li class="border-surface-400-500/20 border-t pt-1">
								<RefPopup object={`trait:${row.trait}`} class="font-medium {UNDERLINE}">
									{row.name ?? row.trait}
								</RefPopup>
								{#each row.modifiers as m (m.key)}
									<span class="ml-1">
										<span class="font-mono {modifierColor(m)}">{formatModifierValue(m)}</span>
										<span class="opacity-75">{modifierLabel(m)}</span>
									</span>
								{/each}
								<div class="opacity-70">
									{#each all ? row.jobs : row.jobs.slice(0, JOBS_SHOWN) as j, i (j.key)}{#if i}{COMMA}{/if}<RefPopup
											object={`job:${j.key}`}
											class={UNDERLINE}
										>
											{j.name}
										</RefPopup>{/each}{#if row.jobs.length > JOBS_SHOWN}{COMMA}<button
											class="underline opacity-70 hover:opacity-100"
											onclick={() => toggleExpanded(row.trait)}
										>
											{all ? 'fewer' : `+${row.jobs.length - JOBS_SHOWN} more`}
										</button>{/if}
								</div>
							</li>
						{/each}
					</ul>
				{/if}
				{#if card.trait.description}
					<p class="whitespace-pre-line opacity-55">{card.trait.description}</p>
				{/if}
			{/if}
		{/snippet}
	</InfoPopup>
</span>
