import { describe, it, expect } from 'vitest';
import type { CivicRequirement, Modifier } from '#lib/server/db/index.ts';
import {
	civicTypeLabel,
	prettyKey,
	formatModifierValue,
	modifierLabel,
	sortModifiers,
	civicRequirementLines,
	requirementChipClass
} from './civics';

const req = (kind: string, operator: string, value: string, groupId = 0): CivicRequirement => ({
	kind,
	operator,
	value,
	groupId
});
const mod = (key: string, value: number, positiveIsGood = true): Modifier => ({
	key,
	value,
	label: null,
	positiveIsGood
});

describe('civicTypeLabel', () => {
	it('maps the internal type to a display word', () => {
		expect(civicTypeLabel('normal')).toBe('Regular');
		expect(civicTypeLabel('gestalt')).toBe('Gestalt');
		expect(civicTypeLabel('corporate')).toBe('Corporate');
	});
});

describe('prettyKey', () => {
	it('strips the gating prefix and title-cases', () => {
		expect(prettyKey('auth_corporate')).toBe('Corporate');
		expect(prettyKey('ethic_materialist')).toBe('Materialist');
		expect(prettyKey('civic_shared_burden')).toBe('Shared Burden');
		expect(prettyKey('origin_lithoid')).toBe('Lithoid');
		expect(prettyKey('ethic_fanatic_xenophile')).toBe('Fanatic Xenophile');
		expect(prettyKey('ethic_absolute_pacifist')).toBe('Absolute Pacifist');
	});
	it('keeps the Fanatic qualifier on fanatic ethics', () => {
		expect(prettyKey('ethic_fanatic_materialist')).toBe('Fanatic Materialist');
	});
});

describe('formatModifierValue', () => {
	it('takes the game’s own percentage flag over the key pattern, either way', () => {
		// common/scripted_modifiers (4.6.2): `percentage = yes` on a ship bonus from soldiers,
		// `percentage = no` on an `_exp_gain` the pattern would make a %
		expect(
			formatModifierValue({ ...mod('weapon_kinetic_from_soldiers', 0.05), percent: true })
		).toBe('+5%');
		expect(
			formatModifierValue({ ...mod('on_fauna_capture_scientist_exp_gain', 50), percent: false })
		).toBe('+50');
		expect(formatModifierValue({ ...mod('pop_happiness', 0.05), percent: null })).toBe('+5%');
	});
	it('trust growth is a % (the game: "5% Trust Growth" for 0.05)', () => {
		expect(formatModifierValue(mod('country_trust_growth', 0.5))).toBe('+50%');
	});
	it('shows flat _add as a raw number and _mult as a percentage', () => {
		expect(formatModifierValue(mod('country_scientist_cap_add', 1))).toBe('+1');
		expect(formatModifierValue(mod('country_official_cap_add', -1))).toBe('-1');
		expect(formatModifierValue(mod('planet_jobs_worker_produces_mult', 0.1))).toBe('+10%');
	});
	it('treats fractional percent families (happiness/habitability/attraction/…) as %', () => {
		expect(formatModifierValue(mod('refugee_attraction', 0.15))).toBe('+15%');
		expect(formatModifierValue(mod('pop_happiness', 0.1))).toBe('+10%');
		expect(formatModifierValue(mod('pc_continental_habitability', 0.1))).toBe('+10%');
		expect(formatModifierValue(mod('habitability_floor_add', 0.25))).toBe('+25%');
		expect(formatModifierValue(mod('all_technology_research_speed', 0.1))).toBe('+10%');
		expect(formatModifierValue(mod('citizen_pop_same_species_class_happiness', 0.075))).toBe(
			'+7.5%'
		);
	});
	it('keeps flat fractional _add amounts as raw numbers (not %)', () => {
		expect(formatModifierValue(mod('country_ethic_influence_produces_add', 0.5))).toBe('+0.5');
		expect(formatModifierValue(mod('planet_bureaucrats_society_research_produces_add', 1.5))).toBe(
			'+1.5'
		);
		expect(formatModifierValue(mod('monthly_loyalty', 0.5))).toBe('+0.5');
		expect(formatModifierValue(mod('commander_initial_skill', 2))).toBe('+2');
	});
	it('handles _mult variants and _perc suffixes', () => {
		expect(formatModifierValue(mod('ship_anomaly_research_speed_mult_uninhabitable', 0.25))).toBe(
			'+25%'
		);
		expect(formatModifierValue(mod('ship_hull_regen_add_perc', 0.05))).toBe('+5%');
		expect(formatModifierValue(mod('science_ship_survey_speed', 0.2))).toBe('+20%');
	});
	it('resolves the precursor-rule contradictions as percentages', () => {
		expect(formatModifierValue(mod('country_trade_fee', -0.05))).toBe('-5%'); // Market Fee
		expect(formatModifierValue(mod('shroud_delve_cooldown', -0.5))).toBe('-50%');
		expect(formatModifierValue(mod('country_storm_repulsion_influence_add', 1))).toBe('+100%');
	});
	it('does not mistake "no_happiness" flat keys for percentages', () => {
		// anchored families: a flat -30 crime value must stay raw, not become -3000%
		expect(formatModifierValue(mod('planet_crime_no_happiness_add', -30))).toBe('-30');
	});
});

