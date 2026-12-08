<script lang="ts">
	// Hover trigger → a popup with one diff table per swap.
	// Each table: rows = original / replacement, columns = the input/output stats that change.
	// Default trigger is the orange "Replaces" badge; pass `children` to use custom trigger
	// content (e.g. wrap a card's description text) — both surface the same tables. An
	// InfoPopup: it pins like the others, and each job name opens the job's card.
	import type { JobSwap } from '#lib/server/db/index.ts';
	import type { Snippet } from 'svelte';
	import { swapTable } from '#lib/jobs.ts';
	import InfoPopup from '#lib/InfoPopup.svelte';
	import RefPopup from '#lib/RefPopup.svelte';

	let {
		swaps,
		children,
		triggerClass,
		placement = 'bottom-end'
	}: {
		swaps: JobSwap[];
		children?: Snippet;
		triggerClass?: string;
		placement?: 'bottom-end' | 'top-start' | 'top-end' | 'bottom-start';
	} = $props();
	const tables = $derived(swaps.map((s) => ({ swap: s, ...swapTable(s) })));
	const UNDERLINE = 'underline decoration-dotted decoration-1 underline-offset-2';
</script>

{#snippet job(key: string, name: string)}
	<RefPopup object={`job:${key}`} class={UNDERLINE}>{name}</RefPopup>
{/snippet}

<InfoPopup
	{placement}
	size="fit"
	tag={children ? 'div' : 'span'}
	pinOnClick={!children}
	class={children
		? (triggerClass ?? '')
		: 'rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-medium text-orange-200'}
>
	{#if children}{@render children()}{:else}Replaces{/if}
	{#snippet content()}
		{#each tables as t, i (i)}
			{#if t.columns.length}
				<table class="border-collapse">
					<thead>
						<tr class="opacity-55">
							<th class="px-2 py-0.5 text-left font-medium"></th>
							{#each t.columns as c (c.label)}
								<th class="px-2 py-0.5 text-right font-medium whitespace-nowrap">{c.label}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						<tr class="border-surface-400-500/20 border-t">
							<td class="px-2 py-0.5 font-medium whitespace-nowrap">
								{@render job(t.swap.baseJob, t.baseName)}
							</td>
							{#each t.columns as c (c.label)}
								<td class="px-2 py-0.5 text-right font-mono {c.base.cls}">{c.base.text}</td>
							{/each}
						</tr>
						<tr>
							<td class="px-2 py-0.5 font-medium whitespace-nowrap">
								{@render job(t.swap.swappedJob, t.swappedName)}
							</td>
							{#each t.columns as c (c.label)}
								<td class="px-2 py-0.5 text-right font-mono {c.swapped.cls}">{c.swapped.text}</td>
							{/each}
						</tr>
					</tbody>
				</table>
			{:else}
				<div class="flex items-baseline gap-2">
					<span class="font-medium">
						{@render job(t.swap.baseJob, t.baseName)} → {@render job(
							t.swap.swappedJob,
							t.swappedName
						)}
					</span>
					<span class="opacity-50">no input/output changes</span>
				</div>
			{/if}
		{/each}
	{/snippet}
</InfoPopup>
