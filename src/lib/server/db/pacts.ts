// The Pacts page: the diplomatic action that forms each pact, its influence upkeep and the game
// rules its notes cite (#lib/pacts.ts lists the pacts).
import { freeText, PACTS, type FreeCase } from '#lib/pacts.ts';
import { db } from './client';
import type { Trigger } from './traditions';

export interface PactAction {
	key: string;
	name: string | null;
	description: string | null;
	aiAcceptanceBase: number | null;
	possible: Trigger | null;
}

export interface PactUpkeep {
	resource: string;
	amount: number;
	free: string[]; // when it is not charged, each case as text
}

export interface PactData {
	actions: Record<string, PactAction>;
	upkeep: Record<string, PactUpkeep[]>; // per upkeep key, per partner a month
	rules: Record<string, string[]>; // the cited rules → the keys each uses
	defines: { researchSpeed: number | null; commercialShare: number | null };
}

const parse = (s: string | null): Trigger | null => (s === null ? null : JSON.parse(s));
const marks = (n: number) => Array.from({ length: n }, () => '?').join(',');

export function loadPacts(): PactData {
	const forms = PACTS.map((p) => p.form);
	const actions = db()
		.prepare(
			`SELECT key, name, description, ai_acceptance_base, possible_json
			 FROM diplomatic_action WHERE key IN (${marks(forms.length)})`
		)
		.all(...forms) as Array<{
		key: string;
		name: string | null;
		description: string | null;
		ai_acceptance_base: number | null;
		possible_json: string | null;
	}>;
	const upkeepKeys = PACTS.flatMap((p) => (p.upkeep ? [p.upkeep] : []));
	const upkeep = db()
		.prepare(
			`SELECT key, resource, amount, free_json FROM diplomacy_upkeep
			 WHERE kind = 'upkeep' AND scope = 'per_relation' AND key IN (${marks(upkeepKeys.length)})
			 ORDER BY sort_order`
		)
		.all(...upkeepKeys) as Array<{
		key: string;
		resource: string;
		amount: number;
		free_json: string | null;
	}>;
	const ruleKeys = [
		...new Set(PACTS.flatMap((p) => p.notes.flatMap((n) => (n.rule ? [n.rule] : []))))
	];
	const rules = ruleKeys.length
		? (db()
				.prepare(`SELECT key, uses_json FROM game_rule WHERE key IN (${marks(ruleKeys.length)})`)
				.all(...ruleKeys) as Array<{ key: string; uses_json: string }>)
		: [];
	const define = (key: string) =>
		(
			db().prepare(`SELECT value FROM game_define WHERE key = ?`).get(key) as
				{ value: number } | undefined
		)?.value ?? null;

	// names of what the free cases name
	const named = (sql: string) =>
		Object.fromEntries(
			(db().prepare(sql).all() as Array<{ key: string; name: string | null }>).flatMap((r) =>
				r.name ? [[r.key, r.name]] : []
			)
		) as Record<string, string>;
	const names = {
		perk: named(`SELECT key, name FROM federation_perk`),
		law: named(
			`SELECT l.key, c.name || ': ' || l.name AS name FROM federation_law l
			 JOIN federation_law_category c ON c.key = l.category_key`
		),
		ascension: named(`SELECT key, name FROM ascension_perk`)
	};

	const byKey: Record<string, PactUpkeep[]> = {};
	for (const u of upkeep)
		(byKey[u.key] ??= []).push({
			resource: u.resource,
			amount: u.amount,
			free: u.free_json
				? (JSON.parse(u.free_json) as FreeCase[]).map((c) => freeText(c, names))
				: []
		});
	return {
		actions: Object.fromEntries(
			actions.map((a) => [
				a.key,
				{
					key: a.key,
					name: a.name,
					description: a.description,
					aiAcceptanceBase: a.ai_acceptance_base,
					possible: parse(a.possible_json)
				}
			])
		),
		upkeep: byKey,
		rules: Object.fromEntries(rules.map((r) => [r.key, JSON.parse(r.uses_json) as string[]])),
		defines: {
			researchSpeed: define('RESEARCH_AGREEMENT_SPEED_MULT'),
			commercialShare: define('COMMERCIAL_PACTS_INCOME_PERCENTAGE')
		}
	};
}
