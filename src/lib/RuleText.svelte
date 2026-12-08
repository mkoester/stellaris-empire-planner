<script lang="ts">
	// Render an effect description whose rules are newline-separated (preserved from
	// the game tooltip). Layout follows the global setting: inline " | " or one per
	// line. A single-rule (prose) description just renders as a paragraph. Names `refs`
	// lists (the extraction's description_ref) are underlined and show the game's tooltip.
	import { settings } from '#lib/settings.svelte.ts';
	import Tip from '#lib/Tip.svelte';
	import { splitRefs, type TextRef } from '#lib/textRefs.ts';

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

{#snippet rule(r: string)}
	{#each splitRefs(r, refs) as seg, i (i)}{#if seg.tip}<Tip
				text={seg.tip}
				class="underline decoration-dotted decoration-1 underline-offset-2"
			>
				{seg.text}
			</Tip>{:else}{seg.text}{/if}{/each}
{/snippet}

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
