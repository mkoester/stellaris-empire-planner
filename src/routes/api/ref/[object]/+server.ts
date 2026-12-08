import { error, json } from '@sveltejs/kit';
import { loadRefCard } from '#lib/server/db/index.ts';

// The card behind a name in an effect text (`RefPopup`): a job, a job group, a building or a
// trait, fetched on first hover so pages need not carry them.
export function GET({ params }) {
	const card = loadRefCard(params.object);
	if (!card) error(404, 'no such object');
	return json(card);
}
