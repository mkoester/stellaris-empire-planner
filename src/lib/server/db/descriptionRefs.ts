// The names an effect text shows, with the game's tooltip and the object each stands for (the
// extraction's description_ref): RuleText / LinkedText underline them. Sources: civic, origin,
// council_position, edict, agenda, building.
import { db } from './client';
import type { TextRef } from '#lib/textRefs.ts';

type Row = {
	source: string;
	source_key: string;
	label: string;
	object: string | null;
	tooltip: string | null;
};
const rows = (where: string, ...params: string[]) =>
	db()
		.prepare(
			`SELECT source, source_key, label, object, tooltip FROM description_ref
			 WHERE (tooltip IS NOT NULL OR object IS NOT NULL) ${where}
			 ORDER BY source, source_key, sort_order`
		)
		.all(...params) as Row[];
const ref = (r: Row): TextRef => ({ label: r.label, tooltip: r.tooltip, object: r.object });

/** One source's refs by its key ("building" → building key → refs). */
export function refsFor(source: string): Map<string, TextRef[]> {
	const out = new Map<string, TextRef[]>();
	for (const r of rows('AND source = ?', source))
		(out.get(r.source_key) ?? out.set(r.source_key, []).get(r.source_key)!).push(ref(r));
	return out;
}

/** Civics' and origins' refs, by "civic:<key>" / "origin:<key>" (the pages pass them to RuleText). */
export function loadDescriptionRefs(): Record<string, TextRef[]> {
	const out: Record<string, TextRef[]> = {};
	for (const r of rows("AND source IN ('civic', 'origin')"))
		(out[`${r.source}:${r.source_key}`] ??= []).push(ref(r));
	return out;
}
