import { BRANCHES, TIER_COST } from '../data/branches';
import { TRAPS, trapIndex } from '../data/traps';
import { RULES, betweenWaves, canBuy, pointsLeft, takenAt, tiersOf, type World } from '../core/world';
import { Cmd, pack } from '../core/simInput';
import { L } from '../i18n';

// The talent tree on screen (B-017): a picker for the two departments at the start of a run, and
// a panel with the tree, the talent points and the next fork to buy between waves. It reads the
// world and only queues packed commands (Pick, Buy) for the simulation, like the mouse does; the
// simulation decides if they are allowed. Plain DOM, grey-box styling.

const toolNames: Record<string, [string, string]> = { dig: ['Grav', 'Dig'] };
const nameOf = (id: string): string => L(...(toolNames[id] ?? TRAPS[trapIndex(id)].name));

const CSS = `
.tp { position: absolute; color: #d6dde8; font: 15px system-ui; background: #0b0e15e0; border: 1px solid #2c3446; border-radius: 8px; padding: 10px 12px; pointer-events: auto; }
.tp h3 { margin: 0 0 6px; font-size: 17px; }
.tp .muted { color: #8a94a6; }
.tp .row { margin: 3px 0; }
.tp button { font: 14px system-ui; color: #e8edf5; background: #1d2433; border: 1px solid #3a4560; border-radius: 6px; padding: 4px 8px; margin: 2px 4px 2px 0; cursor: pointer; text-align: left; }
.tp button:hover:not(:disabled) { background: #2a3550; border-color: #6d84b8; }
.tp button:disabled { opacity: 0.4; cursor: default; }
.tp .cards { display: grid; grid-template-columns: repeat(2, minmax(260px, 1fr)); gap: 10px; }
.tp .card { border: 1px solid #2c3446; border-radius: 8px; padding: 8px 10px; background: #121826; }
.tp .card.off { opacity: 0.35; }
.tp .pts { font-size: 18px; font-weight: 600; color: #ffd84a; }
`;

export class TalentPanel {
  private readonly tree = document.createElement('div');
  private readonly picker = document.createElement('div');
  private key = '';
  /** Picking again before anything is placed: which slot is being picked now (-1 = not re-picking). */
  private repick = -1;

