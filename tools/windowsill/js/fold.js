// Tuck away what's under a heading. The arrow lives in the margin and only shows when you point at the heading or type in it.
import { EditorView, codeFolding, foldEffect, unfoldEffect, foldedRanges } from './vendor.js';
import { headingsIn } from './headings.js';

const HEAD = /^ {0,3}(#{1,6})(?=[ \t])/;
// Quick look at the next line with words on it, enough to know if the heading has anything under it
export function hasBelow(doc, l) { const n = HEAD.exec(l.text)?.[1].length; if (!n) return false; for (let i = l.number + 1; i <= doc.lines; i++) { const t = doc.line(i).text; if (t.trim()) { const m = HEAD.exec(t); return !m || m[1].length > n; } } return false; }
export function foldAt(state, l) { let f = null; foldedRanges(state).between(l.to, l.to, (from, to) => { if (from === l.to) f = { from, to }; }); return f; }
function below(state, l) {
  const L = headingsIn(state.doc.toString()), i = L.findIndex(h => h.at === l.from); if (i < 0) return null; const next = L.slice(i + 1).find(h => h.n <= L[i].n);
  let z = next ? state.doc.lineAt(next.at).number - 1 : state.doc.lines; while (z > l.number && !state.doc.line(z).text.trim()) z--; return z > l.number ? { from: l.to, to: state.doc.line(z).to } : null;
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function toggleFold(view, l) {
  const was = foldAt(view.state, l), r = was || below(view.state, l); if (!r) return false; const sel = view.state.selection.main, inside = p => p > r.from && p <= r.to;
  view.dispatch({ effects: (was ? unfoldEffect : foldEffect).of(r), ...(!was && (inside(sel.head) || inside(sel.anchor)) ? { selection: { anchor: r.from } } : {}) });
  if (!calm()) requestAnimationFrame(() => { let e = view.domAtPos(l.from).node; e = (e.nodeType === 1 ? e : e.parentElement).closest('.cm-line'); if (!e) return; const end = was ? view.state.doc.lineAt(r.to).to : Infinity; let k = 0;
    while ((e = e.nextElementSibling) && k++ < 60) { if (was && view.posAtDOM(e) > end) break; e.animate(was ? [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .35, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'ease-out' }); } });
  return true;
}
// Open whatever hides this spot
export function reveal(view, at) { const E = []; foldedRanges(view.state).between(at, at, (from, to) => { if (from < at && to >= at) E.push(unfoldEffect.of({ from, to })); }); if (E.length) view.dispatch({ effects: E }); }

// A tucked away section always hangs off the end of a heading. If an edit gets in between, open it, so nothing you type ends up hidden
const loose = s => { const E = []; foldedRanges(s).between(0, s.doc.length, (from, to) => { const l = s.doc.lineAt(from); if (l.to !== from || !HEAD.test(l.text)) E.push(unfoldEffect.of({ from, to })); }); return E; };

let near = null;
export const folding = [
  EditorView.updateListener.of(u => { if (u.docChanged && foldedRanges(u.state).size && loose(u.state).length) queueMicrotask(() => { const E = loose(u.view.state); if (E.length) u.view.dispatch({ effects: E }); }); }),
  codeFolding({ placeholderDOM(view, open) { const b = document.createElement('button'); b.type = 'button'; b.className = 'cm-tucked'; b.title = 'Show this section'; b.setAttribute('aria-label', 'Show this section'); b.append(...[0, 1, 2].map(() => document.createElement('i'))); b.onmousedown = e => e.preventDefault(); b.onclick = e => { e.preventDefault(); toggleFold(view, view.state.doc.lineAt(view.posAtDOM(b))) || open(e); }; return b; } }),
  // Phones move a tap to the nearest words, so go by where the finger really was
  EditorView.domEventHandlers({
    touchstart(e) { const t = e.touches.length === 1 && e.touches[0], l = t && e.target.closest?.('.cm-fh.cm-in'); near = l && t.clientX < l.getBoundingClientRect().left + 2 ? { l, x: t.clientX, y: t.clientY } : null; return false; },
    touchend(e, view) { const n = near, t = e.changedTouches[0]; near = null; if (!n || !n.l.isConnected || Math.hypot(t.clientX - n.x, t.clientY - n.y) > 10) return false; e.preventDefault(); toggleFold(view, view.state.doc.lineAt(view.posAtDOM(n.l))); return true; },
  }),
  EditorView.domEventHandlers({ mousedown(e, view) { // the arrow is drawn beside the line, so it's the only part of it left of the words
    const t = e.target; if (e.button || !t.classList?.contains('cm-fh') || e.clientX >= t.getBoundingClientRect().left) return false; e.preventDefault(); return toggleFold(view, view.state.doc.lineAt(view.posAtDOM(t))) || true;
  } }),
];