describe('modifierLabel', () => {
	const withLabel = (key: string, label: string | null) => ({
		key,
		value: 1,
		label,
		positiveIsGood: true
	});
	it('uses the extracted label when present', () => {
		expect(modifierLabel(withLabel('x', 'Pretty Label'))).toBe('Pretty Label');
	});
	it('title-cases the key when the label is missing or empty, dropping the value-suffix', () => {
		expect(modifierLabel(withLabel('pop_growth_speed', null))).toBe('Pop Growth Speed');
		expect(modifierLabel(withLabel('planet_crime_mult', ''))).toBe('Planet Crime');
		expect(modifierLabel(withLabel('envoys_add', null))).toBe('Envoys');
		expect(modifierLabel(withLabel('country_election_cost_mult', null))).toBe(
			'Country Election Cost'
		);
	});
	it('strips unresolved game-script tags, falling back if nothing remains', () => {
		expect(modifierLabel(withLabel('x', 'Eater [This.GetColor] Bonus'))).toBe('Eater  Bonus');
		expect(modifierLabel(withLabel('pop_happiness', '[This.X]'))).toBe('Pop Happiness');
	});
});

describe('sortModifiers', () => {
	const m = (key: string, label: string) => ({ key, value: 1, label, positiveIsGood: true });
	it('sorts main modifiers alphabetically and splits attunement off to the end', () => {
		const { main, attunement } = sortModifiers([
			m('add_attunement_the_cradle_of_souls', 'Add Attunement with The Cradle Of Souls'),
			m('z_mod', 'Zeta Bonus'),
			m('a_mod', 'Alpha Bonus')
		]);
		expect(main.map((x) => x.label)).toEqual(['Alpha Bonus', 'Zeta Bonus']);
		expect(attunement.map((x) => x.key)).toEqual(['add_attunement_the_cradle_of_souls']);
	});
	it('returns no attunement group when there are none', () => {
		expect(sortModifiers([m('a', 'A')]).attunement).toEqual([]);
	});
});

describe('civicRequirementLines', () => {
	it('collapses an OR set into one "A or B" requires line', () => {
		const lines = civicRequirementLines([
			req('ethic', 'require_any', 'ethic_materialist', 1),
			req('ethic', 'require_any', 'ethic_fanatic_materialist', 1)
		]);
		expect(lines).toEqual([
			{ kind: 'ethic', type: 'require', text: 'Materialist or Fanatic Materialist' }
		]);
	});
	it('renders require → require line and forbid → exclude line, tagged with the kind', () => {
		const lines = civicRequirementLines([
			req('authority', 'forbid', 'auth_corporate'),
			req('civic', 'forbid', 'civic_shared_burden'),
			req('authority', 'require', 'auth_machine_intelligence')
		]);
		expect(lines).toContainEqual({
			kind: 'authority',
			type: 'require',
			text: 'Machine Intelligence'
		});
		expect(lines).toContainEqual({ kind: 'authority', type: 'exclude', text: 'Corporate' });
		expect(lines).toContainEqual({ kind: 'civic', type: 'exclude', text: 'Shared Burden' });
	});
	it('orders ethics Gestalt-first then regular-before-fanatic, other kinds alphabetical, grouped', () => {
		const lines = civicRequirementLines([
			req('civic', 'forbid', 'civic_shared_burden'),
			req('ethic', 'require', 'ethic_fanatic_egalitarian'),
			req('ethic', 'require', 'ethic_egalitarian'),
			req('ethic', 'require', 'ethic_gestalt_consciousness'),
			req('authority', 'forbid', 'auth_corporate'),
			req('civic', 'require', 'civic_anglers')
		]);
		expect(lines.map((l) => l.text)).toEqual([
			'Gestalt Consciousness', // ethics first: Gestalt
			'Egalitarian', // then regular before fanatic
			'Fanatic Egalitarian',
			'Anglers', // civics, alphabetical
			'Shared Burden',
			'Corporate' // authority last (legend order)
		]);
	});
	it('renders ship-type gates with a "ships" suffix', () => {
		expect(civicRequirementLines([req('ship_type', 'forbid', 'organic')])).toEqual([
			{ kind: 'ship_type', type: 'exclude', text: 'Organic ships' }
		]);
		expect(civicRequirementLines([req('ship_type', 'require_any', 'organic', 1)])).toEqual([
			{ kind: 'ship_type', type: 'require', text: 'Organic ships' }
		]);
	});
	it('renders the nomadic gate as gameplay, after every other kind', () => {
		const lines = civicRequirementLines([
			req('gameplay', 'require', 'nomadic'),
			req('ship_type', 'forbid', 'organic')
		]);
		expect(lines.find((l) => l.kind === 'gameplay')).toEqual({
			kind: 'gameplay',
			type: 'require',
			text: 'Nomadic gameplay'
		});
		expect(lines.map((l) => l.kind)).toEqual(['ship_type', 'gameplay']);
	});
});

describe('requirementChipClass', () => {
	it('colours by kind, lighter for needs than excl.', () => {
		const need = requirementChipClass({ kind: 'ethic', type: 'require', text: 'x' });
		const excl = requirementChipClass({ kind: 'ethic', type: 'exclude', text: 'x' });
		expect(need).toContain('amber');
		expect(excl).toContain('amber');
		expect(need).not.toBe(excl); // needs is the lighter shade
	});
	it('falls back for an unknown kind', () => {
		expect(requirementChipClass({ kind: 'mystery', type: 'require', text: 'x' })).toContain(
			'slate'
		);
	});
});
