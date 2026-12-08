import { describe, it, expect } from 'vitest';
import type { Ethic, PolicyRestriction } from '#lib/server/db/index.ts';
import { groupGameplay, policyOptionLabels, type GameplayRefs } from '#lib/ethics.ts';

const ethic = (key: string, label: string | null, extra: Partial<Ethic>): Ethic =>
	({ key, label, implications: [], policyRestrictions: [], ...extra }) as Ethic;
const pr = (policyKey: string, optionKey: string, optionLabel: string | null = null) =>
	({ policyKey, optionKey, optionLabel, policyLabel: null }) as PolicyRestriction;

describe('policyOptionLabels', () => {
	it('names the policy of options that share a label (Xenophile: two "Extermination")', () => {
		const labels = policyOptionLabels([
			{ ...pr('pre_sapients', 'purge', 'Extermination'), policyLabel: 'Pre-Sapients' },
			pr('disconnected_drones', 'purge', 'Extermination'),
			pr('war', 'none', 'No wars'),
			pr('trade', 'none')
		]);
		expect([...labels]).toEqual([
			['pre_sapients:purge', 'Extermination (Pre-Sapients)'],
			['disconnected_drones:purge', 'Extermination (disconnected_drones)'], // no name: the key
			['war:none', 'No wars'], // unique: as it is
			['trade:none', 'none'] // no label: the option key
		]);
	});
});

const refs: GameplayRefs = {
	policies: {
		artificial_intelligence_policy: {
			name: 'Artificial Intelligence',
			description: 'AI rights.',
			category: 'society'
		},
		robot_pop_policy: { name: 'Robotic Workers', description: null, category: 'society' },
		pre_sapients: { name: 'Pre-Sapients', description: null, category: 'society' },
		disconnected_drones: { name: 'Disconnected Drones', description: null, category: 'society' },
		interference: { name: 'Pre-FTL Interference', description: null, category: 'diplomacy' },
		war_philosophy: { name: 'War Philosophy', description: null, category: 'diplomacy,military' }
	},
	options: {
		ai_outlawed: { name: 'Outlawed', description: 'No thinking machines.' },
		robot_pops_outlawed: { name: 'Outlawed', description: null },
		pre_sapients_eat: { name: 'Hunted', description: null },
		pre_sapients_purge: { name: 'Extermination', description: null },
		disconnected_drones_purge: { name: 'Extermination', description: null },
		interference_aggressive: { name: 'Aggressive Interference', description: null },
		no_wars: { name: 'Defensive Wars', description: null }
	},
	rights: {
		living_standard_utopian: { name: 'Utopian Abundance', description: 'Plenty for all.' },
		living_standard_academic_privilege: { name: 'Academic Privilege', description: null }
	}
};

const egalitarian = ethic('ethic_egalitarian', 'Egalitarian', {
	implications: [
		{ tag: 'ETHIC_NEVER_AUTOCRACY', label: 'Cannot use Autocratic Government forms' },
		{ tag: 'ETHIC_ALLOWS_UTOPIA', label: 'Allows Utopian Living Standards' }
	]
});
const materialist = ethic('ethic_materialist', 'Materialist', {
	implications: [
		{ tag: 'ETHIC_ALLOWS_ACADEMIC_PRIVILEGE', label: 'Allows Academic Privilege Living Standards' },
		{ tag: 'ETHIC_DISALLOW_BAN_AI', label: 'Cannot use AI Outlawed policy' },
		{ tag: 'ETHIC_DISALLOW_BAN_ROBOTS', label: 'Cannot use Robotic Workers Outlawed policy' }
	],
	policyRestrictions: [pr('artificial_intelligence_policy', 'ai_outlawed', 'Outlawed')]
});
const xenophile = ethic('ethic_xenophile', 'Xenophile', {
	implications: [
		{ tag: 'ETHIC_DISALLOWS_SLAVERY', label: 'Cannot Enslave entire species' },
		{ tag: 'ETHIC_IMPROVED_DIPLOMACY', label: 'Increased Opinion for other species' }
	],
	policyRestrictions: [
		pr('pre_sapients', 'pre_sapients_eat'),
		pr('pre_sapients', 'pre_sapients_purge'),
		pr('disconnected_drones', 'disconnected_drones_purge'),
		pr('interference', 'interference_aggressive')
	]
});
const groups = groupGameplay([egalitarian, materialist, xenophile], refs);
const group = (id: string) => groups.find((g) => g.id === id)!;
const lines = (groupId: string) => group(groupId).subgroups.flatMap((s) => s.lines);
const line = (groupId: string, id: string) => lines(groupId).find((l) => l.id === id)!;

