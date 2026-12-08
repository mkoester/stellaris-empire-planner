<script lang="ts">
	// Render an effect description whose rules are newline-separated (preserved from
	// the game tooltip). Layout follows the global setting: inline " | " or one per
	// line. A single-rule (prose) description just renders as a paragraph. Names `refs`
	// lists (the extraction's description_ref) are underlined: a technology opens its card, a
	// job, building or trait its RefPopup, anything else the game's tooltip text.
	import { settings } from '#lib/settings.svelte.ts';
	import LinkedText from '#lib/LinkedText.svelte';
	import type { TextRef } from '#lib/textRefs.ts';

	let {
		text,
		refs,
		class: cls = ''
	}: { text: string; refs?: TextRef[]; class?: string } = $props();

	const rules = $derived(
		text
			.split('\n')
			.map((r) => r.replace(/^[-•]\s*/, '').trim())
			.filter(Boolean)
	);
	const SEP = ' | ';
</script>

{#snippet rule(r: string)}<LinkedText text={r} {refs} />{/snippet}

{#if rules.length <= 1}
	<p class={cls}>{@render rule(rules[0] ?? '')}</p>
{:else if settings.ruleLayout === 'lines'}
	<ul class="{cls} list-disc space-y-0.5 pl-4">
		{#each rules as r, i (i)}<li>{@render rule(r)}</li>{/each}
	</ul>
{:else}
	<p class={cls}>
		{#each rules as r, i (i)}{#if i}{SEP}{/if}{@render rule(r)}{/each}
	</p>
{/if}
