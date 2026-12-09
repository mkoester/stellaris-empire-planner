// The game's own "show as a %" flag per modifier (data DB `modifier_label.percent`: the
// `percentage` of common/scripted_modifiers; extraction 2026-12-09). Where the game sets none
// (its engine modifiers) or the DB predates the column, null: `formatModifierValue` then decides
// by the key's pattern.
import { db } from './client';

let flags: Map<string, boolean> | null = null;

function load(): Map<string, boolean> {
	const d = db();
	const cols = d.prepare('PRAGMA table_info(modifier_label)').all() as Array<{ name: string }>;
	if (!cols.some((c) => c.name === 'percent')) return new Map();
	const rows = d
		.prepare('SELECT modifier_key, percent FROM modifier_label WHERE percent IS NOT NULL')
		.all() as Array<{ modifier_key: string; percent: number }>;
	return new Map(rows.map((r) => [r.modifier_key, r.percent === 1]));
}

/** Whether the game shows this modifier as a %; null where it does not say. */
export function percentOf(key: string): boolean | null {
	flags ??= load();
	return flags.get(key) ?? null;
}
