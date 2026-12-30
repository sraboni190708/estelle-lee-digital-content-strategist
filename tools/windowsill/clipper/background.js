// Two jobs. The button saves the page you're on. And when you paste a link in Windowsill, this opens it
// in a quiet tab, reads it, and closes the tab again. Nothing is sent anywhere except to Windowsill.
const HOME = 'https://sraboni190708.github.io/tools/windowsill/', wait = ms => new Promise(ok => setTimeout(ok, ms));
const inTab = async (tabId, func, ...args) => (await chrome.scripting.executeScript({ target: { tabId }, func, args }))[0]?.result;

async function read(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['read.js'] });
  const c = await inTab(tabId, () => globalThis.windowsillRead()); if (!c || c.error) throw Error(c?.error || 'unreadable'); return c;
}

// ---- a link pasted in Windowsill
const settled = (id, ms) => new Promise(ok => {
  const done = () => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); chrome.tabs.onRemoved.removeListener(gone); ok(); }, t = setTimeout(done, ms);
  const on = (i, ch) => { if (i === id && ch.status === 'complete') done(); }, gone = i => { if (i === id) done(); };
  chrome.tabs.onUpdated.addListener(on); chrome.tabs.onRemoved.addListener(gone); chrome.tabs.get(id).then(t => t.status === 'complete' && t.url && t.url !== 'about:blank' && done()).catch(done);
});
async function fetchPage(url, from) {
  if (!/^https?:/.test(url)) throw Error('not a page');
  const tab = await chrome.tabs.create({ url, active: false, windowId: from?.windowId, index: from ? from.index + 1 : undefined });
  try {
    await chrome.tabs.update(tab.id, { muted: true }).catch(() => {}); await settled(tab.id, 20000); await wait(900);
    let c; try { c = await read(tab.id); } catch (e) { await wait(1500); c = await read(tab.id); }
    if (c.words < 60) { await wait(2500); const again = await read(tab.id).catch(() => null); if (again && again.words > c.words) c = again; } // some pages fill in late
    return c;
  } finally { chrome.tabs.remove(tab.id).catch(() => {}); }
}

// ---- the button: keep it here until Windowsill has it, even if that's tomorrow
let line = Promise.resolve(); const inTurn = f => line = line.then(f, f);
const queue = async () => (await chrome.storage.local.get('queue')).queue || [];
const deliver = () => inTurn(async () => {
  let last = null; const homes = (await chrome.tabs.query({ url: HOME + '*' })).sort((a, b) => b.active - a.active);
  for (const item of await queue()) for (const t of homes) {
    const r = await chrome.tabs.sendMessage(t.id, { clip: item.clip, key: item.key }).catch(() => null); if (!r?.ok) continue;
    await chrome.storage.local.set({ queue: (await queue()).filter(x => x.key !== item.key) }); last = { key: item.key, ...r }; break;
  }
  await badge(); return last;
});
const badge = async () => { const n = (await queue()).length; await chrome.action.setBadgeBackgroundColor({ color: '#c9356b' }); await chrome.action.setBadgeText({ text: n ? String(n) : '' }); };
const say = (tabId, text) => inTab(tabId, text => {
  document.getElementById('windowsill-said')?.remove(); const h = document.createElement('div'); h.id = 'windowsill-said'; h.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:20px;right:20px'; const p = document.createElement('div');
  p.textContent = text; p.setAttribute('role', 'status'); p.style.cssText = 'font:600 14px/1.4 ui-rounded,system-ui,sans-serif;color:#fff;background:#c9356b;padding:11px 18px;border-radius:999px;box-shadow:0 6px 24px #0003;max-width:min(340px,80vw)'; h.attachShadow({ mode: 'open' }).append(p); document.documentElement.append(h); setTimeout(() => h.remove(), 3200);
}, text).catch(() => {});

chrome.action.onClicked.addListener(async tab => {
  if (!/^https?:/.test(tab.url || '') || tab.url.startsWith(HOME)) return;
  try {
    const clip = await read(tab.id), key = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); await inTurn(async () => chrome.storage.local.set({ queue: [...await queue(), { key, clip }] }));
    const r = await deliver(); say(tab.id, r?.key !== key ? 'Saved. It’ll go in when you open Windowsill' : r.had ? `You already have this one, in ${r.folder || 'your notes'}` : `Saved in ${r.folder || 'your notes'}`);
  } catch (e) { console.warn(e); say(tab.id, 'Windowsill couldn’t read this page'); chrome.action.setBadgeText({ text: '!' }); setTimeout(badge, 3000); }
});
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (!from.url?.startsWith(HOME)) return;
  if (m.get) { fetchPage(m.get, from.tab).then(clip => reply({ clip }), e => reply({ error: String(e?.message || e) })); return true; }
  if (m.ready) deliver();
});
// Windowsill may already be open when this is added, so say hello there without a reload
chrome.runtime.onInstalled.addListener(async () => { badge(); for (const t of await chrome.tabs.query({ url: HOME + '*' })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['bridge.js'] }).catch(() => {}); });
