import { STORAGE } from '../config';
import { L } from '../i18n';

// The F2 panel: sliders the tester moves while playing, saved per browser. This is how look and
// feel get decided: drafts go in as slider values, the tester picks on their own screen, and the
// picked numbers become the new defaults in code. Keep sliders to presentation (colours, sizes,
// effects); a slider that changes game rules makes replays disagree.
//
// Add a slider: one line in SLIDERS, then read it with tune('id') where it is drawn.

interface Slider { id: string; no: string; en: string; min: number; max: number; step: number; def: number }

const SLIDERS: Slider[] = [
  { id: 'light', no: 'Lys (%)', en: 'Light (%)', min: 0, max: 100, step: 1, def: 45 },
  { id: 'squirrelSize', no: 'Ekornstørrelse (%)', en: 'Squirrel size (%)', min: 50, max: 250, step: 5, def: 130 },
  { id: 'models', no: 'Modeller (0 = gråboks, 1 = modeller)', en: 'Models (0 = grey box, 1 = models)', min: 0, max: 1, step: 1, def: 1 },
  { id: 'feltSheen', no: 'Filt: lodden kant (%)', en: 'Felt: fuzzy edge (%)', min: 0, max: 100, step: 5, def: 100 },
  { id: 'feltBump', no: 'Filt: fibre (%)', en: 'Felt: fibres (%)', min: 0, max: 400, step: 10, def: 160 },
  { id: 'furLength', no: 'Pels: lengde (%, 0 = av)', en: 'Fur: length (%, 0 = off)', min: 0, max: 200, step: 10, def: 100 },
  { id: 'markSize', no: 'Læringsmerke (%)', en: 'Learning mark (%)', min: 0, max: 250, step: 5, def: 150 },
  { id: 'gore', no: 'Søl', en: 'Gore', min: 0, max: 3, step: 0.25, def: 1 },
  { id: 'routeAlpha', no: 'Rutelinjer: synlighet (%)', en: 'Route lines: opacity (%)', min: 0, max: 100, step: 5, def: 55 },
  { id: 'routeWidth', no: 'Rutelinjer: bredde (cm)', en: 'Route lines: width (cm)', min: 1, max: 20, step: 1, def: 6 },
  { id: 'dirtBrown', no: 'Dirt: hvor brun (%, R for å se)', en: 'Dirt: how brown (%, R to see)', min: 0, max: 100, step: 5, def: 70 },
  { id: 'layerGap', no: 'Avstand mellom lag (R for å se)', en: 'Gap between layers (R to see)', min: 4, max: 40, step: 1, def: 15 },
  { id: 'layerFill', no: 'Lagenes tykkelse, resten er grøft (%)', en: 'Layer thickness, the rest is trench (%)', min: 30, max: 100, step: 5, def: 60 },
  { id: 'curveAmp', no: 'Svinger: hvor langt lagene bøyer (dm)', en: 'Bends: how far the layers swing (dm)', min: 0, max: 60, step: 1, def: 44 },
  { id: 'curveLen', no: 'Svinger: lengde på en hel S (ruter)', en: 'Bends: length of one full S (cells)', min: 10, max: 200, step: 5, def: 60 },
  { id: 'curvePinch', no: 'Svinger: lagene samles ved kryss (%)', en: 'Bends: layers draw together at crossings (%)', min: 0, max: 90, step: 5, def: 15 },
  { id: 'camFov', no: 'Kamera: synsvinkel (°)', en: 'Camera: field of view (°)', min: 15, max: 75, step: 1, def: 40 },
  { id: 'camHeight', no: 'Kamera: høyde', en: 'Camera: height', min: 0, max: 200, step: 1, def: 95 },
  { id: 'camDist', no: 'Kamera: avstand', en: 'Camera: distance', min: 60, max: 500, step: 5, def: 200 },
  { id: 'camLook', no: 'Kamera: ser mot høyde', en: 'Camera: look-at height', min: 0, max: 80, step: 1, def: 18 },
  { id: 'camTurnMax', no: 'Kamera: største dreiing (°)', en: 'Camera: largest turn (°)', min: 0, max: 85, step: 5, def: 85 },
];

const KEY = `${STORAGE}.tuning.v1`;
const values: Record<string, number> = load();
// Picks from earlier sessions reach tuning-picks.json too, as soon as the game loads on the dev server.
if (Object.keys(values).length) save();

function load(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(values)); } catch { /* private window: values live until reload */ }
  // On the dev server the picks also go to tuning-picks.json in the project folder (see
  // vite.config.ts), so Claude can read them and make them the defaults. Only the changed sliders.
  if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) {
    fetch('/__tuning', { method: 'POST', body: JSON.stringify(values) }).catch(() => { /* no dev server */ });
  }
}

export function tune(id: string): number {
  const s = SLIDERS.find((x) => x.id === id);
  if (!s) throw new Error(`no slider ${id}`);
  return values[id] ?? s.def;
}

let panel: HTMLDivElement | null = null;

export function toggleTuning(): void {
  if (panel) { panel.remove(); panel = null; return; }
  panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:12px;right:12px;width:300px;padding:12px;background:#151924ee;color:#dde3ee;font:13px system-ui;border-radius:8px;z-index:10';
  panel.innerHTML = `<b>F2 · ${L('Justering', 'Tuning')}</b>`;
  for (const s of SLIDERS) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin-top:10px';
    const out = document.createElement('span');
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: s.min, max: s.max, step: s.step, value: String(tune(s.id)) });
    input.style.width = '100%';
    const show = () => (out.textContent = ` ${tune(s.id)}${values[s.id] === undefined ? '' : ' *'}`);
    input.oninput = () => { values[s.id] = Number(input.value); save(); show(); };
    row.append(L(s.no, s.en), out, input);
    show();
    panel.append(row);
  }
  const reset = document.createElement('button');
  reset.textContent = L('Tilbake til standard', 'Reset to defaults');
  reset.style.marginTop = '12px';
  reset.onclick = () => { for (const k of Object.keys(values)) delete values[k]; save(); toggleTuning(); toggleTuning(); };
  panel.append(reset);
  document.body.append(panel);
}
