// Names in an effect text that carry the game's tooltip or point at a game object (the
// extraction's `description_ref`): a rule split into plain text and named parts, for RuleText
// to underline.

export interface TextRef {
	label: string;
	tooltip: string | null;
	object?: string | null; // "job:foundry", "building:<key>", "technology:<key>", "trait:<key>", …
}
export type Segment = { text: string; tip?: string; object?: string };

// Each occurrence of a label becomes its own segment, the longest label first where two
// overlap ("Robot Assembly Plant" over "Robot"). A label with neither tooltip nor object stays
// plain text.
export function splitRefs(text: string, refs: TextRef[] | undefined): Segment[] {
	const named = (refs ?? []).filter((r) => r.label && (r.tooltip || r.object));
	if (!named.length) return [{ text }];
	const sorted = [...named].sort((a, b) => b.label.length - a.label.length);
	const out: Segment[] = [];
	let plain = '';
	let i = 0;
	while (i < text.length) {
		const hit = sorted.find((r) => text.startsWith(r.label, i));
		if (hit) {
			if (plain) out.push({ text: plain });
			plain = '';
			out.push({
				text: hit.label,
				...(hit.tooltip ? { tip: hit.tooltip } : {}),
				...(hit.object ? { object: hit.object } : {})
			});
			i += hit.label.length;
		} else plain += text[i++];
	}
	if (plain) out.push({ text: plain });
	return out;
}
