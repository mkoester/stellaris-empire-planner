// Zones (district specialisations) and the zone slots districts offer, for the District
// Specializations page. Data DB tables zone, zone_modifier, zone_resource, zone_slot,
// district_zone_slot (stellaris-data-extraction extractor/zones.py).
import { db } from './client';
import { percentOf } from './percent';
import { loadJobs, type JobResource } from './jobs';
import type { Trigger } from './traditions';

export type PlanetKind = 'planet' | 'habitat' | 'ecumenopolis' | 'ring_world';

// One modifier of one of a zone's modifier blocks. Jobs are `job_<x>_add` (workforce).
export interface ZoneModifierRow {
	key: string;
	value: number; // times the block's multipliers
	perDistrict: boolean; // multiplied by the district level
	scope: 'planet' | 'country';
	planet: PlanetKind | null; // the planet kind the block is for; null: any
	condition: Trigger | null; // on the empire; null: always
	cases: { if: Trigger; value: number }[]; // the value instead when its condition holds (first wins)
	multText: string | null; // a multiplier the extraction could not read
}

export interface ZoneBuildingSets {
	include?: string[];
	exclude?: string[];
	buildings?: string[];
	excluded_buildings?: string[];
	triggered?: (Omit<ZoneBuildingSets, 'triggered'> & { if: Trigger | null })[];
}

export interface ZoneCost {
	resource: string;
	amount: number;
	condition: Trigger | null; // the cost block's trigger (nomads pay alloys); null: always
}

export interface Zone {
	key: string;
	name: string | null;
	description: string | null;
	potential: Trigger | null;
	unlock: Trigger | null;
	tech: string | null; // the tech whose card lists it
	zoneSets: string[];
	buildingSets: ZoneBuildingSets | null;
	maxBuildings: number | null;
	buildDays: number | null;
	cost: ZoneCost[];
	modifiers: ZoneModifierRow[];
}

export interface ZoneSlot {
	key: string;
	zoneSets: string[];
	include: string[];
	exclude: string[];
	unlock: Trigger | null;
}

export interface ZoneDistrict {
	key: string;
	name: string | null;
	slots: string[]; // zone slot keys, in order
}

export interface ZoneJob {
	name: string | null;
	resources: JobResource[];
}

export interface ZoneData {
	zones: Zone[];
	slots: ZoneSlot[];
	districts: ZoneDistrict[];
	jobs: Record<string, ZoneJob>; // the jobs the zones add, by job key
	// modifier keys; `percent`: the game's own flag (null: the key's pattern decides)
	labels: Record<
		string,
		{ label: string | null; positiveIsGood: boolean; percent: boolean | null }
	>;
	techNames: Record<string, string>;
}

const parse = <T>(s: string | null): T | null => (s === null ? null : (JSON.parse(s) as T));

function group<T, R extends { [k: string]: unknown }>(rows: R[], key: keyof R, f: (r: R) => T) {
	const out = new Map<string, T[]>();
	for (const r of rows) {
		const k = r[key] as string;
		(out.get(k) ?? out.set(k, []).get(k)!).push(f(r));
	}
	return out;
}

