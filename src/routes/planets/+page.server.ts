import { loadPlanetClasses, loadInitializers, loadPlanetInfo } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	planetClasses: loadPlanetClasses(),
	initializers: loadInitializers(),
	// what each world gives and how to get one (its info chip)
	planetInfo: loadPlanetInfo()
});
