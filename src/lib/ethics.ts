// Shared ethics helpers: the axes and point budget, the grouped "Gameplay Implications" view and
// the monument-planet ethic bonus table. Used by both the Ethics page and the Empire summary so the
// two stay in lockstep.
import type { Ethic, PolicyRestriction } from '#lib/server/db/index.ts';

const ethicSource = (e: Ethic) => e.label ?? e.key;

// Opposite pairs of regular ethics, one axis each (fanatic forms share their regular's).
export const ETHIC_AXES: [string, string][] = [
	['ethic_authoritarian', 'ethic_egalitarian'],
	['ethic_xenophobe', 'ethic_xenophile'],
	['ethic_militarist', 'ethic_pacifist'],
	['ethic_spiritualist', 'ethic_materialist']
];
export const ETHIC_BUDGET = 3;

// An option label that more than one of these restrictions shares gets its policy's name:
// Xenophile forbids "Extermination" under both Pre-Sapients and Disconnected Drones.
export function policyOptionLabels(restrictions: PolicyRestriction[]): Map<string, string> {
	const id = (pr: PolicyRestriction) => `${pr.policyKey}:${pr.optionKey}`;
	const label = (pr: PolicyRestriction) => pr.optionLabel ?? pr.optionKey;
	const unique = new Map(restrictions.map((pr) => [id(pr), pr]));
	const count = new Map<string, number>();
	for (const pr of unique.values()) count.set(label(pr), (count.get(label(pr)) ?? 0) + 1);
	return new Map(
		[...unique].map(([k, pr]) => [
			k,
			count.get(label(pr))! > 1 ? `${label(pr)} (${pr.policyLabel ?? pr.policyKey})` : label(pr)
		])
	);
}

// ── Grouped "Gameplay" view: ethic tags and policy restrictions, by area ──────

export type PolicyVerb = 'cannot' | 'must' | 'can';

// What an ethic tag is about. The game gives a tag only a label; which policy option or species
// right it means is read off that label (common/ethics, localisation) and recorded here. A tag
// missing here lands in "Other"; the DB smoke test fails on one, so a game update shows it.
export type TagTarget =
	| { group: 'government' | 'diplomacy' | 'buildings' | 'pops' | 'other' }
	| { group: 'policy'; policy: string; option: string; verb: PolicyVerb }
	| { group: 'species_right'; kind: string; right?: string };

const gov = { group: 'government' } as const;
const pops = { group: 'pops' } as const;
const pol = (policy: string, option: string, verb: PolicyVerb = 'cannot'): TagTarget => ({
	group: 'policy',
	policy,
	option,
	verb
});
const right = (kind: string, right?: string): TagTarget => ({
	group: 'species_right',
	kind,
	right
});
const ls = (key: string) => right('living_standard', `living_standard_${key}`);

export const ETHIC_TAG_TARGETS: Record<string, TagTarget> = {
	ETHIC_NEVER_AUTOCRACY: gov,
	ETHIC_NEVER_DEMOCRACY: gov,
	ETHIC_ONLY_AUTOCRACY: gov,
	ETHIC_ONLY_DEMOCRACY: gov,
	ETHIC_GESTALT_CONSCIOUSNESS_AUTHORITY: gov,
	ETHIC_GESTALT_CONSCIOUSNESS_IMMORTAL_RULER: gov,
	ETHIC_DISALLOW_AI: pol('artificial_intelligence_policy', 'ai_full_rights'),
	ETHIC_DISALLOW_BAN_AI: pol('artificial_intelligence_policy', 'ai_outlawed'),
	ETHIC_DISALLOW_BAN_ROBOTS: pol('robot_pop_policy', 'robot_pops_outlawed'),
	ETHIC_ALWAYS_REFUGEES: pol('refugees', 'refugees_not_allowed'),
	ETHIC_NO_REFUGEES: pol('refugees', 'refugees_allowed'),
	ETHIC_DISALLOW_CONQUEST_WARS: pol('war_philosophy', 'unrestricted_wars'),
	ETHIC_DISALLOW_OFFENSIVE_WARS: pol('war_philosophy', 'no_wars', 'must'),
	ETHIC_DISALLOW_FULL_BOMBARDMENT: pol('orbital_bombardment', 'orbital_bombardment_indiscriminate'),
	ETHIC_DISALLOW_RESEARCH_RESTRICTION: pol(
		'research_restriction_policy',
		'research_restriction_dangerous_forbidden'
	),
	ETHIC_ALLOW_NO_RETREAT: pol('war_doctrine', 'no_retreat_doctrine', 'can'),
	ETHIC_ALLOWS_UTOPIA: ls('utopian'),
	ETHIC_ALLOWS_ACADEMIC_PRIVILEGE: ls('academic_privilege'),
	ETHIC_ALLOWS_STRATIFIED_SOCIETY: ls('stratified'),
	ETHIC_ALLOWS_CRUSHING: ls('crushing'),
	ETHIC_ALLOWS_NATIVE_SUPREMACY: ls('native_supremacy'),
	ETHIC_NEVER_ALIEN_CITIZENSHIP: right('citizenship'),
	ETHIC_NEVER_ALIEN_MILITARY_SERVICE: right('military_service'),
	ETHIC_ALLOWS_SLAVERY: right('slavery'),
	ETHIC_DISALLOWS_SLAVERY: right('slavery'),
	ETHIC_ALLOWS_PURGE: right('purge'),
	ETHIC_DISALLOWS_DISPLACE: right('purge'),
	ETHIC_IMPROVED_DIPLOMACY: { group: 'diplomacy' },
	ETHIC_REDUCED_DIPLOMACY: { group: 'diplomacy' },
	ETHIC_ALLOWS_TEMPLE: { group: 'buildings' },
	ETHIC_GESTALT_CONSCIOUSNESS_DOMESTIC_POP_SURVIVAL: pops,
	ETHIC_GESTALT_CONSCIOUSNESS_NO_CONSUMER_GOODS: pops,
	ETHIC_GESTALT_CONSCIOUSNESS_NO_FACTIONS: pops,
	ETHIC_GESTALT_CONSCIOUSNESS_NO_TUTORIAL: { group: 'other' }
};

