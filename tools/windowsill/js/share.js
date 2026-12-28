// A whole note inside a link. The part after the # never leaves the browser, so nothing is uploaded anywhere.
// #n1<check>-<squeezed text>z : 1 is the version, the check notices a link that got cut, and the z keeps apps from trimming the end.
import { deflateSync, Inflate, strToU8, strFromU8 } from './vendor.js';

// Common words that both sides already know, so short notes make shorter links. Never change this without a new version number.
const KNOWN = strToU8('because there would about their which could other people really think first after before should where through every little something https://www.youtube.com/watch?v= https://open.spotify.com/ https://www. .com/ ","v":"strawberry","f":"dreamy","p":"grid","p":"dots","s":"#","a":"# this that with have from your what when will just like time some them than then into more only also been were they and the you for are but not all can was one out has his her how our - [ ] - [x] > [!tip] > [!note] **:** ==\n\n---\n\n### \n\n## \n\n1. \n\n- \n- ');
const LONGEST = 3e6;
const sum = u => { let a = 1, b = 0; for (const v of u) { a = (a + v) % 65521; b = (b + a) % 65521; } return (((b << 16) | a) >>> 0).toString(36).padStart(7, '0'); };
const letters = u => { let s = ''; for (let i = 0; i < u.length; i += 24576) s += btoa(String.fromCharCode.apply(null, u.subarray(i, i + 24576))); return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

// look: { v: theme, f: font, p: paper, s: page color, a: accent, w: 0 for no window, d: 0 for no little details }
export function toLink({ title, body, look }) { const u = deflateSync(strToU8(JSON.stringify([title, body, look])), { level: 9, mem: 9, dictionary: KNOWN }); return 'n1' + sum(u) + '-' + letters(u) + 'z'; }
export const isLink = h => /^#?n\d+[0-9a-z]{7}-/.test(h);
// Throws 'cut' when part of the link is missing and 'new' when it was made by a later version
export function fromLink(h) {
  const m = /^#?n(\d+?)([0-9a-z]{7})-([\w-]*)/.exec(h.trim()); if (!m) throw new Error('cut'); if (m[1] !== '1') throw new Error('new');
  let out; try {
    const b = atob(m[3].replace(/z$/, '').replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(b, c => c.charCodeAt(0)); if (!m[3].endsWith('z') || sum(u) !== m[2]) throw 0;
    const parts = []; let n = 0; const f = new Inflate({ dictionary: KNOWN }, c => { n += c.length; if (n > LONGEST) throw 0; parts.push(c); }); for (let i = 0; i < u.length; i += 4096) f.push(u.subarray(i, i + 4096), i + 4096 >= u.length);
    const all = new Uint8Array(n); let at = 0; for (const c of parts) { all.set(c, at); at += c.length; } out = JSON.parse(strFromU8(all));
  } catch { throw new Error('cut'); }
  const [title, body, look] = Array.isArray(out) ? out : []; if (typeof body !== 'string') throw new Error('cut'); return { title: typeof title === 'string' ? title.slice(0, 140) : '', body: body.replace(/\r\n?/g, '\n'), look: look && typeof look === 'object' ? look : {} };
}

// What a note looks like once it leaves home. `note(name)` finds a note's text, `file(name)` says if something is a file kept here.
export function traveling(body, { note, file }) {
  let left = 0; const away = s => /^(https?:|data:)/i.test(s) || !file(s);
  const words = s => s
    .replace(/^[ \t]*!\[\[([^\]\n|]+)(?:\|[^\]\n]*)?\]\][ \t]*(\n|$)/gm, (m, to, end) => { if (file(to.trim())) { left++; return ''; } const t = note(to.trim()); return t == null ? '' : t.trim() + end; })
    .replace(/^[ \t]*!\[[^\]\n]*\]\(\s*<?([^)>\n]+?)>?(?:\s+"[^"\n]*")?\s*\)[ \t]*(\n|$)/gm, (m, src) => away(src) ? m : (left++, ''))
    .replace(/!\[[^\]\n]*\]\(\s*<?([^)>\n]+?)>?(?:\s+"[^"\n]*")?\s*\)/g, (m, src) => away(src) ? m : (left++, ''))
    .replace(/!?\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g, (m, to, say) => (say || to.split('/').pop()).trim());
  // code stays exactly as it is
  return { body: body.split(/(^ {0,3}(?:```|~~~)[\s\S]*?(?:^ {0,3}(?:```|~~~)[ \t]*$|$(?![\s\S]))|`[^`\n]+`)/m).map((s, i) => i % 2 ? s : words(s)).join(''), left };
}
