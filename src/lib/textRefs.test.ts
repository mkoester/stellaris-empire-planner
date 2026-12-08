import { describe, it, expect } from 'vitest';
import { splitRefs } from '#lib/textRefs.ts';

describe('splitRefs', () => {
	const refs = [
		{ label: 'Robot', tooltip: 'Simple machines.' },
		{ label: 'Robot Assembly Plant', tooltip: 'A factory.' },
		{ label: 'Adaptive Frames', tooltip: null }
	];

	it('marks each named part, the longest name first', () => {
		expect(splitRefs('Homeworld: Robot Assembly Plant', refs)).toEqual([
			{ text: 'Homeworld: ' },
			{ text: 'Robot Assembly Plant', tip: 'A factory.' }
		]);
		expect(splitRefs('Robot Pops: 800', refs)).toEqual([
			{ text: 'Robot', tip: 'Simple machines.' },
			{ text: ' Pops: 800' }
		]);
	});

	it('keeps the object behind a name, with or without a tooltip', () => {
		expect(
			splitRefs('Industrial Jobs pay', [
				{ label: 'Industrial Jobs', tooltip: null, object: 'jobs:foundry,artisan' }
			])
		).toEqual([{ text: 'Industrial Jobs', object: 'jobs:foundry,artisan' }, { text: ' pay' }]);
	});

	it('leaves a name without tooltip, and a text without refs, plain', () => {
		expect(splitRefs('Mechanical Trait: Adaptive Frames', refs)).toEqual([
			{ text: 'Mechanical Trait: Adaptive Frames' }
		]);
		expect(splitRefs('Anything', undefined)).toEqual([{ text: 'Anything' }]);
	});
});
