<script lang="ts">
	// A tech's name with its card as a popup — what the game's research card shows: tier, cost,
	// what it needs and leads to, its modifiers and unlocks, the flavour text last. The card is
	// fetched on first hover (`/api/tech/<key>`), so a page carries none. The empire dashboard shows
	// the same card (both build it with `#lib/techCard.ts`).
	import type { Snippet } from 'svelte';
	import { formatModifierValue, modifierColor, modifierLabel } from '#lib/civics.ts';
	import InfoPopup from '#lib/InfoPopup.svelte';
	import LinkedText from '#lib/LinkedText.svelte'; // techs and buildings in it open their cards
	import type { TechCard } from '#lib/server/db/tech.ts';

	let {
		tech,
		children,
		class: cls = ''
	}: { tech: string; children: Snippet; class?: string } = $props();

	// null: not asked yet · 'missing': the DB has no such tech (404) · 'failed': the request did
	// not get through, so the next hover asks again
	let card = $state<TechCard | null | 'loading' | 'missing' | 'failed'>(null);
	const load = async () => {
		if (card !== null && card !== 'failed') return;
		card = 'loading';
		try {
			const r = await fetch(`/api/tech/${encodeURIComponent(tech)}`);
			card = r.ok ? ((await r.json()) as TechCard) : r.status === 404 ? 'missing' : 'failed';
		} catch {
			card = 'failed';
		}
	};
</script>

<span role="presentation" onpointerenter={load} onfocusin={load}>
	<InfoPopup class={cls}>
		{@render children()}
		{#snippet content()}
			{#if card === null || card === 'loading'}
				<p class="opacity-60">Loading…</p>
			{:else if card === 'missing'}
				<p class="opacity-60">No card for this tech.</p>
			{:else if card === 'failed'}
				<p class="opacity-60">Could not load this tech's card. Hover again to retry.</p>
			{:else}
				<p class="text-sm font-semibold">{card.title}</p>
				{#if card.facts.length}<p class="opacity-60">
						<LinkedText text={card.facts.join(' · ')} refs={card.links} />
					</p>{/if}
				{#if card.modifiers.length}
					<ul class="space-y-0.5">
						{#each card.modifiers as m (m.key)}
							<li class="flex items-baseline gap-1.5">
								<span class="font-mono font-semibold {modifierColor(m)}">
									{formatModifierValue(m)}
								</span>
								<span class="opacity-75">{modifierLabel(m)}</span>
							</li>
						{/each}
					</ul>
				{/if}
				{#if card.unlocks.length}
					<ul class="space-y-0.5 opacity-80">
						{#each card.unlocks as u, i (i)}<li>
								<LinkedText text={u} refs={card.links} />
							</li>{/each}
					</ul>
				{/if}
				{#if card.description}<p class="italic opacity-60">{card.description}</p>{/if}
			{/if}
		{/snippet}
	</InfoPopup>
</span>