// Names and descriptions of the policies, options and species rights the tags and restrictions
// point at (`loadEthicGameplayRefs`): labels and tooltips.
type Ref = { name: string | null; description: string | null };
export interface GameplayRefs {
	policies: Record<string, Ref & { category: string | null }>;
	options: Record<string, Ref>;
	rights: Record<string, Ref>;
}

export interface GameplayItem {
	id: string; // game key: option, right or tag
	label: string;
	tip: string | null;
	sources: string[];
}
export interface GameplayLine {
	id: string;
	title: string | null; // the policy or species-right kind; none for a plain tag line
	titleTip: string | null;
	verb: string | null;
	items: GameplayItem[];
}
export interface GameplaySubgroup {
	id: string;
	label: string | null;
	lines: GameplayLine[];
}
export interface GameplayGroup {
	id: string;
	label: string;
	subgroups: GameplaySubgroup[];
}

const GROUPS: [string, string][] = [
	['government', 'Government'],
	['policy', 'Policies'],
	['species_right', 'Species Rights'],
	['diplomacy', 'Diplomacy'],
	['buildings', 'Buildings'],
	['pops', 'Pops'],
	['other', 'Other']
];
const POLICY_CATEGORIES = ['society', 'economy', 'diplomacy', 'military', 'research'];
const RIGHT_KINDS: Record<string, string> = {
	living_standard: 'Living Standards',
	citizenship: 'Citizenship',
	military_service: 'Military Service',
	slavery: 'Slavery',
	purge: 'Purge'
};
const VERBS: Record<PolicyVerb, string> = {
	cannot: 'cannot use',
	must: 'must use',
	can: 'can use'
};
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// The selected ethics' tags and policy restrictions, grouped by area, then policy category or
// right kind. A tag that means a policy option merges with that option's restriction.
export function groupGameplay(ethics: Ethic[], refs: GameplayRefs): GameplayGroup[] {
	const groups = new Map<string, Map<string, GameplaySubgroup>>();
	const add = (
		group: string,
		sub: [string, string | null],
		line: Omit<GameplayLine, 'items'>,
		item: Omit<GameplayItem, 'sources'>,
		source: string
	) => {
		if (!groups.has(group)) groups.set(group, new Map());
		const subs = groups.get(group)!;
		if (!subs.has(sub[0])) subs.set(sub[0], { id: sub[0], label: sub[1], lines: [] });
		const lines = subs.get(sub[0])!.lines;
		let l = lines.find((x) => x.id === line.id);
		if (!l) lines.push((l = { ...line, items: [] }));
		const it = l.items.find((x) => x.id === item.id);
		if (!it) l.items.push({ ...item, sources: [source] });
		else if (!it.sources.includes(source)) it.sources.push(source);
	};
	const addPolicy = (policy: string, option: string, verb: PolicyVerb, source: string) => {
		const p = refs.policies[policy];
		const category = p?.category?.split(',')[0] || 'other';
		const o = refs.options[option];
		add(
			'policy',
			[category, capitalize(category)],
			{
				id: `${policy}:${verb}`,
				title: p?.name ?? policy,
				titleTip: p?.description ?? null,
				verb: VERBS[verb]
			},
			{ id: option, label: o?.name ?? option, tip: o?.description ?? null },
			source
		);
	};

	for (const ethic of ethics) {
		const source = ethicSource(ethic);
		for (const imp of ethic.implications) {
			const t = ETHIC_TAG_TARGETS[imp.tag] ?? { group: 'other' };
			if (t.group === 'policy') addPolicy(t.policy, t.option, t.verb, source);
			else if (t.group === 'species_right') {
				const title = RIGHT_KINDS[t.kind] ?? t.kind;
				const r = t.right ? refs.rights[t.right] : undefined;
				if (t.right)
					add(
						'species_right',
						['', null],
						{ id: t.kind, title, titleTip: null, verb: 'allows' },
						{ id: t.right, label: r?.name ?? imp.label, tip: r?.description ?? null },
						source
					);
				else
					add(
						'species_right',
						['', null],
						{ id: imp.tag, title, titleTip: null, verb: null },
						{ id: imp.tag, label: imp.label, tip: null },
						source
					);
			} else
				add(
					t.group,
					['', null],
					{ id: imp.tag, title: null, titleTip: null, verb: null },
					{ id: imp.tag, label: imp.label, tip: null },
					source
				);
		}
		for (const pr of ethic.policyRestrictions)
			addPolicy(pr.policyKey, pr.optionKey, 'cannot', source);
	}

	const subOrder = (id: string) => {
		const i = POLICY_CATEGORIES.indexOf(id);
		return i < 0 ? POLICY_CATEGORIES.length : i;
	};
	// A policy's "must use" / "cannot use" / "can use" lines sit together, in that order.
	const verbOrder = (l: GameplayLine) =>
		['must use', 'cannot use', 'can use'].indexOf(l.verb ?? '');
	const byTitle = (a: GameplayLine, b: GameplayLine) =>
		a.title && b.title ? a.title.localeCompare(b.title) || verbOrder(a) - verbOrder(b) : 0; // plain tag lines keep the ethics' order
	return GROUPS.filter(([id]) => groups.has(id)).map(([id, label]) => ({
		id,
		label,
		subgroups: [...groups.get(id)!.values()]
			.sort((a, b) => subOrder(a.id) - subOrder(b.id))
			.map((s) => ({ ...s, lines: s.lines.toSorted(byTitle) }))
	}));
}

