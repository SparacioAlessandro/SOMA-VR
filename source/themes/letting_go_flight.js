// T05B with a scene for each theme: Letting Go in the mountain river, Orientation at a small airfield.
import river from './letting_go_river.js';
import { buildFlight } from './flight.js';
import { ownScenes } from './own_scenes.js';
export default ownScenes(river, {
  id: 'letting_go_flight', label: 'Letting Go (river) / Orientation (pilot), T05B', place: 'a small plane over an airfield, with instruments',
  acts: [{ id: 'drift', line: 3, from: 20, to: 45 }, { id: 'set compass', line: 7, from: 46.4, to: 49.1 }, { id: 'back on course', line: 8, from: 53, to: 59.5 }, { id: 'altitude', line: 9, from: 64, to: 69 }, { id: 'gust', line: 10, from: 71.6, to: 82.5 }],
  build: buildFlight,
});
