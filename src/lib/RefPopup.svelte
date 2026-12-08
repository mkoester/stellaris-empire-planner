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
	<InfoPopup class={cls}>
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
				<p class="opacity-50">Base output per 100 workforce.</p>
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
					<table class="w-full">
						<tbody>
							{#each card.autoMod as row (row.trait)}
								<tr class="border-surface-400-500/20 border-t align-top">
									<td class="py-1 pr-2 font-medium whitespace-nowrap">{row.name ?? row.trait}</td>
									<td class="py-1 pr-2">
										{#each row.modifiers as m (m.key)}
											<div class="whitespace-nowrap">
												<span class="font-mono {modifierColor(m)}">{formatModifierValue(m)}</span>
												<span class="opacity-75">{modifierLabel(m)}</span>
											</div>
										{/each}
									</td>
									<td class="py-1 opacity-60">
										{row.jobs.slice(0, JOBS_SHOWN).join(', ')}{row.jobs.length > JOBS_SHOWN
											? `, +${row.jobs.length - JOBS_SHOWN} more`
											: ''}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
				{#if card.trait.description}
					<p class="whitespace-pre-line opacity-55">{card.trait.description}</p>
				{/if}
			{/if}
		{/snippet}
	</InfoPopup>
</span>
