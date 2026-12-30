// Sits in the Windowsill page and passes messages between it and the clipper
(() => {
  if (globalThis.windowsillBridge?.()) return; // it can be added twice when the clipper is new
  const root = document.documentElement, v = chrome.runtime.getManifest().version, tell = m => postMessage(m, location.origin), waiting = new Map(); let ready = false;
  const alive = () => { try { return !!chrome.runtime.id; } catch { return false; } };
  globalThis.windowsillBridge = alive; root.dataset.clipper = v;
  addEventListener('message', async e => {
    const m = e.data; if (e.source !== window || !m || typeof m !== 'object' || !m.windowsill) return; if (!alive()) { delete root.dataset.clipper; if (m.windowsill === 'get') tell({ windowsill: 'got', id: m.id, error: 'gone' }); return; }
    if (m.windowsill === 'ready') { if (!ready) { ready = true; chrome.runtime.sendMessage({ ready: true }).catch(() => {}); } }
    else if (m.windowsill === 'get') { const r = await chrome.runtime.sendMessage({ get: String(m.url) }).catch(e => ({ error: String(e) })); tell({ windowsill: 'got', id: m.id, ...(r || { error: 'nothing' }) }); }
    else if (m.windowsill === 'kept') { waiting.get(m.key)?.(m); waiting.delete(m.key); }
  });
  chrome.runtime.onMessage.addListener((m, from, reply) => {
    if (!m.clip) return; if (!ready) { reply({ ok: false }); return; }
    const t = setTimeout(() => { waiting.delete(m.key); reply({ ok: false }); }, 8000); waiting.set(m.key, r => { clearTimeout(t); reply({ ok: true, folder: r.folder, had: r.had }); }); tell({ windowsill: 'clip', key: m.key, clip: m.clip }); return true;
  });
  tell({ windowsill: 'hello' });
})();
