import { CFG } from '../config';

export interface Settings { sensitivity: number; bob: number; volume: number; captions: boolean; /** Lightning lights up the sky. */ flashes: boolean }
const PAW = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5.4" ry="4.6"/><ellipse cx="5" cy="10.5" rx="2.1" ry="2.8"/><ellipse cx="9.4" cy="6.4" rx="2.1" ry="3"/><ellipse cx="14.6" cy="6.4" rx="2.1" ry="3"/><ellipse cx="19" cy="10.5" rx="2.1" ry="2.8"/></svg>';
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
type Action = [label: string, run: () => void];

export class UI {
  private screen = $('#screen'); private hintUntil = 0; private capUntil = 0; private last: Record<string, number> = {}; private shown: Record<string, number> = {};
  constructor(private settings: Settings, private onSettings: () => void) { $('#lives').innerHTML = PAW.repeat(CFG.lives); }

  show(title: string, text: string, actions: Action[], o: { dark?: boolean; home?: boolean; controls?: boolean; settings?: boolean; credits?: [what: string, who: string][] } = {}) {
    this.screen.className = o.dark ? 'dark' : o.home ? 'home' : '';
    this.screen.innerHTML = '<section class="panel"><h1></h1><p></p><div class="row"></div></section>';
    const panel = this.screen.firstElementChild!;
    panel.querySelector('h1')!.textContent = title; panel.querySelector('p')!.textContent = text;
    actions.forEach(([label, run], i) => {
      const b = document.createElement('button');
      b.textContent = label; if (!i) b.className = 'primary'; b.onclick = run;
      panel.querySelector('.row')!.append(b);
    });
    if (o.controls) panel.insertAdjacentHTML('beforeend', '<dl><dt>W A S D</dt><dd>Move</dd><dt>Mouse</dt><dd>Look</dd><dt>Shift</dt><dd>Sprint</dd><dt>C</dt><dd>Crouch or stand</dd><dt>Space</dt><dd>Small jump</dd><dt>F</dt><dd>Hiss</dd><dt>Q</dt><dd>Meow</dd><dt>E</dt><dd>Eat, drink or push</dd><dt>Esc</dt><dd>Pause</dd></dl>');
    if (o.credits) { const dl = document.createElement('dl'); dl.className = 'credits'; for (const [what, who] of o.credits) dl.append(Object.assign(document.createElement('dt'), { textContent: what }), Object.assign(document.createElement('dd'), { textContent: who })); panel.append(dl); }
    if (o.settings) this.addSettings(panel);
    panel.querySelector('button')?.focus();
  }
  private addSettings(panel: Element) {
    const box = document.createElement('div'); box.className = 'settings';
    const s = this.settings;
    const range = (label: string, k: 'sensitivity' | 'bob' | 'volume', max: number, min = 0) => {
      const l = document.createElement('label'); l.textContent = label;
      const i = Object.assign(document.createElement('input'), { type: 'range', min: `${min}`, max: `${max}`, step: '0.05', value: `${s[k]}` });
      i.oninput = () => { s[k] = +i.value; this.onSettings(); };
      l.append(i); box.append(l);
    };
    range('Look speed', 'sensitivity', 2.5, 0.2); range('Camera movement', 'bob', 1); range('Volume', 'volume', 1);
    const tick = (label: string, k: 'captions' | 'flashes') => {
      const l = document.createElement('label'); l.textContent = label;
      const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: s[k] });
      c.onchange = () => { s[k] = c.checked; this.onSettings(); };
      l.append(c); box.append(l);
    };
    tick('Sound captions', 'captions'); tick('Lightning flashes', 'flashes'); panel.append(box);
  }
  hide() { this.screen.innerHTML = ''; }
  hud(on: boolean) { $('#hud').hidden = !on; }
  hint(text: string, now: number, time = 4) { $('#hint').textContent = text; this.hintUntil = now + time; }
  /** The key hint for something within reach. */
  prompt(text: string) { const p = $('#prompt'); if (p.textContent !== text) p.textContent = text; }
  /** Head down in food: the edges of the view close in. */
  headDown(on: boolean) { $('#down').style.opacity = on ? '1' : '0'; }
  caption(text: string, now: number) { if (this.settings.captions) { $('#caption').textContent = text; this.capUntil = now + 2.2; } }

  update(o: { lives: number; energy: number; fear: number; condition: number; nourishment: number; hissing: boolean }, now: number) {
    const lives = $('#lives'); lives.setAttribute('aria-label', `${o.lives} lives left`);
    [...lives.children].forEach((p, i) => p.classList.toggle('gone', i >= o.lives));
    for (const k of ['energy', 'fear', 'condition', 'nourishment'] as const) {
      const val = Math.round(o[k]), el = $(`[data-stat="${k}"]`);
      if (Math.abs(val - (this.last[k] ?? val)) >= 3) { this.shown[k] = now + 2.5; this.last[k] = val; }
      this.last[k] ??= val;
      el.classList.toggle('on', now < (this.shown[k] ?? 0) || (k === 'fear' ? val > 50 : val < (k === 'nourishment' ? CFG.nourishment.low : 45)));
      el.querySelector('meter')!.value = val;
    }
    $('#dread').style.opacity = `${Math.max(0, o.fear - 30) / 90}`;
    $('#fur').style.opacity = o.hissing ? '1' : '0';
    if (now > this.hintUntil) $('#hint').textContent = '';
    if (now > this.capUntil) $('#caption').textContent = '';
  }
}
