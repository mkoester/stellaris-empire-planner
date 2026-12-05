// The Pacts page (/pacts): the pacts two empires can sign, which diplomatic action forms each and
// which upkeep entry (`diplomacy_upkeep.key`) it is charged under. Pure: the loader reads the
// rows for these keys, the page joins them.
import type { Trigger } from '#lib/server/db/traditions.ts';

/**
 * What a pact also does that no table holds. With `rule`, the note explains a game rule
 * (`common/game_rules`) and is shown only while that rule exists and still uses `uses` — a game
 * update that drops or rewrites the rule hides the note instead of leaving it wrong.
 */
export type PactNote = { text: string; rule?: string; uses?: string };

export type PactDef = {
	key: string;
	label: string;
	form: string; // the diplomatic action that proposes it
	upkeep: string | null; // its `diplomacy_upkeep` key; null: no upkeep entry
	notes: PactNote[];
};

export const PACTS: PactDef[] = [
	{
		key: 'research_agreement',
		label: 'Research Agreement',
		form: 'action_form_research_agreement',
		upkeep: 'research_agreement',
		notes: [
			// can_excavate_outside_borders, nomads_events_1.txt nomads.40/41 (4.6.1)
			{
				text: "Nomads may excavate archaeological sites in their partner's systems. The partner gets research and an artifact reward for each finished chapter. Without the agreement a nomad needs Frontier Archaeology for that, and each excavation costs −100 opinion with the owner (−150 if the owner has closed its borders to them).",
				rule: 'can_excavate_outside_borders',
				uses: 'has_research_agreement'
			},
			// can_explore_rifts_outside_borders, nomads.42 (4.6.1)
			{
				text: "Nomads may also explore Astral Rifts in their partner's systems. The partner gets research and Astral Threads.",
				rule: 'can_explore_rifts_outside_borders',
				uses: 'has_research_agreement'
			}
		]
	},
	{
		key: 'commercial_pact',
		label: 'Commercial Pact',
		form: 'action_form_commercial_pact',
		upkeep: 'commercial_pact',
		notes: []
	},
	{
		key: 'migration_pact',
		label: 'Migration Treaty',
		form: 'action_form_migration_pact',
		upkeep: 'migration_pact',
		notes: []
	},
	{
		key: 'defensive_pact',
		label: 'Defensive Pact',
		form: 'action_form_defensive_pact',
		upkeep: 'defensive_pact',
		notes: []
	},
	{
		key: 'non_aggression_pact',
		label: 'Non-Aggression Pact',
		form: 'action_form_non_aggression_pact',
		upkeep: 'non_aggression_pact',
		notes: []
	},
	{
		key: 'guarantee',
		label: 'Guarantee Independence',
		form: 'action_guarantee_independence',
		upkeep: 'guarantee',
		notes: []
	},
	{
		key: 'embassy',
		label: 'Embassy',
		form: 'action_embassy',
		upkeep: null,
		notes: []
	},
	{
		key: 'waystation_pact',
		label: 'Wayline Pact',
		form: 'action_form_waystation_pact',
		upkeep: 'waystation_pact',
		notes: [
			{
				text: 'Signed between a nomadic empire and another empire: the nomads may build Waystations in the partner’s space.'
			}
		]
	},
	{
		key: 'federation_association',
		label: 'Federation Association',
		form: 'action_offer_federation_association_status',
		upkeep: null,
		notes: []
	}
];

/** The notes to show: a rule's note only while the rule exists and still uses its trigger. */
export const shownNotes = (notes: PactNote[], rules: Record<string, string[]>): PactNote[] =>
	notes.filter((n) => !n.rule || (rules[n.rule] ?? []).includes(n.uses ?? ''));

/** What one side must not be (`possible`): a civic, origin, authority or ethic. */
export type Exclusion = {
	leaf: string; // without the `from.` prefix
	value: string;
	theirs: boolean; // the recipient's (`from.`), else ours
	unlessSameSpecies: boolean; // `is_same_species = from or not …`
};

const EXCLUDING = ['has_valid_civic', 'has_civic', 'has_origin', 'has_authority', 'has_ethic'];

/**
 * The civics, origins, authorities and ethics that rule a pact out, read from the top level of the
 * action's `possible` (`not X`, or `is_same_species = from or not X`). Deeper conditions (trust,
 * an embassy, a Terminator's exceptions) are not listed.
 */
export function exclusions(t: Trigger | null): Exclusion[] {
	if (t === null) return [];
	const top = !('leaf' in t) && t.op === 'and' ? t.args : [t];
	const negated = (x: Trigger): { leaf: string; value: string } | null =>
		!('leaf' in x) && x.op === 'not' && x.args.length === 1 && 'leaf' in x.args[0]
			? x.args[0]
			: null;
	const out: Exclusion[] = [];
	const add = (l: { leaf: string; value: string } | null, unlessSameSpecies: boolean) => {
		if (!l) return;
		const theirs = l.leaf.startsWith('from.');
		const leaf = theirs ? l.leaf.slice(5) : l.leaf;
		if (!EXCLUDING.includes(leaf)) return;
		if (out.some((e) => e.leaf === leaf && e.value === l.value && e.theirs === theirs)) return;
		out.push({ leaf, value: l.value, theirs, unlessSameSpecies });
	};
	for (const x of top) {
		if ('leaf' in x) continue;
		if (x.op === 'not') add(negated(x), false);
		else if (
			x.op === 'or' &&
			x.args.length === 2 &&
			x.args.some((a) => 'leaf' in a && a.leaf === 'is_same_species')
		)
			add(negated(x.args.find((a) => !('leaf' in a)) ?? x), true);
	}
	return out;
}

/** A free case: the [key, value] conditions it names (`diplomacy_upkeep.free_json`). */
export type FreeCase = [string, string | null][];

/** Names of what free cases name, by kind. */
export type FreeNames = {
	perk: Record<string, string>;
	law: Record<string, string>;
	ascension: Record<string, string>;
};

/**
 * A free case as text: "the Political Overseers federation perk", "the federation law Research
 * Agreements: Enabled", "Universal Transactions". The DLC check is left out (the page assumes all
 * DLC); an unknown condition shows its key.
 */
export function freeText(c: FreeCase, n: FreeNames): string {
	const pretty = (s: string) => s.replace(/_/g, ' ');
	return c
		.filter(([k]) => k !== 'host_has_dlc' && k !== 'has_dlc')
		.map(([k, v]) =>
			k === 'has_federation_perk' && v
				? `the federation perk ${n.perk[v] ?? pretty(v)}`
				: k === 'has_federation_law' && v
					? `the federation law ${n.law[v] ?? pretty(v)}`
					: k === 'has_ascension_perk' && v
						? (n.ascension[v] ?? pretty(v))
						: v === null
							? pretty(k)
							: `${pretty(k)} ${pretty(v)}`
		)
		.join(' and ');
}
