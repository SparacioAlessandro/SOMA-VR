// T06B with a scene for each theme: Gentleness in the garden with the bird in the hands, Calibration at a laboratory balance.
import gentle from './gentleness_hands.js';
import { buildLab } from './calibration_lab.js';
import { ownScenes } from './own_scenes.js';
export default ownScenes(gentle, { id: 'gentleness_lab', label: 'Gentleness (bird) / Calibration (laboratory scale), T06B', place: 'a laboratory balance', build: buildLab });
