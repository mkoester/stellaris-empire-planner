import { describe, it, expect } from 'vitest';
import type { Trigger, Zone, ZoneModifierRow, ZoneSlot } from '#lib/server/db/index.ts';
import { ANY_PROFILE, type EmpireProfile } from './triggers';
import { foldTrigger, slotTakes, zoneEffects, zoneSections } from './zones';

const gestalt = (v: 'yes' | 'no'): Trigger => ({ leaf: 'is_gestalt', value: v });
const row = (r: Partial<ZoneModifierRow>): ZoneModifierRow => ({
	key: 'job_foundry_add',
	value: 100,
	perDistrict: true,
	scope: 'planet',
	planet: 'planet',
	condition: null,
	cases: [],
	multText: null,
	...r
});
const regular: EmpireProfile = { authority: 'regular', flags: [] };
const voidDweller: EmpireProfile = { authority: 'regular', flags: ['voidDweller'] };

const ROWS: ZoneModifierRow[] = [
	row({ condition: gestalt('no') }),
	row({ key: 'job_fabricator_add', condition: gestalt('yes') }),
	row({
		planet: 'habitat',
		condition: gestalt('no'),
		cases: [{ if: { leaf: 'is_void_dweller_empire', value: 'yes' }, value: 150 }]
	}),
	row({ planet: null, condition: { leaf: 'is_nomadic', value: 'yes' } }),
	row({ key: 'zone_building_slots_add', value: 3, perDistrict: false, planet: null })
];

describe('zoneEffects', () => {
	it('keeps the profile’s rows for the planet kind', () => {
		const got = zoneEffects(ROWS, regular, 'planet', {});
		expect(got.map((e) => [e.key, e.value, e.condition])).toEqual([
			['job_foundry_add', 100, null],
			['zone_building_slots_add', 3, null] // a set profile's unset flags are false: not nomadic
		]);
		expect(got[0].job).toBe('foundry');
	});
	it('sums rows that hold together (an arkship: planet row and nomad row)', () => {
		const nomad: EmpireProfile = { authority: 'regular', flags: ['nomadic'] };
		expect(zoneEffects(ROWS, nomad, 'planet', {})[0].value).toBe(200);
	});
	it('shows both empire kinds as conditions without a profile', () => {
		const got = zoneEffects(ROWS, ANY_PROFILE, 'planet', {}).map((e) => e.condition);
		expect(got).toEqual(['not Gestalt', 'Gestalt', 'Nomadic', null]);
	});
	it('takes a case that holds, and offers one that may', () => {
		expect(zoneEffects(ROWS, voidDweller, 'habitat', {})[0].value).toBe(150);
		const open = zoneEffects(ROWS, regular, 'habitat', {})[0];
		expect([open.value, open.alt?.value]).toEqual([100, 150]);
	});
});

const zone = (key: string, zoneSets: string[]): Zone => ({
	key,
	name: key,
	description: null,
	potential: null,
	unlock: null,
	tech: null,
	zoneSets,
	buildingSets: null,
	maxBuildings: null,
	buildDays: null,
	cost: [],
	modifiers: []
});
const slot = (key: string, zoneSets: string[], include: string[] = []): ZoneSlot => ({
	key,
	zoneSets,
	include,
	exclude: [],
	unlock: null
});

describe('zoneSections', () => {
	const zones = [
		zone('z_urban', ['urban']),
		zone('z_mine', ['minerals']),
		zone('z_both', ['urban', 'minerals'])
	];
	const slots = [
		slot('slot_city_01', ['urban']),
		slot('slot_city_02', ['urban']),
		slot('slot_minerals', ['minerals']),
		slot('slot_minerals_urban', ['minerals', 'urban']),
		slot('slot_empty', [])
	];
	const got = zoneSections(zones, slots, [
		{ key: 'district_mindlink', name: 'Mindlink', slots: ['slot_city_01', 'slot_city_02'] },
		{ key: 'district_city', name: 'City District', slots: ['slot_city_01', 'slot_city_02'] },
		{
			key: 'district_mining',
			name: 'Mining District',
			slots: ['slot_minerals', 'slot_minerals_urban']
		},
		{ key: 'district_x', name: 'Swapped', slots: ['slot_empty'] },
		{ key: 'district_rw_city', name: 'City District', slots: ['slot_city_01', 'slot_city_01'] }
	]);
	const shape = got.map((s) => [
		s.label,
		s.districts,
		s.parts.map((p) => [p.slots.map((x) => x.index), p.zones.map((z) => z.key)])
	]);
	it('groups districts with the same slots under the shortest key, merges equal slots', () => {
		expect(shape[0]).toEqual([
			'City District',
			['Mindlink'],
			[
				[
					[1, 2],
					['z_urban', 'z_both']
				]
			]
		]);
	});
	it('a later slot shows only the zones the earlier ones did not', () => {
		expect(shape[1]).toEqual([
			'Mining District',
			[],
			[
				[[1], ['z_mine', 'z_both']],
				[[2], ['z_urban']]
			]
		]);
		expect(shape).toHaveLength(2); // slot_empty's district drops out
	});
	it('a slot naming zones takes them', () => {
		expect(slotTakes(slot('s', [], ['z_mine']), zones[1])).toBe(true);
		expect(slotTakes(slot('s', [], ['z_mine']), zones[0])).toBe(false);
	});
});

describe('foldTrigger', () => {
	it('folds what holds for every planned empire', () => {
		const primitive: Trigger = {
			op: 'and',
			args: [
				{ leaf: 'exists', value: 'owner' },
				{ leaf: 'is_primitive', value: 'yes' }
			]
		};
		const slot2: Trigger = {
			op: 'or',
			args: [
				{ op: 'and', args: [primitive, { leaf: 'always', value: 'yes' }] },
				{
					op: 'and',
					args: [
						{ op: 'not', args: [primitive] },
						{ leaf: 'has_upgraded_capital', value: 'yes' }
					]
				}
			]
		};
		expect(foldTrigger(slot2)).toEqual({ leaf: 'has_upgraded_capital', value: 'yes' });
		expect(foldTrigger({ leaf: 'always', value: 'no' })).toBe(false);
		expect(foldTrigger(null)).toBe(true);
	});
});
