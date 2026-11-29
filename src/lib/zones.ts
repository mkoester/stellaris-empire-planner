// District Specializations page: which zones a district takes, and what one gives for an empire
// profile on a planet kind. Data: #lib/server/db/zones.ts.
import type {
	PlanetKind,
	Trigger,
	Zone,
	ZoneDistrict,
	ZoneModifierRow,
	ZoneSlot
} from '#lib/server/db/index.ts';
import {
	ANY_PROFILE,
	evaluate,
	isActive,
	requirementLines,
	triggerText,
	type EmpireProfile,
	type RequirementLine,
	type Tri
} from '#lib/triggers.ts';

export const PLANET_KINDS: { key: PlanetKind; label: string; hint: string }[] = [
	{ key: 'planet', label: 'Planet', hint: 'Any planet that is none of the others, and arkships' },
	{ key: 'habitat', label: 'Habitat', hint: 'Habitats and their equivalents' },
	{
		key: 'ecumenopolis',
		label: 'Ecumenopolis',
		hint: 'Ecumenopolis, Hive World, Machine World, Nanite World'
	},
	{ key: 'ring_world', label: 'Ring World', hint: 'Ring World segments' }
];

// Leaves the profile does not cover but the page can answer for a planned (non-fallen) empire.
export function zoneLeaf(p: EmpireProfile) {
	return (t: { leaf: string; value: string }): Tri | undefined => {
		const yes = (b: boolean): Tri => (t.value === 'no' ? !b : b);
		if (t.leaf === 'exists') return true; // the zone's planet has an owner
		if (t.leaf === 'has_country_flag' && t.value.startsWith('fallen_empire')) return yes(false);
		if (t.leaf === 'is_fallen_empire_spiritualist') return yes(false);
		// Void Dwellers or the Voidborne perk: the origin says yes; the perk stays open.
		if (t.leaf === 'is_void_dweller_empire')
			return p.flags.includes('voidDweller') ? yes(true) : undefined;
		return undefined;
	};
}

export interface ZoneEffect {
	key: string; // modifier key, e.g. "job_foundry_add", "planet_housing_add"
	job: string | null; // job key for a job_<x>_add row
	value: number;
	perDistrict: boolean;
	scope: 'planet' | 'country';
	condition: string | null; // a condition the profile can't decide, as text; null: holds
	alt: { value: number; when: string } | null; // an undecided case (Void Dwellers ×1.5)
	multText: string | null;
}

const JOB = /^job_(\w+)_add$/;

// A zone's effects on a planet kind for a profile: rows for other kinds and rows whose condition
// fails are dropped; rows that read the same are summed (an arkship's "Nomads" row on top of the
// planet's).
export function zoneEffects(
	rows: ZoneModifierRow[],
	p: EmpireProfile,
	kind: PlanetKind,
	names: Record<string, string>
): ZoneEffect[] {
	const leaf = zoneLeaf(p);
	const out = new Map<string, ZoneEffect>();
	for (const r of rows) {
		if (r.planet !== null && r.planet !== kind) continue;
		const held = evaluate(r.condition, p, { leaf });
		if (held === false) continue;
		let value = r.value;
		let alt: ZoneEffect['alt'] = null;
		for (const c of r.cases) {
			const v = evaluate(c.if, p, { leaf });
			if (v === true) {
				value = c.value;
				break;
			}
			if (v === null && !alt) alt = { value: c.value, when: triggerText(c.if, names) };
		}
		const condition = held === null && r.condition ? triggerText(r.condition, names) : null;
		const id = [r.key, r.scope, r.perDistrict, condition, alt?.when, r.multText].join('|');
		const prev = out.get(id);
		if (prev) {
			prev.value += value;
			if (prev.alt && alt) prev.alt.value += alt.value;
		} else
			out.set(id, {
				key: r.key,
				job: JOB.exec(r.key)?.[1] ?? null,
				value,
				perDistrict: r.perDistrict,
				scope: r.scope,
				condition,
				alt,
				multText: r.multText
			});
	}
	return [...out.values()].filter((e) => e.value !== 0 || e.alt);
}

// The zones a slot takes: its zone sets, plus zones it names, minus those it excludes.
export function slotTakes(slot: ZoneSlot, z: Zone): boolean {
	if (slot.exclude.includes(z.key)) return false;
	if (slot.include.includes(z.key) || slot.include.includes('all')) return true;
	return z.zoneSets.some((s) => slot.zoneSets.includes(s));
}

