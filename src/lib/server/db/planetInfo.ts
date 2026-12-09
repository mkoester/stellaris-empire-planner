// What a planet class gives and how it is reached (Planets page): its description and own
// modifiers (planet_class_modifier), its terraforming routes (terraform_link), the decisions and
// megastructures that create or convert into it (planet_class_source), and the origins that start
// on it (origin.starting_colony).
import { db } from './client';
import { percentOf } from './percent';
import type { Modifier } from './types';
import type { Trigger } from './traditions';
import { groupTerraform, type NeedKind, type TerraformRoute } from '#lib/planets.ts';
import { positiveLeaves } from '#lib/triggers.ts';

export interface PlanetSource {
	kind: 'decision' | 'megastructure';
	key: string;
	name: string | null;
	needs: { kind: NeedKind; key: string }[]; // a decision's perks, techs and origins
}
export interface PlanetInfo {
	description: string | null;
	modifiers: Modifier[];
	terraform: TerraformRoute[];
	sources: PlanetSource[];
	origins: string[]; // origin keys
}

const parse = (j: string | null): Trigger | null => (j ? (JSON.parse(j) as Trigger) : null);
const NEEDS: [string, NeedKind][] = [
	['has_ascension_perk', 'ascension_perk'],
	['has_technology', 'technology'],
	['has_origin', 'origin']
];

/** Per planet class key; `names` names every class, perk, tech and origin the info mentions. */
export function loadPlanetInfo(): {
	info: Record<string, PlanetInfo>;
	names: Record<string, string>;
} {
	const d = db();
	const info: Record<string, PlanetInfo> = {};
	const get = (pc: string) =>
		(info[pc] ??= { description: null, modifiers: [], terraform: [], sources: [], origins: [] });

	for (const r of d
		.prepare('SELECT key, description FROM planet_class WHERE colonizable = 1')
		.all() as { key: string; description: string | null }[])
		get(r.key).description = r.description;

	for (const r of d
		.prepare(
			`SELECT m.planet_class, m.modifier_key, m.modifier_value, ml.label, ml.positive_is_good
			 FROM planet_class_modifier m LEFT JOIN modifier_label ml ON ml.modifier_key = m.modifier_key
			 ORDER BY m.planet_class, m.sort_order`
		)
		.all() as {
		planet_class: string;
		modifier_key: string;
		modifier_value: number;
		label: string | null;
		positive_is_good: number | null;
	}[])
		get(r.planet_class).modifiers.push({
			key: r.modifier_key,
			value: r.modifier_value,
			label: r.label,
			positiveIsGood: r.positive_is_good !== 0,
			percent: percentOf(r.modifier_key)
		});

	const links = new Map<string, Parameters<typeof groupTerraform>[0]>();
	for (const r of d
		.prepare(
			`SELECT from_class, to_class, condition_json, potential_json, duration, energy_cost
			 FROM terraform_link ORDER BY sort_order`
		)
		.all() as {
		from_class: string;
		to_class: string;
		condition_json: string | null;
		potential_json: string | null;
		duration: number | null;
		energy_cost: number | null;
	}[])
		(links.get(r.to_class) ?? links.set(r.to_class, []).get(r.to_class)!).push({
			from: r.from_class,
			condition: parse(r.condition_json),
			potential: parse(r.potential_json),
			energy: r.energy_cost,
			days: r.duration
		});
	for (const [pc, l] of links) if (info[pc]) info[pc].terraform = groupTerraform(l);

	for (const r of d
		.prepare(
			`SELECT s.planet_class, s.kind, s.source_key, s.name, dc.potential_json, dc.allow_json
			 FROM planet_class_source s LEFT JOIN decision dc ON s.kind = 'decision' AND dc.key = s.source_key
			 ORDER BY s.planet_class, s.sort_order`
		)
		.all() as {
		planet_class: string;
		kind: PlanetSource['kind'];
		source_key: string;
		name: string | null;
		potential_json: string | null;
		allow_json: string | null;
	}[]) {
		if (!info[r.planet_class]) continue;
		const triggers = [parse(r.potential_json), parse(r.allow_json)];
		const needs = NEEDS.flatMap(([leaf, kind]) =>
			[...new Set(triggers.flatMap((t) => positiveLeaves(t, leaf)))]
				.sort()
				.map((key) => ({ kind, key }))
		);
		// one megastructure's several stages build the same world: list its name once
		const src = info[r.planet_class].sources;
		if (!src.some((s) => s.kind === r.kind && s.name && s.name === r.name))
			src.push({ kind: r.kind, key: r.source_key, name: r.name, needs });
	}

	for (const r of d
		.prepare(
			'SELECT key, starting_colony FROM origin WHERE starting_colony IS NOT NULL AND selectable = 1 ORDER BY sort_order'
		)
		.all() as { key: string; starting_colony: string }[])
		info[r.starting_colony]?.origins.push(r.key);

	// names for what the info mentions: planet classes, perks, techs, origins
	const names: Record<string, string> = {};
	const add = (sql: string) => {
		for (const r of d.prepare(sql).all() as { key: string; name: string | null }[])
			if (r.name) names[r.key] = r.name;
	};
	add('SELECT key, name FROM planet_class');
	add('SELECT key, name FROM ascension_perk');
	add('SELECT key, label AS name FROM technology');
	add('SELECT key, name FROM origin');
	return { info, names };
}
