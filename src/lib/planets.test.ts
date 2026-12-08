import { describe, it, expect } from 'vitest';
import type { PlanetClass } from '#lib/server/db/index.ts';
import { groupPlanetClasses, groupTerraform } from './planets';

const pc = (o: Partial<PlanetClass> & { key: string }): PlanetClass => ({
	name: o.key,
	climate: null,
	colonizable: true,
	isStandard: false,
	...o
});

describe('groupPlanetClasses', () => {
	it('splits standard climates, special worlds, and uninhabitable bodies', () => {
		const groups = groupPlanetClasses([
			pc({ key: 'pc_ocean', climate: 'wet', isStandard: true }),
			pc({ key: 'pc_desert', climate: 'dry', isStandard: true }),
			pc({ key: 'pc_tundra', climate: 'cold', isStandard: true }),
			pc({ key: 'pc_gaia' }), // colonizable, no climate → special
			pc({ key: 'pc_relic', climate: 'dry', isStandard: false }), // colonizable, not standard → special
			pc({ key: 'pc_barren', colonizable: false }) // uninhabitable
		]);
		const byLabel = Object.fromEntries(groups.map((g) => [g.label, g.items.map((i) => i.key)]));
		expect(byLabel['Wet climates']).toEqual(['pc_ocean']);
		expect(byLabel['Dry climates']).toEqual(['pc_desert']);
		expect(byLabel['Cold climates']).toEqual(['pc_tundra']);
		expect(byLabel['Special & engineered worlds']).toEqual(['pc_gaia', 'pc_relic']);
		expect(byLabel['Uninhabitable bodies']).toEqual(['pc_barren']);
	});
	it('omits empty groups', () => {
		const groups = groupPlanetClasses([pc({ key: 'pc_ocean', climate: 'wet', isStandard: true })]);
		expect(groups.map((g) => g.label)).toEqual(['Wet climates']);
	});
});

describe('groupTerraform', () => {
	const perk = (key: string) => ({ leaf: 'has_ascension_perk', value: key });
	const tech = (key: string) => ({ leaf: 'has_technology', value: key });
	it('groups links by the perks, techs and origins they need, with cost and time ranges', () => {
		// 4.6.1: Gaia from a desert needs World Shaper (potential, or'ed with a flag) and is costlier
		const shaper = {
			op: 'or' as const,
			args: [
				{ leaf: 'from', value: 'scope' },
				{ op: 'and' as const, args: [{ leaf: 'exists', value: 'owner' }, perk('ap_world_shaper')] }
			]
		};
		const routes = groupTerraform([
			{ from: 'pc_desert', condition: null, potential: shaper, energy: 7500, days: 3600 },
			{ from: 'pc_continental', condition: null, potential: shaper, energy: 2000, days: 1800 },
			{
				from: 'pc_nuked',
				condition: tech('tech_climate_restoration'),
				potential: { op: 'and', args: [perk('ap_world_shaper'), { op: 'not', args: [perk('x')] }] },
				energy: null,
				days: 7200
			}
		]);
		expect(routes).toEqual([
			{
				needs: [{ kind: 'ascension_perk', key: 'ap_world_shaper' }],
				from: ['pc_desert', 'pc_continental'],
				energy: [2000, 7500],
				days: [1800, 3600]
			},
			{
				needs: [
					{ kind: 'ascension_perk', key: 'ap_world_shaper' },
					{ kind: 'technology', key: 'tech_climate_restoration' }
				],
				from: ['pc_nuked'],
				energy: null,
				days: [7200, 7200]
			}
		]);
	});
});
