import { loadEthicGameplayRefs, loadEthics, loadFederations } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	ethics: loadEthics(),
	gameplayRefs: loadEthicGameplayRefs(),
	federationTypes: loadFederations().federationTypes // "Can form federation"
});
