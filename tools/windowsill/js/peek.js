// Rest on a link to another note and a small card shows what's in it.
import { html } from './render.js';
const CUT = 2200;
export function peeking({ view, find, open, fileUrl, blocked }) {
  let card = null, on = null, wait = 0, gone = 0; const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const close = () => { clearTimeout(wait); clearTimeout(gone); on = null; if (!card) return; const c = card; card = null; c.classList.add('leaving'); setTimeout(() => c.remove(), matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 130); }, soon = () => { clearTimeout(wait); clearTimeout(gone); gone = setTimeout(close, 220); };
  // the link is redrawn while you type around it, so measure whichever part of it is under the pointer
  const show = (a, x) => {
    const n = find(a.dataset.note); if (!n || !a.isConnected || blocked()) return; close(); on = a; let b = n.body; if (b.length > CUT) { const i = b.lastIndexOf('\n\n', CUT); b = b.slice(0, i > CUT / 3 ? i : CUT) + '\n\n…'; }
    const c = card = el('div', 'peek'), h = el('button', 'peek-t', n.title), d = html(b, fileUrl); h.type = 'button'; h.onclick = () => { close(); open(n.id); }; d.className = 'rendered'; if (!d.textContent.trim() && !d.querySelector('img')) d.replaceChildren(el('p', 'peek-e', 'Nothing written yet')); d.querySelectorAll('input').forEach(i => { i.disabled = true; }); d.querySelectorAll('a').forEach(k => { if (k.dataset.note) k.onclick = () => { const m = find(k.dataset.note); if (m) { close(); open(m.id); } }; else { k.target = '_blank'; k.rel = 'noopener'; } }); c.append(h, d); c.onpointerenter = () => clearTimeout(gone); c.onpointerleave = soon; document.body.append(c);
    const R = [...a.getClientRects()], r = R.find(q => x >= q.left - 2 && x <= q.right + 2) || R[0], place = () => { const w = c.offsetWidth, k = c.offsetHeight, up = r.bottom + k + 16 > innerHeight && r.top - k - 8 > 8; c.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left - 14)) + 'px'; c.style.top = (up ? r.top - k - 8 : Math.max(10, Math.min(r.bottom + 8, innerHeight - k - 10))) + 'px'; c.classList.toggle('more', d.scrollHeight > d.clientHeight + 4); };
    place(); d.querySelectorAll('img').forEach(i => { i.onload = place; }); d.addEventListener('scroll', () => c.classList.toggle('more', d.scrollTop + d.clientHeight < d.scrollHeight - 4), { passive: true });
  };
  const root = view.dom; root.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const a = e.target.closest?.('[data-note]'); if (!a) return; if (a === on || (card && on?.dataset.note === a.dataset.note)) return clearTimeout(gone); clearTimeout(wait); const x = e.clientX; wait = setTimeout(() => show(a, x), card ? 160 : 420); });
  root.addEventListener('pointerout', e => { if (e.target.closest?.('[data-note]') && !e.relatedTarget?.closest?.('[data-note]')) { clearTimeout(wait); if (card) soon(); } });
  addEventListener('pointerdown', e => { if (!card?.contains(e.target)) close(); }, true); addEventListener('keydown', close, true); addEventListener('blur', close); document.querySelector('#scroll').addEventListener('scroll', close, { passive: true }); addEventListener('contextmenu', close, true);
  return close;
}
