// The .glb files as data URLs (Vite's ?inline), so the single-file build still holds everything.
import squirrel from '../assets/models/squirrel.glb?inline';
import parachute from '../assets/models/parachute.glb?inline';
import snaptrap from '../assets/models/snaptrap.glb?inline';
import type { ModelName } from './models';

export const MODEL_URLS: Record<ModelName, string> = { squirrel, parachute, snaptrap };
