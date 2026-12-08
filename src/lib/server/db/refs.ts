// The card behind a name in an effect text (the extraction's description_ref.object), fetched on
// hover through /api/ref: a job with its base output, a job group ("Industrial Jobs"), a
// building, a trait — an auto-modding trait with what it turns into for which jobs.
import { db } from './client';
import { loadJobs, loadBuildings, type Job, type ReferenceBuilding } from './jobs';
import { loadTraitsForKeys, type Trait } from './species';
import { loadEntityNames } from './labels';
import { once } from '#lib/once.ts';
import { autoModRows } from '#lib/traits.ts';

// One row of an auto-modding trait's table: the trait of its category that these jobs prefer.
export interface AutoModRow {
	trait: string;
	name: string | null;
	modifiers: Trait['modifiers'];
	jobs: { key: string; name: string }[]; // once per name, in the game's job order
}
export type RefCard =
	// `via`: the civic or origin whose job swap gives the figures, for a job that only exists
	// through one (Catalytic Technician); null for the job's own base figures
	| { kind: 'job'; job: Job; via: string | null }
	| { kind: 'jobs'; jobs: Job[] }
	| { kind: 'building'; building: ReferenceBuilding }
	| { kind: 'trait'; name: string | null; trait: Trait; autoMod: AutoModRow[] };

// Read once per server process: the cards come from the same few tables on every hover.
const jobsByKey = once(() => new Map(loadJobs().map((j) => [j.key, j])));
const buildingsByKey = once(() => new Map(loadBuildings().map((b) => [b.key, b])));
const names = once(() => loadEntityNames());

// A job with no base figures of its own exists only through a swap: its figures there (the
// first civic/origin by key that swaps it in), with that civic's or origin's name.
function swappedJob(job: Job): RefCard {
	const rows = db()
		.prepare(
			`SELECT source_key, kind, resource, amount FROM job_swap_resource
			 WHERE swapped_job = ? AND side = 'swapped' ORDER BY source_key, kind, resource`
		)
		.all(job.key) as {
		source_key: string;
		kind: 'produces' | 'upkeep';
		resource: string;
		amount: number;
	}[];
	const source = rows[0]?.source_key;
	if (!source) return { kind: 'job', job, via: null };
	const resources = rows
		.filter((r) => r.source_key === source)
		.map(({ kind, resource, amount }) => ({ kind, resource, amount }));
	return { kind: 'job', job: { ...job, resources }, via: names()[source] ?? source };
}

function traitCard(key: string): RefCard | null {
	const [trait] = loadTraitsForKeys([key]);
	if (!trait) return null;
	const autoMod = db().prepare('SELECT auto_mod FROM trait WHERE key = ?').get(key) as
		{ auto_mod: number } | undefined;
	let rows: AutoModRow[] = [];
	if (autoMod?.auto_mod) {
		const prio = db()
			.prepare(
				`SELECT j.job_key AS job, j.trait_key AS trait, t.category
				 FROM job_auto_trait j JOIN trait t ON t.key = j.trait_key
				 ORDER BY j.job_key, j.sort_order`
			)
			.all() as { job: string; trait: string; category: string | null }[];
		const groups = autoModRows(prio, trait.category);
		const traits = new Map(loadTraitsForKeys(groups.map((g) => g.trait)).map((t) => [t.key, t]));
		const jobs = jobsByKey();
		// the game's job order (pop_jobs files): the common worker and specialist jobs come first
		const index = new Map([...jobs.keys()].map((k, i) => [k, i]));
		const order = (j: string) => index.get(j) ?? Infinity;
		rows = groups.map((g) => ({
			trait: g.trait,
			name: traits.get(g.trait)?.name ?? null,
			modifiers: traits.get(g.trait)?.modifiers ?? [],
			// two jobs of one name ("Aid Worker") show once, the first in the game's order
			jobs: [
				...new Map(
					g.jobs
						.sort((a, b) => order(b) - order(a))
						.map((j) => [jobs.get(j)?.name ?? j, { key: j, name: jobs.get(j)?.name ?? j }])
				).values()
			].reverse()
		}));
	}
	return { kind: 'trait', name: trait.name, trait, autoMod: rows };
}

// "job:foundry", "jobs:foundry,artisan", "building:<key>", "trait:<key>"; null when the DB has
// no such object (technology goes through /api/tech).
export function loadRefCard(object: string): RefCard | null {
	const [kind, key] = [object.slice(0, object.indexOf(':')), object.slice(object.indexOf(':') + 1)];
	if (kind === 'job') {
		const job = jobsByKey().get(key);
		if (!job) return null;
		return job.resources.length ? { kind: 'job', job, via: null } : swappedJob(job);
	}
	if (kind === 'jobs') {
		const jobs = key.split(',').flatMap((k) => jobsByKey().get(k) ?? []);
		return jobs.length ? { kind: 'jobs', jobs } : null;
	}
	if (kind === 'building') {
		const building = buildingsByKey().get(key);
		return building ? { kind: 'building', building } : null;
	}
	if (kind === 'trait') return traitCard(key);
	return null;
}
