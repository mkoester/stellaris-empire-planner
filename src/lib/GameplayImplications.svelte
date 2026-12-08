<script lang="ts">
	// The selected ethics' consequences, grouped by area (`groupGameplay`): Government, Policies by
	// category, Species Rights, … A name with a game description is underlined and shows it on hover.
	// Separators are expressions: Svelte drops plain whitespace at the edges of a block. Each Tip
	// sits in an `inline-flex` span, which hides the space Tip renders after its trigger.
	import Tip from '#lib/Tip.svelte';
	import type { GameplayGroup, GameplayItem } from '#lib/ethics.ts';

	let { groups }: { groups: GameplayGroup[] } = $props();

	// One "(from …)" per line when every item on it comes from the same ethics.
	const sameSources = (items: GameplayItem[]) =>
		items.every((i) => i.sources.join() === items[0].sources.join());
	const tipClass = (tip: string | null) =>
		tip ? 'underline decoration-dotted decoration-1 underline-offset-2' : '';
	const COLON = ': ';
	const COMMA = ', ';
	const from = (sources: string[]) => ` (from ${sources.join(', ')})`;
</script>

<div class="space-y-2.5">
	{#each groups as g (g.id)}
		<div class="space-y-1">
			<h4 class="text-sm font-medium opacity-90">{g.label}</h4>
			{#each g.subgroups as s (s.id)}
				{#if s.label}
					<div class="pl-3 text-[11px] tracking-wide uppercase opacity-45">{s.label}</div>
				{/if}
				<ul class="space-y-0.5 {s.label ? 'pl-6' : 'pl-3'}">
					{#each s.lines as l (l.id)}
						{@const one = sameSources(l.items)}
						<li class="text-sm">
							{#if l.title}<span class="inline-flex">
									<Tip text={l.titleTip} class="opacity-90 {tipClass(l.titleTip)}">
										{l.title}
									</Tip>
								</span>{COLON}{/if}
							{#if l.verb}<span class="opacity-55">{l.verb + ' '}</span>{/if}
							{#each l.items as it, i (it.id)}{#if i}{COMMA}{/if}<span class="inline-flex">
									<Tip text={it.tip} class="opacity-80 {tipClass(it.tip)}">
										{it.label}
									</Tip>
								</span>{#if !one}<span class="text-xs opacity-45">
										{from(it.sources)}
									</span>{/if}{/each}{#if one}<span class="text-xs opacity-45">
									{from(l.items[0].sources)}
								</span>{/if}
						</li>
					{/each}
				</ul>
			{/each}
		</div>
	{/each}
</div>