  constructor(host: HTMLElement, private readonly send: (packed: number) => void) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.tree.className = 'tp';
    Object.assign(this.tree.style, { right: '16px', top: '12px', width: '330px' });
    this.picker.className = 'tp';
    Object.assign(this.picker.style, { left: '50%', top: '50%', transform: 'translate(-50%, -50%)', maxWidth: '720px' });
    host.append(this.tree, this.picker);
  }

  reset(): void {
    this.key = '';
    this.repick = -1;
    this.buys = [];
  }

  /** Buy buttons and the line over them, updated in place so a click never lands on a button being replaced. */
  private buys: { b: HTMLButtonElement; branch: number; tier: number; choice: number }[] = [];
  private head = document.createElement('div');
  private hint = document.createElement('div');

  update(w: World): void {
    // Rebuild only when the tree itself changes; points and what can be bought now are updated in place.
    const key = JSON.stringify([w.phase, w.prepAt, w.branches, w.nodes, w.traps.length > 0, w.digsLeft === RULES.digBudget, this.repick]);
    if (key !== this.key) {
      this.key = key;
      this.drawPicker(w);
      this.drawTree(w);
    }
    this.refresh(w);
  }

  private refresh(w: World): void {
    const head = `<span class="pts">${L('Talentpoeng', 'Talent points')}: ${pointsLeft(w)}</span> <span class="muted">(${L('tjent', 'earned')} ${w.points})</span>`;
    if (this.head.innerHTML !== head) this.head.innerHTML = head;
    for (const x of this.buys) x.b.disabled = !canBuy(w, x.branch, x.tier, x.choice);
    const open = w.sandbox || (w.phase === 'run' && betweenWaves(w));
    const hint = w.sandbox ? L('Sandkasse: nodene slås av og på gratis.', 'Sandbox: nodes switch on and off for free.')
      : open ? L('Kjøp neste trinn nå (mellom bølgene). Hold musa over for hva den gjør.', 'Buy the next tier now (between waves). Hover for what it does.')
      : L('Neste trinn kjøpes mellom bølgene.', 'The next tier is bought between waves.');
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
  }

  private button(label: string, title: string, enabled: boolean, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.innerHTML = label;
    b.title = title;
    b.disabled = !enabled;
    b.tabIndex = -1;
    // No focus, so space (release the scurry) never presses a button by accident.
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  }

  /** The slot being picked now: 0 primary, 1 secondary, -1 = none. */
  private slot(w: World): number {
    if (w.sandbox || w.phase !== 'prep') return -1;
    if (this.repick >= 0) return this.repick;
    if (w.branches[0] < 0) return 0;
    if (w.branches[1] < 0) return 1;
    return -1;
  }

  private drawPicker(w: World): void {
    const slot = this.slot(w);
    this.picker.style.display = slot < 0 ? 'none' : 'block';
    this.picker.replaceChildren();
    if (slot < 0) return;
    const h = document.createElement('h3');
    h.textContent = slot === 0
      ? L('Velg din primære avdeling (alle trinn)', 'Choose your primary department (all tiers)')
      : L('Velg din sekundære avdeling (bare trinn 1–2)', 'Choose your secondary department (tiers 1–2 only)');
    const sub = document.createElement('div');
    sub.className = 'muted row';
    sub.textContent = L('Klikk på én av de to første nodene. Den andre er borte resten av runden.', 'Click one of the two first-tier nodes. The other is gone for the rest of the run.');
    const cards = document.createElement('div');
    cards.className = 'cards';
    BRANCHES.forEach((b, i) => {
      const other = w.branches[1 - slot] === i;
      const ok = !other && (slot === 1 || b.primary);
      const card = document.createElement('div');
      card.className = ok ? 'card' : 'card off';
      const base = b.base.length ? b.base.map(nameOf).join(', ') : L('ingenting; trinn 1 er fella', 'nothing; tier 1 is the trap');
      card.innerHTML = `<b>${L(...b.name)}</b> <span class="muted">· ${b.dept}</span><div class="muted">${L(...b.role)}</div><div class="row">${L('Følger med', 'Comes with')}: ${base}</div>`;
      b.tiers[0].forEach((n, c) => {
        card.append(this.button(`<b>${L(...n.name)}</b><br><span class="muted">${L(...n.text)}</span>`, '', ok, () => {
          this.send(pack({ cmd: Cmd.Pick, cx: i, cy: slot, cz: c }));
          if (this.repick >= 0) this.repick = slot === 0 ? 1 : -1;
        }));
      });
      cards.append(card);
    });
    this.picker.append(h, sub, cards);
  }

  private drawTree(w: World): void {
    const owned = w.sandbox ? BRANCHES.map((_, i) => i) : w.branches.filter((b) => b >= 0);
    this.tree.style.display = owned.length === 0 ? 'none' : 'block';
    this.tree.replaceChildren();
    if (owned.length === 0) return;
    this.buys = [];
    this.tree.append(this.head);
    for (const b of owned) {
      const br = BRANCHES[b];
      const title = document.createElement('div');
      title.className = 'row';
      const role = w.sandbox ? '' : w.branches[0] === b ? L('primær', 'primary') : L('sekundær', 'secondary');
      title.innerHTML = `<b>${L(...br.name)}</b> <span class="muted">${role}</span>`;
      this.tree.append(title);
      const tiers = tiersOf(w, b);
      for (let t = 0; t < tiers; t++) {
        const row = document.createElement('div');
        row.className = 'row';
        const taken = takenAt(w, b, t);
        if (taken >= 0 && !w.sandbox) {
          row.innerHTML = `${t + 1}. ✓ ${L(...br.tiers[t][taken].name)}`;
        } else if (t === 0 && w.sandbox) {
          row.innerHTML = `${t + 1}. <span class="muted">${br.tiers[0].map((n) => L(...n.name)).join(L(' og ', ' and '))}</span>`;
        } else {
          row.append(`${t + 1}. `);
          br.tiers[t].forEach((n, c) => {
            const on = w.sandbox && takenAt(w, b, t) === c;
            const cost = w.sandbox ? (on ? L(' (på)', ' (on)') : '') : ` (${TIER_COST[t]})`;
            const btn = this.button(`${on ? '✓ ' : ''}${L(...n.name)}${cost}`, L(...n.text), canBuy(w, b, t, c), () => this.send(pack({ cmd: Cmd.Buy, cx: b, cy: t, cz: c })));
            this.buys.push({ b: btn, branch: b, tier: t, choice: c });
            row.append(btn);
            if (c === 0) row.append(L(' eller ', ' or '));
          });
        }
        this.tree.append(row);
      }
      if (w.branches[0] === b && !w.sandbox) {
        const more = document.createElement('div');
        more.className = 'row muted';
        more.textContent = L('Trinn 3–5 kommer senere.', 'Tiers 3–5 come later.');
        this.tree.append(more);
      }
    }
    this.hint.className = 'row muted';
    this.tree.append(this.hint);
    if (!w.sandbox && w.phase === 'prep' && w.traps.length === 0 && w.digsLeft === RULES.digBudget && this.repick < 0) {
      this.tree.append(this.button(L('Bytt avdelinger', 'Change departments'), '', true, () => { this.repick = 0; this.key = ''; }));
    }
  }
}
