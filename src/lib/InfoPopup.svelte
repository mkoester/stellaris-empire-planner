<script lang="ts">
	// A small chip that opens a portal'd, hoverable panel with richer content than <Tip>
	// (lists, chips) — same look as SwapTables. Clicking the chip doesn't reach the card
	// it sits on, so it never toggles a builder pick.
	//
	// A click or middle-click on the chip (a middle-click inside the panel too) pins the panel,
	// as the game locks a tooltip: it stays while the pointer goes elsewhere, so a long panel can
	// be scrolled and a name in it opens its own popup. Esc, a click outside every popup, or
	// another (middle-)click unpins it. Pinning is a controlled `open`: while pinned, Zag's close
	// requests (pointer leaving, another tooltip opening) are ignored.
	import { Tooltip } from '@skeletonlabs/skeleton-svelte';
	import type { Snippet } from 'svelte';

	let {
		children,
		content,
		class: cls = '',
		placement = 'bottom-start',
		size = 'normal',
		tag = 'span',
		pinOnClick = true
	}: {
		children: Snippet;
		content: Snippet;
		class?: string;
		placement?: 'bottom-end' | 'top-start' | 'top-end' | 'bottom-start';
		// normal: 20rem · wide: a panel with long lists, 34rem · fit: as wide as its content
		// (SwapTables' tables)
		size?: 'normal' | 'wide' | 'fit';
		tag?: 'span' | 'div'; // div: the trigger wraps block content (a card's description)
		// false: a click goes through to what the trigger sits in (a pick card's description selects
		// the card); a middle-click still pins
		pinOnClick?: boolean;
	} = $props();
	const WIDTH = { normal: 'w-80', wide: 'w-[34rem]', fit: '' };
	// Trigger and Positioner touch on purpose: a line break between them renders as a space
	// after the trigger, so a comma or colon right after it would read "Name ,".

	let open = $state(false);
	let pinned = $state(false);

	const togglePin = () => {
		pinned = !pinned;
		open = pinned;
	};
	const onClick = (e: MouseEvent) => {
		if (!pinOnClick) return;
		e.stopPropagation();
		togglePin();
	};
	// a middle-click: pin, without the browser's autoscroll
	const onMiddleDown = (e: MouseEvent) => {
		if (e.button === 1) e.preventDefault();
	};
	const onMiddleClick = (e: MouseEvent) => {
		if (e.button !== 1) return;
		e.preventDefault();
		e.stopPropagation();
		togglePin();
	};

	// While pinned: Esc, or a pointer press outside every popup and its trigger, unpins.
	const POPUP =
		'[data-scope="tooltip"][data-part="content"], [data-scope="tooltip"][data-part="trigger"]';
	$effect(() => {
		if (!pinned) return;
		const unpin = () => {
			pinned = false;
			open = false;
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') unpin();
		};
		const onDown = (e: PointerEvent) => {
			if (!(e.target as Element | null)?.closest(POPUP)) unpin();
		};
		document.addEventListener('keydown', onKey, true);
		document.addEventListener('pointerdown', onDown, true);
		return () => {
			document.removeEventListener('keydown', onKey, true);
			document.removeEventListener('pointerdown', onDown, true);
		};
	});
</script>

<Tooltip
	{open}
	onOpenChange={(d) => {
		if (!pinned) open = d.open;
	}}
	openDelay={150}
	closeDelay={200}
	interactive
	positioning={{ placement }}
>
	<Tooltip.Trigger element={trigger} /><Tooltip.Positioner>
		<Tooltip.Content
			class="z-50 max-h-[80vh] {WIDTH[
				size
			]} max-w-[92vw] space-y-2 overflow-auto rounded-lg border bg-surface-50-950 p-2.5 text-xs shadow-xl {pinned
				? 'border-primary-500/70'
				: 'border-surface-400-500/30'}"
			onmousedown={onMiddleDown}
			onauxclick={onMiddleClick}
		>
			{@render content()}
			<p class="border-surface-400-500/20 border-t pt-1 text-[10px] opacity-40">
				{pinned ? 'Pinned · Esc or click outside to close' : 'Click or middle-click to pin'}
			</p>
		</Tooltip.Content>
	</Tooltip.Positioner>
</Tooltip>

{#snippet trigger(attrs: Record<string, unknown>)}
	<svelte:element
		this={tag}
		{...attrs}
		class="cursor-help {cls}"
		role="button"
		tabindex="-1"
		onclick={onClick}
		onmousedown={onMiddleDown}
		onauxclick={onMiddleClick}
		onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && togglePin()}
	>
		{@render children()}
	</svelte:element>
{/snippet}
