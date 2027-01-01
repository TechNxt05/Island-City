import type { Game } from '../game/game';
import { readCard, writeCard } from '../game/recipe';

/** Sending a character to somebody else: the code to copy, a small file, and the phone's own share sheet. */
const el = (tag: string, html = '', cls = '') => { const e = document.createElement(tag); e.innerHTML = html; if (cls) e.className = cls; return e; };
const button = (text: string, on: () => void, cls = 'btn') => { const b = el('button', text, cls) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', on); return b; };
const field = (label: string) => { const a = document.createElement('textarea'); a.className = 'card-code'; a.rows = 4; a.spellcheck = false; a.autocomplete = 'off'; a.setAttribute('aria-label', label); /* letters typed here must not drive the game */ for (const k of ['keydown', 'keyup'] as const) a.addEventListener(k, (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); return a; };
export function sendBox(g: Game, name: string, look: string): HTMLElement {
  const text = writeCard(name, look), box = el('div', '<h3>Send this character</h3><p class="hint">This code holds the face, body, hair and clothes, and nothing about you or your progress. Anyone can add the character to their own game with it.</p>', 'cardbox'), code = field('Character code'), row = el('div', '', 'chips'); code.readOnly = true; code.value = text; code.addEventListener('focus', () => code.select());
  const copy = async () => { try { await navigator.clipboard.writeText(text); g.toast('Character code copied', 'good'); } catch { code.focus(); code.select(); g.toast('Press Ctrl+C to copy the code'); } };
  const file = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })); a.href = url; a.download = `island-city-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'character'}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  row.append(button('Copy code', () => void copy(), 'btn go'), button('Save as a file', file)); if (typeof navigator.share === 'function') row.append(button('Share', () => void navigator.share({ title: `${name}, an Island City character`, text }).catch(() => { /* closed */ }))); box.append(code, row); return box;
}
export function addBox(g: Game, done: (name: string, look: string) => Promise<boolean>): HTMLElement {
  const box = el('div', '<h3>Add a character from a code</h3>', 'cardbox'), code = field('Paste a character code'), row = el('div', '', 'chips'), pick = document.createElement('input'); let busy = false; code.placeholder = 'Paste the code here'; pick.type = 'file'; pick.accept = '.txt,text/plain'; pick.hidden = true;
  const go = async () => { if (busy) return; const c = readCard(code.value); if (!c) return g.toast('That is not a character code. Copy the whole text and try again.', 'bad'); busy = true; if (!(await done(c.name, c.look))) g.toast('Some parts of this character did not load. Try again.', 'bad'); busy = false; };
  pick.addEventListener('change', () => { const f = pick.files?.[0]; pick.value = ''; if (!f) return; if (f.size > 5000) return g.toast('That file is not a character.', 'bad'); void f.text().then((t) => { code.value = t.trim(); return go(); }); }); row.append(button('Add', () => void go(), 'btn go'), button('Open a file', () => pick.click())); box.append(code, row, pick); return box;
}