export function loadZones(): ZoneData {
	const d = db();
	const zoneRows = d
		.prepare(
			`SELECT z.key, z.name, z.description, z.potential_json, z.unlock_json, z.tech,
			        z.zone_sets_json, z.building_sets_json, z.max_buildings, bt.days
			 FROM zone z LEFT JOIN build_time bt ON bt.key = z.key
			 ORDER BY z.sort_order`
		)
		.all() as Array<{
		key: string;
		name: string | null;
		description: string | null;
		potential_json: string | null;
		unlock_json: string | null;
		tech: string | null;
		zone_sets_json: string;
		building_sets_json: string | null;
		max_buildings: number | null;
		days: number | null;
	}>;
	const modRows = d
		.prepare(
			`SELECT zone_key, scope, per_district, modifier_key, value, planet, condition_json,
			        cases_json, mult_text
			 FROM zone_modifier ORDER BY zone_key, sort_order`
		)
		.all() as Array<{
		zone_key: string;
		scope: 'planet' | 'country';
		per_district: number;
		modifier_key: string;
		value: number;
		planet: PlanetKind | null;
		condition_json: string | null;
		cases_json: string | null;
		mult_text: string | null;
	}>;
	const mods = group(modRows, 'zone_key', (r) => ({
		key: r.modifier_key,
		value: r.value,
		perDistrict: r.per_district === 1,
		scope: r.scope,
		planet: r.planet,
		condition: parse<Trigger>(r.condition_json),
		cases: parse<ZoneModifierRow['cases']>(r.cases_json) ?? [],
		multText: r.mult_text
	}));
	// The cost: the triggered blocks where there are any (regular and nomadic), else the one row.
	const variantRows = d
		.prepare(
			`SELECT key, resource, amount, trigger_json FROM resource_variant
			 WHERE source = 'zone_resource' AND kind = 'cost' ORDER BY key, sort_order`
		)
		.all() as Array<{ key: string; resource: string; amount: number; trigger_json: string | null }>;
	const variants = group(variantRows, 'key', (r) => ({
		resource: r.resource,
		amount: r.amount,
		condition: parse<Trigger>(r.trigger_json)
	}));
	const costRows = d
		.prepare(`SELECT key, resource, amount FROM zone_resource WHERE kind = 'cost' ORDER BY key`)
		.all() as Array<{ key: string; resource: string; amount: number }>;
	const plainCost = group(costRows, 'key', (r) => ({
		resource: r.resource,
		amount: r.amount,
		condition: null
	}));

	const zones: Zone[] = zoneRows.map((r) => ({
		key: r.key,
		name: r.name,
		description: r.description,
		potential: parse<Trigger>(r.potential_json),
		unlock: parse<Trigger>(r.unlock_json),
		tech: r.tech,
		zoneSets: JSON.parse(r.zone_sets_json) as string[],
		buildingSets: parse<ZoneBuildingSets>(r.building_sets_json),
		maxBuildings: r.max_buildings,
		buildDays: r.days,
		cost: variants.get(r.key) ?? plainCost.get(r.key) ?? [],
		modifiers: mods.get(r.key) ?? []
	}));

	const slots: ZoneSlot[] = (
		d
			.prepare(
				'SELECT key, zone_sets_json, include_json, exclude_json, unlock_json FROM zone_slot ORDER BY sort_order'
			)
			.all() as Array<{
			key: string;
			zone_sets_json: string;
			include_json: string;
			exclude_json: string;
			unlock_json: string | null;
		}>
	).map((r) => ({
		key: r.key,
		zoneSets: JSON.parse(r.zone_sets_json) as string[],
		include: JSON.parse(r.include_json) as string[],
		exclude: JSON.parse(r.exclude_json) as string[],
		unlock: parse<Trigger>(r.unlock_json)
	}));

	const dslots = d
		.prepare(
			`SELECT s.district_key, s.slot_key, d.name FROM district_zone_slot s
			 LEFT JOIN district d ON d.key = s.district_key
			 ORDER BY s.rowid`
		)
		.all() as Array<{ district_key: string; slot_key: string; name: string | null }>;
	const byDistrict = new Map<string, ZoneDistrict>();
	for (const r of dslots) {
		const e = byDistrict.get(r.district_key) ?? { key: r.district_key, name: r.name, slots: [] };
		e.slots.push(r.slot_key);
		byDistrict.set(r.district_key, e);
	}

	const used = new Set(zones.flatMap((z) => z.modifiers.map((m) => m.key)));
	const jobs: Record<string, ZoneJob> = {};
	for (const j of loadJobs())
		if (used.has(`job_${j.key}_add`)) jobs[j.key] = { name: j.name, resources: j.resources };
	const labels: ZoneData['labels'] = {};
	for (const r of d
		.prepare(
			`SELECT DISTINCT ml.modifier_key, ml.label, ml.positive_is_good FROM modifier_label ml
			 JOIN zone_modifier zm ON zm.modifier_key = ml.modifier_key`
		)
		.all() as Array<{
		modifier_key: string;
		label: string | null;
		positive_is_good: number | null;
	}>)
		labels[r.modifier_key] = {
			label: r.label,
			positiveIsGood: r.positive_is_good !== 0,
			percent: percentOf(r.modifier_key)
		};

	const techKeys = new Set<string>();
	const collect = (t: Trigger | null) => {
		if (!t) return;
		if ('leaf' in t) {
			if (t.leaf === 'has_technology') techKeys.add(t.value);
		} else t.args.forEach(collect);
	};
	for (const z of zones) {
		if (z.tech) techKeys.add(z.tech);
		collect(z.potential);
		collect(z.unlock);
	}
	for (const s of slots) collect(s.unlock);
	const techNames: Record<string, string> = {};
	const techStmt = d.prepare('SELECT label FROM technology WHERE key = ?');
	for (const k of [...techKeys].sort()) {
		const row = techStmt.get(k) as { label: string | null } | undefined;
		if (row?.label) techNames[k] = row.label;
	}

	return { zones, slots, districts: [...byDistrict.values()], jobs, labels, techNames };
}
