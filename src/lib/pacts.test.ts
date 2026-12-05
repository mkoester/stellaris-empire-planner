import { describe, expect, it } from 'vitest';
import { exclusions, freeText, PACTS, shownNotes } from './pacts.ts';
import type { Trigger } from '#lib/server/db/traditions.ts';

const leaf = (l: string, value = 'yes'): Trigger => ({ leaf: l, value });
const not = (t: Trigger): Trigger => ({ op: 'not', args: [t] });

describe('shownNotes', () => {
	const notes = PACTS.find((p) => p.key === 'research_agreement')!.notes;
	it('shows a rule note while the rule uses its trigger', () => {
		const rules = {
			can_excavate_outside_borders: ['has_research_agreement', 'is_nomadic'],
			can_explore_rifts_outside_borders: ['has_research_agreement']
		};
		expect(shownNotes(notes, rules)).toHaveLength(2);
	});
	it('hides it when the rule is gone or no longer uses the trigger', () => {
		expect(shownNotes(notes, {})).toEqual([]);
		expect(shownNotes(notes, { can_excavate_outside_borders: ['is_nomadic'] })).toEqual([]);
	});
	it('always shows a note without a rule', () => {
		expect(shownNotes([{ text: 'x' }], {})).toEqual([{ text: 'x' }]);
	});
});

describe('exclusions', () => {
	it('reads ours, theirs and the same-species exception at the top level', () => {
		const t: Trigger = {
			op: 'and',
			args: [
				{
					op: 'or',
					args: [leaf('is_same_species', 'from'), not(leaf('has_valid_civic', 'civic_fp'))]
				},
				not(leaf('from.has_valid_civic', 'civic_ip')),
				not(leaf('has_origin', 'origin_x')),
				not(leaf('is_at_war_with', 'from')),
				{ op: 'or', args: [leaf('has_embassy', 'from'), leaf('has_tradition', 'tr_x')] }
			]
		};
		expect(exclusions(t)).toEqual([
			{ leaf: 'has_valid_civic', value: 'civic_fp', theirs: false, unlessSameSpecies: true },
			{ leaf: 'has_valid_civic', value: 'civic_ip', theirs: true, unlessSameSpecies: false },
			{ leaf: 'has_origin', value: 'origin_x', theirs: false, unlessSameSpecies: false }
		]);
	});
	it('is empty without a trigger', () => {
		expect(exclusions(null)).toEqual([]);
	});
});

describe('freeText', () => {
	const n = {
		perk: { diplomacy_upkeep_1: 'Political Overseers' },
		law: { research_pact_yes: 'Research Agreements: Enabled' },
		ascension: { ap_universal_transactions: 'Universal Transactions' }
	};
	it('names perks, laws and ascension perks, without the DLC check', () => {
		expect(freeText([['has_federation_perk', 'diplomacy_upkeep_1']], n)).toBe(
			'the federation perk Political Overseers'
		);
		expect(
			freeText(
				[
					['host_has_dlc', 'Nomads'],
					['has_federation_law', 'research_pact_yes']
				],
				n
			)
		).toBe('the federation law Research Agreements: Enabled');
		expect(freeText([['has_ascension_perk', 'ap_universal_transactions']], n)).toBe(
			'Universal Transactions'
		);
	});
	it('shows an unknown condition by its key', () => {
		expect(freeText([['has_federation_perk', 'x_y']], n)).toBe('the federation perk x y');
		expect(freeText([['is_x', null]], n)).toBe('is x');
	});
});
