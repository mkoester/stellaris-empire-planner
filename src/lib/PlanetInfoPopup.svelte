<script lang="ts">
	// A planet class's details on its Planets card: what a colony there gets, and how to get
	// one — the origins that start on it, terraforming (from which classes, needing what, at what
	// base cost and time), and the decisions and megastructures that create or convert one.
	import type { PlanetInfo } from '#lib/server/db/index.ts';
	import { formatModifierValue, modifierColor, modifierLabel } from '#lib/civics.ts';
	import InfoPopup from '#lib/InfoPopup.svelte';
	import TechPopup from '#lib/TechPopup.svelte';

	let { name, info, names }: { name: string; info: PlanetInfo; names: Record<string, string> } =
		$props();

	// a key the game names nowhere (pc_gray_goo) made readable
	const n = (key: string) =>
		names[key] ??
		key
			.replace(/^pc_/, '')
			.replace(/_/g, ' ')
			.replace(/\b\w/g, (c) => c.toUpperCase());
	// two classes of one name (both Barren Worlds) once
	const list = (keys: string[]) => [...new Set(keys.map(n))].join(', ');
	const range = ([a, b]: [number, number], unit: string) =>
		`${a === b ? a.toLocaleString('en') : `${a.toLocaleString('en')}–${b.toLocaleString('en')}`} ${unit}`;
	const KIND = { ascension_perk: 'ascension perk', technology: 'tech', origin: 'origin' };
	const UNDERLINE = 'underline decoration-dotted decoration-1 underline-offset-2';
	const COMMA = ', ';
	const routes = $derived(info.origins.length + info.terraform.length + info.sources.length);
</script>

{#snippet needs(list: PlanetInfo['terraform'][number]['needs'])}
	{#if list.length}
		<span class="opacity-60">needs</span>
		{#each list as x, i (x.kind + x.key)}{#if i}{COMMA}{/if}{#if x.kind === 'technology'}<TechPopup
					tech={x.key}
					class={UNDERLINE}
				>
					{n(x.key)}
				</TechPopup>{:else}<span class="font-medium">{n(x.key)}</span>{/if}<span class="opacity-45">
				{` (${KIND[x.kind]})`}
			</span>{/each}
	{/if}
{/snippet}

<InfoPopup
	size="wide"
	class="rounded px-1 text-[10px] opacity-60 hover:bg-surface-500/20 hover:opacity-100"
>
	info
	{#snippet content()}
		<p class="text-sm font-semibold">{name}</p>
		{#if info.modifiers.length}
			<ul class="space-y-0.5">
				{#each info.modifiers as m (m.key)}
					<li class="flex items-baseline gap-1.5">
						<span class="font-mono font-semibold {modifierColor(m)}">{formatModifierValue(m)}</span>
						<span class="opacity-75">{modifierLabel(m)}</span>
					</li>
				{/each}
			</ul>
		{/if}

		<p class="text-[10px] uppercase opacity-45">How to get one</p>
		{#if !routes}
			<p class="opacity-60">
				No origin, terraforming, decision or megastructure leads here: events or other scripts only.
			</p>
		{/if}
		{#if info.origins.length}
			<p>
				<span class="opacity-60">Start on one:</span>
				{list(info.origins)} <span class="opacity-45">(origin)</span>
			</p>
		{/if}
		{#each info.terraform as r, i (i)}
			<div>
				<span class="opacity-60">Terraform from</span>
				{list(r.from)}
				<div class="pl-3">
					{@render needs(r.needs)}
					{#if r.energy || r.days}
						<span class="opacity-60">
							{r.needs.length ? ' · ' : ''}{[
								r.energy ? range(r.energy, 'Energy') : null,
								r.days ? range(r.days, 'days') : null
							]
								.filter(Boolean)
								.join(', ')} (base)
						</span>
					{/if}
				</div>
			</div>
		{/each}
		{#each info.sources as s (s.kind + s.key)}
			<div>
				<span class="opacity-60">{s.kind === 'decision' ? 'Decision' : 'Megastructure'}:</span>
				<span class="font-medium">{s.name ?? s.key}</span>
				{#if s.needs.length}<div class="pl-3">{@render needs(s.needs)}</div>{/if}
			</div>
		{/each}

		{#if info.description}
			<p class="whitespace-pre-line opacity-55">{info.description}</p>
		{/if}
	{/snippet}
</InfoPopup>
