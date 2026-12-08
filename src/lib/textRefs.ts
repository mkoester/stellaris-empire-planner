// Names in an effect text that carry the game's tooltip (the extraction's `description_ref`):
// a rule split into plain text and named parts, for RuleText to underline.

export interface TextRef {
	label: string;
	tooltip: string | null;
}
export type Segment = { text: string; tip?: string };

// Each occurrence of a label becomes its own segment, the longest label first where two
// overlap ("Robot Assembly Plant" over "Robot"). A label without a tooltip stays plain text.
export function splitRefs(text: string, refs: TextRef[] | undefined): Segment[] {
	const withTip = (refs ?? []).filter((r) => r.tooltip && r.label);
	if (!withTip.length) return [{ text }];
	const sorted = [...withTip].sort((a, b) => b.label.length - a.label.length);
	const out: Segment[] = [];
	let plain = '';
	let i = 0;
	while (i < text.length) {
		const hit = sorted.find((r) => text.startsWith(r.label, i));
		if (hit) {
			if (plain) out.push({ text: plain });
			plain = '';
			out.push({ text: hit.label, tip: hit.tooltip! });
			i += hit.label.length;
		} else plain += text[i++];
	}
	if (plain) out.push({ text: plain });
	return out;
}
