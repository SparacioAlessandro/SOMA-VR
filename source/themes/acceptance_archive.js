// T04B with a scene for each theme: Acceptance with the stone in the hand, Analysis with the archivist's ledger.
import stone from './acceptance_stone.js';
import { ACTS, buildAnalysis } from './archive.js';
import { ownScenes } from './own_scenes.js';
export default ownScenes(stone, { id: 'acceptance_archive', label: 'Acceptance (stone) / Analysis (archivist), T04B', place: 'an archive room with a ledger', acts: ACTS, build: buildAnalysis });
