import { describe, it, expect } from 'vitest';
import { workedModifiers, workedOutput } from '#lib/jobs.ts';

const job = (
	amount: number,
	resources: [string, string, number][],
	modifiers: [string, number][] = []
) => ({
	job: 'x',
	name: null,
	amount,
	modifiers: modifiers.map(([key, value]) => ({ key, value, label: null, positiveIsGood: true })),
	resources: resources.map(([kind, resource, n]) => ({
		kind: kind as 'produces' | 'upkeep',
		resource,
		amount: n
	}))
});

describe('workedOutput', () => {
	it('scales each job by its workforce (per 100) and nets upkeep against output', () => {
		const artisan = job(200, [
			['produces', 'consumer_goods', 6],
			['upkeep', 'minerals', 6]
		]);
		expect(workedOutput([artisan])).toEqual([
			{ resource: 'consumer_goods', amount: 12 },
			{ resource: 'minerals', amount: -12 }
		]);
	});

	it('sums resources across jobs and drops those that cancel out', () => {
		const lab = (r: string) =>
			job(60, [
				['produces', r, 3],
				['upkeep', 'consumer_goods', 1.5]
			]);
		expect(
			workedOutput([
				lab('physics_research'),
				lab('society_research'),
				job(30, [['produces', 'consumer_goods', 6]])
			])
		).toEqual([
			{ resource: 'physics_research', amount: 1.8 },
			{ resource: 'society_research', amount: 1.8 }
		]);
	});
});

describe('workedModifiers', () => {
	it("scales a job's non-resource effects by its workforce and sums them", () => {
		// 4.6.1 Robot Assembly Plant: 100 Roboticist workforce, +2 pop assembly per 100
		const roboticist = job(100, [['upkeep', 'alloys', 2]], [['planet_pop_assembly_add', 2]]);
		expect(workedModifiers([roboticist, job(50, [], [['planet_pop_assembly_add', 2]])])).toEqual([
			{ key: 'planet_pop_assembly_add', value: 3, label: null, positiveIsGood: true }
		]);
		expect(workedModifiers([job(100, [], [['a', 1]]), job(100, [], [['a', -1]])])).toEqual([]);
	});
});
