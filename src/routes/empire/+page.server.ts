import { unlocksByPick } from '#lib/unlocks.ts';
import {
	loadPrescriptedEmpires,
	loadEntityNames,
	loadModifierIndex,
	loadEthics,
	loadEthicGameplayRefs,
	loadCivics,
	loadOrigins,
	loadArchetypes,
	loadHistoryTraitKeys,
	loadArkshipTypes,
	loadBuildingsByUnlock,
	loadCouncilPositions,
	loadJobSwapsBySource,
	loadOwnedBuildings,
	loadPickUnlocks,
	loadDescriptionRefs
} from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const civics = loadCivics();
	const origins = loadOrigins();
	// Only what the civics' and origins' chips need: the page's data is in its HTML.
	const picks = new Set([...civics, ...origins].map((p) => p.key));
	const pickOnly = <T>(byKey: Record<string, T>) =>
		Object.fromEntries(Object.entries(byKey).filter(([k]) => picks.has(k)));
	return {
		predefined: loadPrescriptedEmpires(),
		names: loadEntityNames(),
		modifierIndex: loadModifierIndex(),
		ethics: loadEthics(),
		gameplayRefs: loadEthicGameplayRefs(),
		civics,
		origins,
		// Trait-pick / point budgets, checked like the Species page does (see #lib/limits).
		archetypes: loadArchetypes(),
		historyTraits: loadHistoryTraitKeys(),
		arkshipTypes: loadArkshipTypes(), // the Arkship homeworld's type, named
		// The chips under each civic and origin in "Gameplay Effects", as on their own pages: job
		// swaps, buildings, branch office buildings, council seat, agendas and edicts.
		jobSwaps: pickOnly(loadJobSwapsBySource()),
		buildings: pickOnly(loadBuildingsByUnlock()),
		owned: loadOwnedBuildings().filter((b) => b.ownerType === 'corporate'),
		council: pickOnly(loadCouncilPositions()),
		unlocks: unlocksByPick(loadPickUnlocks()),
		// the names in those texts, with the game's tooltip (RuleText underlines them)
		descriptionRefs: loadDescriptionRefs()
	};
};