describe('groupGameplay', () => {
	it('orders the groups by area, and policy categories society before diplomacy', () => {
		expect(groups.map((g) => g.id)).toEqual(['government', 'policy', 'species_right', 'diplomacy']);
		expect(group('policy').subgroups.map((s) => [s.id, s.label])).toEqual([
			['society', 'Society'],
			['diplomacy', 'Diplomacy']
		]);
	});

	it('always names the policy, so "Outlawed" says which one', () => {
		const ai = line('policy', 'artificial_intelligence_policy:cannot');
		const robots = line('policy', 'robot_pop_policy:cannot');
		expect([ai.title, ai.verb, ai.items.map((i) => i.label)]).toEqual([
			'Artificial Intelligence',
			'cannot use',
			['Outlawed']
		]);
		expect([robots.title, robots.items.map((i) => i.label)]).toEqual([
			'Robotic Workers',
			['Outlawed']
		]);
	});

	it('merges a tag with the restriction of the same option, sources once', () => {
		const ai = line('policy', 'artificial_intelligence_policy:cannot');
		expect(ai.items).toEqual([
			{
				id: 'ai_outlawed',
				label: 'Outlawed',
				tip: 'No thinking machines.',
				sources: ['Materialist']
			}
		]);
		expect(ai.titleTip).toBe('AI rights.');
	});

	it('folds the options of one policy into a line; the two "Extermination" stay apart', () => {
		expect(line('policy', 'pre_sapients:cannot').items.map((i) => i.label)).toEqual([
			'Hunted',
			'Extermination'
		]);
		expect(line('policy', 'disconnected_drones:cannot').items.map((i) => i.label)).toEqual([
			'Extermination'
		]);
	});

	it('lists living standards by name, each with its own ethic and description', () => {
		expect(line('species_right', 'living_standard')).toMatchObject({
			title: 'Living Standards',
			verb: 'allows',
			items: [
				{ label: 'Utopian Abundance', tip: 'Plenty for all.', sources: ['Egalitarian'] },
				{ label: 'Academic Privilege', tip: null, sources: ['Materialist'] }
			]
		});
		expect(line('species_right', 'ETHIC_DISALLOWS_SLAVERY')).toMatchObject({
			title: 'Slavery',
			verb: null,
			items: [{ label: 'Cannot Enslave entire species' }]
		});
	});

	it('puts a tag it does not know under Other, with its label', () => {
		const g = groupGameplay(
			[ethic('ethic_new', 'New', { implications: [{ tag: 'ETHIC_NEW', label: 'Something new' }] })],
			refs
		);
		expect(g.map((x) => x.id)).toEqual(['other']);
		expect(g[0].subgroups[0].lines[0].items[0]).toMatchObject({
			label: 'Something new',
			sources: ['New']
		});
	});

	it('files a policy under the first of several categories (War Philosophy)', () => {
		const g = groupGameplay(
			[
				ethic('ethic_fanatic_pacifist', 'Fanatic Pacifist', {
					implications: [{ tag: 'ETHIC_DISALLOW_OFFENSIVE_WARS', label: 'Must use …' }]
				})
			],
			refs
		);
		expect(g[0].subgroups[0].id).toBe('diplomacy');
		expect(g[0].subgroups[0].lines[0]).toMatchObject({ verb: 'must use', title: 'War Philosophy' });
	});
});
