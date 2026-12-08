<script lang="ts">
	// A text whose names (`refs`) open what they name, nested popups included: a technology its
	// card (TechPopup), a job, job group, building or trait its RefPopup card, anything else the
	// game's tooltip text. RuleText renders each rule with it; the tech card its facts and lines.
	import Tip from '#lib/Tip.svelte';
	import TechPopup from '#lib/TechPopup.svelte';
	import RefPopup from '#lib/RefPopup.svelte';
	import { splitRefs, type TextRef } from '#lib/textRefs.ts';

	let { text, refs }: { text: string; refs?: TextRef[] } = $props();
	const UNDERLINE = 'underline decoration-dotted decoration-1 underline-offset-2';
</script>

{#each splitRefs(text, refs) as seg, i (i)}{#if seg.object?.startsWith('technology:')}<TechPopup
			tech={seg.object.slice('technology:'.length)}
			class={UNDERLINE}
		>
			{seg.text}
		</TechPopup>{:else if seg.object}<RefPopup object={seg.object} tip={seg.tip} class={UNDERLINE}>
			{seg.text}
		</RefPopup>{:else if seg.tip}<Tip text={seg.tip} class={UNDERLINE}>
			{seg.text}
		</Tip>{:else}{seg.text}{/if}{/each}