// Ethic bonuses on a monument planet, per 100 workforce of each job (4.6.0 game files). Civilians
// get theirs only on a colony with a monument, memorial, artist patron or lifecrypt
// (`has_ethics_output`, common/scripted_triggers/01_scripted_triggers_jobs.txt), scaled ×1/×2/×3
// (`scripted_ethics_weight_mult`; common/inline_scripts/jobs/ethic_job_resources.txt and
// ethic_job_modifiers.txt). Those buildings also add Culture Worker jobs, whose own ethic bonuses
// scale ×1/×2/×4 (`culture_worker`, common/pop_jobs/02_specialist_jobs.txt). Absolute ethics are
// only gained in play. Confirmed in game (4.6.0, 2026-11-23): a fanatic xenophile's 1958 civilian
// workforce gave Pop Upkeep −24.47 % (19.58 × 1.25 %) despite the patch notes. Gestalts have
// none: civilians are non-gestalt, maintenance drones get no ethic bonus.
export type MonumentJob = 'Civilians' | 'Culture Workers';
export type MonumentRow = {
	job: MonumentJob;
	label: string;
	regular: string;
	fanatic: string;
	absolute: string;
	good: boolean;
};
const civ = (label: string, regular: string, fanatic: string, absolute: string, good = true) =>
	({ job: 'Civilians', label, regular, fanatic, absolute, good }) as MonumentRow;
const cw = (label: string, regular: string, fanatic: string, absolute: string, good = true) =>
	({ job: 'Culture Workers', label, regular, fanatic, absolute, good }) as MonumentRow;
export const MONUMENT_BONUSES: { ethicKey: string; rows: MonumentRow[] }[] = [
	{
		ethicKey: 'ethic_authoritarian',
		rows: [civ('Edict Fund', '+1', '+2', '+3'), cw('Ruler Political Power', '+5%', '+10%', '+20%')]
	},
	{
		ethicKey: 'ethic_egalitarian',
		rows: [civ('Trade', '+0.5', '+1', '+1.5'), cw('Trade', '+1', '+2', '+4')]
	},
	{
		ethicKey: 'ethic_materialist',
		rows: [
			civ('Physics, Society, Engineering each', '+0.1', '+0.2', '+0.3'),
			cw('Physics, Society, Engineering each', '+0.25', '+0.5', '+1')
		]
	},
	{
		ethicKey: 'ethic_spiritualist',
		rows: [civ('Unity', '+0.25', '+0.5', '+0.75'), cw('Unity', '+0.5', '+1', '+2')]
	},
	{
		ethicKey: 'ethic_militarist',
		rows: [
			civ('Naval Capacity', '+0.125', '+0.25', '+0.375'),
			cw('Naval Capacity', '+1', '+2', '+4')
		]
	},
	{
		ethicKey: 'ethic_pacifist',
		rows: [civ('Amenities', '+100', '+200', '+300'), cw('Amenities', '+200', '+400', '+800')]
	},
	{
		ethicKey: 'ethic_xenophobe',
		rows: [
			civ('Citizen Happiness', '+0.625%', '+1.25%', '+1.875%'),
			cw('Citizen Happiness', '+1%', '+2%', '+4%')
		]
	},
	{
		ethicKey: 'ethic_xenophile',
		rows: [civ('Pop Upkeep', '−0.625%', '−1.25%', '−1.875%'), cw('Pop Upkeep', '−1%', '−2%', '−4%')]
	}
];
