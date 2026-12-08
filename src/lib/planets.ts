// Presentation helpers for the /planets reference. Pure data → display logic.
import type { PlanetClass, Trigger } from '#lib/server/db/index.ts';
import { positiveLeaves } from '#lib/triggers.ts';

export interface PlanetGroup {
	label: string;
	note: string | null;
	items: PlanetClass[];
}

// Group planet classes for display: the three standard climate families (which
// determine habitability), then special/engineered colonizable worlds, then the
// uninhabitable system bodies.
export function groupPlanetClasses(classes: PlanetClass[]): PlanetGroup[] {
	const wet: PlanetClass[] = [];
	const dry: PlanetClass[] = [];
	const cold: PlanetClass[] = [];
	const special: PlanetClass[] = [];
	const uninhab: PlanetClass[] = [];
	for (const c of classes) {
		if (!c.colonizable) uninhab.push(c);
		else if (c.isStandard && c.climate === 'wet') wet.push(c);
		else if (c.isStandard && c.climate === 'dry') dry.push(c);
		else if (c.isStandard && c.climate === 'cold') cold.push(c);
		else special.push(c);
	}
	return (
		[
			{ label: 'Wet climates', note: null, items: wet },
			{ label: 'Dry climates', note: null, items: dry },
			{ label: 'Cold climates', note: null, items: cold },
			{
				label: 'Special & engineered worlds',
				note: 'Colonizable, but outside the standard climate system.',
				items: special
			},
			{
				label: 'Uninhabitable bodies',
				note: 'Not colonizable as-is (some are terraformable or mineable).',
				items: uninhab
			}
		] satisfies PlanetGroup[]
	).filter((g) => g.items.length > 0);
}

// Tailwind classes for a climate chip.
export function climateBadge(climate: string | null): string {
	switch (climate) {
		case 'wet':
			return 'bg-sky-500/15 text-sky-300/90';
		case 'dry':
			return 'bg-amber-500/15 text-amber-300/90';
		case 'cold':
			return 'bg-cyan-500/15 text-cyan-300/90';
		default:
			return 'bg-surface-500/20 opacity-60';
	}
}

// ── How a special world is reached ──────────────────────────────────────────────

export interface TerraformLink {
	from: string;
	condition: Trigger | null; // shown as missing in game (a technology)
	potential: Trigger | null; // hides the link unless met (an ascension perk)
	energy: number | null;
	days: number | null;
}
export type NeedKind = 'ascension_perk' | 'technology' | 'origin';
export interface TerraformRoute {
	needs: { kind: NeedKind; key: string }[]; // every one of them; none = any empire
	from: string[]; // planet classes, in the links' order
	energy: [number, number] | null; // base cost, lowest and highest over `from`
	days: [number, number] | null;
}

const NEED_LEAVES: [string, NeedKind][] = [
	['has_ascension_perk', 'ascension_perk'],
	['has_technology', 'technology'],
	['has_origin', 'origin']
];
const span = (xs: (number | null)[]): [number, number] | null => {
	const v = xs.filter((x): x is number => x !== null);
	return v.length ? [Math.min(...v), Math.max(...v)] : null;
};

// A class's terraforming links, grouped by what they require: the ascension perks, techs and
// origins either trigger names outside a `not` (World Shaper for Gaia; a link open to anyone
// needs only its tech). An `or` with a rarer alternative (Gaia's Terraforming Nucleus flag)
// still lists the perk — the common way there.
export function groupTerraform(links: TerraformLink[]): TerraformRoute[] {
	const groups = new Map<string, { needs: TerraformRoute['needs']; links: TerraformLink[] }>();
	for (const l of links) {
		const needs = NEED_LEAVES.flatMap(([leaf, kind]) =>
			[...new Set([l.condition, l.potential].flatMap((t) => positiveLeaves(t, leaf)))]
				.sort()
				.map((key) => ({ kind, key }))
		);
		const id = needs.map((n) => `${n.kind}:${n.key}`).join(',');
		(groups.get(id) ?? groups.set(id, { needs, links: [] }).get(id)!).links.push(l);
	}
	return [...groups.values()].map((g) => ({
		needs: g.needs,
		from: [...new Set(g.links.map((l) => l.from))],
		energy: span(g.links.map((l) => l.energy)),
		days: span(g.links.map((l) => l.days))
	}));
}
