import {
	loadPrescriptedEmpires,
	loadEntityNames,
	loadModifierIndex,
	loadEthics,
	loadEthicGameplayRefs,
	loadCivics,
	loadOrigins,
	loadArchetypes,
	loadHistoryTraitKeys
} from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	predefined: loadPrescriptedEmpires(),
	names: loadEntityNames(),
	modifierIndex: loadModifierIndex(),
	ethics: loadEthics(),
	gameplayRefs: loadEthicGameplayRefs(),
	civics: loadCivics(),
	origins: loadOrigins(),
	// Trait-pick / point budgets, checked like the Species page does (see #lib/limits).
	archetypes: loadArchetypes(),
	historyTraits: loadHistoryTraitKeys()
});