export interface ZoneSectionPart {
	slots: { key: string; index: number; unlock: Trigger | null }[]; // index: 1-based, in the district
	zones: Zone[]; // the zones these slots take that an earlier part did not show
}
export interface ZoneSection {
	id: string;
	label: string; // the group's main district: the shortest key, then file order (district_city)
	districts: string[]; // the other districts with the same slots
	parts: ZoneSectionPart[];
}

// One section per set of districts that offer the same slots (City District, Hive Cluster, …),
// one part per slot or run of slots taking the same zones, each showing only the zones the
// earlier parts did not: the Mining District's second slot adds the urban specialisations.
// Slots that take nothing (the swapped-in districts' `slot_empty`) and unnamed districts drop out.
export function zoneSections(
	zones: Zone[],
	slots: ZoneSlot[],
	districts: ZoneDistrict[]
): ZoneSection[] {
	const bySlot = new Map(slots.map((s) => [s.key, s]));
	const takes = new Map(
		slots.map((s) => [s.key, zones.filter((z) => slotTakes(s, z)).map((z) => z.key)])
	);
	const groups = new Map<string, ZoneDistrict[]>();
	for (const d of districts) {
		const own = d.slots.filter((k) => takes.get(k)?.length);
		if (!d.name || !own.length) continue;
		// by what the slots take, not their keys: the ring world's three "Unspecialized Segment"
		// districts each have a slot of their own, all taking the same zones
		const id = d.slots.map((k) => (takes.get(k) ?? []).join(',')).join('|');
		groups.set(id, [...(groups.get(id) ?? []), d]);
	}
	const byKey = new Map(zones.map((z) => [z.key, z]));
	return [...groups.values()].map((ds) => {
		const main = [...ds].sort((x, y) => x.key.length - y.key.length)[0];
		const seen = new Set<string>();
		const parts: ZoneSectionPart[] = [];
		const lists: string[] = [];
		main.slots.forEach((key, i) => {
			const keys = takes.get(key) ?? [];
			if (!keys.length) return;
			const slot = { key, index: i + 1, unlock: bySlot.get(key)?.unlock ?? null };
			const same = lists.indexOf(keys.join(','));
			if (same >= 0) {
				parts[same].slots.push(slot);
				return;
			}
			const fresh = keys.filter((k) => !seen.has(k));
			if (!fresh.length) return;
			fresh.forEach((k) => seen.add(k));
			lists.push(keys.join(','));
			parts.push({ slots: [slot], zones: fresh.map((k) => byKey.get(k)!) });
		});
		return {
			id: main.key,
			label: main.name!,
			districts: [...new Set(ds.filter((d) => d !== main).map((d) => d.name!))].filter(
				(n) => n !== main.name
			),
			parts
		};
	});
}

// Whether a zone shows for the profile: its `potential` (unknown counts as possible).
export function zoneAvailable(z: Zone, p: EmpireProfile): Tri {
	if (!isActive(p)) return true;
	return evaluate(z.potential, p, { leaf: zoneLeaf(p) });
}

// A trigger with what the page decides for every empire folded in (an owner exists, no planned
// empire is primitive or fallen, `always`): what is left is what the player has to meet. true /
// false when nothing is left.
export function foldTrigger(t: Trigger | null): Trigger | boolean {
	if (t === null) return true;
	if ('leaf' in t) {
		if (t.leaf === 'always') return t.value === 'yes';
		if (t.leaf === 'exists') return true;
		if (t.leaf === 'is_primitive') return t.value === 'no';
		const v = zoneLeaf(ANY_PROFILE)(t);
		return v === undefined || v === null ? t : v;
	}
	const args = t.args.map(foldTrigger);
	if (t.op === 'not')
		return typeof args[0] === 'boolean' ? !args[0] : { op: 'not', args: [args[0]] };
	const and = t.op === 'and';
	if (args.some((a) => a === !and)) return !and; // a false in an and, a true in an or
	const rest = args.filter((a): a is Trigger => typeof a !== 'boolean');
	if (!rest.length) return and;
	return rest.length === 1 ? rest[0] : { op: t.op, args: rest };
}

// The requirement chips of a folded trigger: none when it always holds.
export function zoneRequirements(
	t: Trigger | null,
	names: Record<string, string>,
	p: EmpireProfile
): RequirementLine[] {
	const f = foldTrigger(t);
	if (f === true) return [];
	if (f === false) return [{ type: 'needs', text: 'never', leaf: null, value: null, state: false }];
	return requirementLines(f, names, p, ['host_has_dlc']);
}

// "+100" / "−200" for a job or modifier amount.
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${parseFloat(Math.abs(n).toFixed(2))}`;
