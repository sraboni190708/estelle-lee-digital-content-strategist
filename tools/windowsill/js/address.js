// What counts as a web address
// Finds the address in whatever was pasted: (https://…), “www.…”, <…>, or a whole [text](link). `sure` is only for ones that spell out https:// or the like
export function webAddress(t, sure) {
  t = t.trim(); const md = /\]\(\s*<?(\S+?)>?(?:\s+"[^"]*")?\s*\)$/.exec(t); if (md) t = md[1]; const tidy = u => { for (;;) { const c = u.slice(-1), n = x => u.split(x).length - 1; if (/["'“”‘’`<>,;]/.test(c) || (c === ')' && n(')') > n('(')) || (c === ']' && n(']') > n('['))) u = u.slice(0, -1); else return n('(') === n(')') ? u : u.replace(/\(/g, '%28').replace(/\)/g, '%29'); } };
  const m = /(?:\b[a-z][a-z\d+.-]*:\/\/|\b(?:mailto|tel):)\S+/i.exec(t); if (m) return tidy(m[0]); if (sure) return ''; t = tidy(t.replace(/^[\s(<["'“‘`]+/, ''));
  if (/^[^/]+\.(md|txt|pdf|png|jpe?g|gif|webp|svg|zip|docx?|xlsx?|pptx?)$/i.test(t)) return ''; // a file, not a site
  return /^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(t) ? 'mailto:' + t : /^localhost(:\d+)?([/?#]\S*)?$/i.test(t) ? 'http://' + t : /^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.\p{L}{2,}(:\d+)?([/?#]\S*)?$/u.test(t) ? 'https://' + t : '';
}
// Where a written link really goes: [text](link.com) means https://link.com. Empty when it isn't something to open on the web
export const hrefOf = h => /^(https?|mailto|tel):/i.test(h) ? h : /^([a-z][\w+.-]*:(?!\d)|[#/.])/i.test(h) ? '' : webAddress(h);
