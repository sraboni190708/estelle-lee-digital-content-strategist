// Saving links: what kind of page it is, which folder it belongs in, reading it, and turning it into a note
import { autoEmbeds } from './embeds.js';
import { webAddress } from './address.js';
const at = (...L) => u => L.some(d => { const [h, ...p] = d.split('/'), host = u.hostname.replace(/^www\./, ''); return (host === h || host.endsWith('.' + h)) && (!p.length || u.pathname.startsWith('/' + p.join('/'))); });
export const KINDS = {
  video: { name: 'Videos', sub: 'YouTube, Vimeo, TikTok', is: at('youtube.com/watch', 'youtube.com/shorts', 'youtube.com/live', 'youtu.be', 'vimeo.com', 'tiktok.com', 'twitch.tv', 'dailymotion.com', 'dai.ly', 'loom.com/share', 'bilibili.com/video', 'b23.tv', 'ted.com/talks') },
  posts: { name: 'Posts', sub: 'X, Threads, Reddit, Bluesky, LinkedIn', is: at('x.com', 'twitter.com', 'threads.net', 'threads.com', 'reddit.com', 'redd.it', 'bsky.app', 'mastodon.social', 'linkedin.com/posts', 'linkedin.com/feed', 'instagram.com', 'facebook.com', 'news.ycombinator.com', 'tumblr.com') },
  music: { name: 'Music and podcasts', sub: 'Spotify, Apple, SoundCloud', is: at('open.spotify.com', 'music.apple.com', 'podcasts.apple.com', 'soundcloud.com', 'bandcamp.com', 'music.youtube.com') },
  code: { name: 'Code', sub: 'GitHub, GitLab, Stack Overflow', is: at('github.com', 'gist.github.com', 'gitlab.com', 'stackoverflow.com', 'codepen.io', 'npmjs.com', 'huggingface.co') },
  papers: { name: 'Papers and PDFs', sub: 'arXiv, PubMed, DOI links, PDFs', is: u => /\.pdf$/i.test(u.pathname) || at('arxiv.org', 'doi.org', 'pubmed.ncbi.nlm.nih.gov', 'pmc.ncbi.nlm.nih.gov', 'biorxiv.org', 'medrxiv.org', 'ssrn.com', 'jstor.org')(u) },
};
export const CLIPS = { rest: 'Clippings', rules: [['video', 'Videos']] };
const urlOf = s => { try { return new URL(s); } catch { return null; } };
export const isVideo = s => { const u = urlOf(s); return !!u && KINDS.video.is(u); };
// A website you named yourself comes before a kind, and the longest name wins: github.com/obsidianmd over github.com
const siteOf = s => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
// Tags are a third thing a rule can hold. Until you type your own, videos get the pair you'd look them up by and everything else says it's a clipping
export const cleanTags = s => [...new Set(String(s).split(/[\s,#]+/).map(t => t.replace(/[^\p{L}\p{N}_\/-]/gu, '').replace(/^[-/]+|[-/]+$/g, '')).filter(Boolean))].slice(0, 12).join(' ');
export const usualTags = k => k === 'video' || k && !KINDS[k] && isVideo('https://' + k) ? 'video watch-later' : 'clippings';
export const folderFor = (s, clips) => ruleFor(s, clips)[1];
export function tagsFor(s, clips) { const r = ruleFor(s, clips), t = r[0] ? r[2] : clips.tags; return (t ?? (isVideo(s) ? 'video watch-later' : 'clippings')).split(' ').filter(Boolean); }
function ruleFor(s, clips) {
  const u = urlOf(s); if (!u) return [0, clips.rest]; const full = (u.hostname.replace(/^www\./, '') + u.pathname).toLowerCase().replace(/\/+$/, ''), host = u.hostname.toLowerCase();
  const sites = clips.rules.filter(([k]) => !KINDS[k] && siteOf(k)).sort((a, b) => b[0].length - a[0].length).find(([k]) => { const w = siteOf(k); return w.includes('/') ? full === w || full.startsWith(w + '/') : host === w || host.endsWith('.' + w); });
  return (sites || clips.rules.find(([k]) => KINDS[k]?.is(u)) || [0, clips.rest]);
}
export const cleanClips = (c, folder) => { if (!c || typeof c !== 'object') return structuredClone(CLIPS); const f = v => typeof v === 'string' ? folder(v) : ''; return { rest: typeof c.rest === 'string' ? f(c.rest) : CLIPS.rest, ...(typeof c.tags === 'string' ? { tags: cleanTags(c.tags) } : {}), rules: (Array.isArray(c.rules) ? c.rules : CLIPS.rules).filter(r => Array.isArray(r) && typeof r[0] === 'string').slice(0, 60).map(r => [KINDS[r[0]] ? r[0] : siteOf(r[0]).slice(0, 120), f(r[1]), ...(typeof r[2] === 'string' ? [cleanTags(r[2])] : [])]) }; };

// The part of an address that says who sent you isn't part of the page
export function tidyUrl(s) { const u = urlOf(s); if (!u) return s; for (const k of [...u.searchParams.keys()]) if (/^(utm_\w+|fbclid|gclid|dclid|msclkid|igshid|igsh|mc_[ce]id|_hsenc|_hsmi|ref_src|ref_url)$/i.test(k) || (k === 'si' && /youtu|spotify/.test(u.hostname))) u.searchParams.delete(k); return u.href.replace(/\?$/, ''); }
export const sameLink = s => { const u = urlOf(s); if (!u) return s; const h = u.hostname.replace(/^(www|m)\./, ''), v = h === 'youtu.be' ? u.pathname.slice(1) : /youtube\.com$/.test(h) && (u.searchParams.get('v') || /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1]); return v ? 'yt:' + v : h + u.pathname.replace(/\/+$/, '') + u.search + (/^#[!/]/.test(u.hash) ? u.hash : ''); };
export function linksIn(text) { const L = text.split(/\s+/).map(w => webAddress(w, true)).filter(u => /^https?:/i.test(u)), one = !L.length && !/\s/.test(text.trim()) && webAddress(text); return [...new Set((one && /^https?:/i.test(one) ? [one] : L).map(tidyUrl))]; }

// ---- reading. With the clipper, your own browser opens the page. Without it, a free reader does
export const clipper = () => document.documentElement.dataset.clipper || '';
const asked = new Map(); let nth = 0; addEventListener('message', e => { const m = e.data; if (e.source === window && m?.windowsill === 'got') { asked.get(m.id)?.(m); asked.delete(m.id); } });
const viaClipper = url => new Promise((ok, no) => { const id = ++nth, t = setTimeout(() => { asked.delete(id); no(Error('slow')); }, 60000); asked.set(id, m => { clearTimeout(t); m.clip ? ok(m.clip) : no(Error(m.error || 'nothing')); }); postMessage({ windowsill: 'get', id, url }, location.origin); });
const near = h => /^(localhost|.*\.(local|internal|lan|home|test)|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(h) || !h.includes('.');
const shut = c => /^(just a moment|attention required|access denied|verify(ing)? you are|are you (a )?(human|robot)|robot check|403 |404 |page not found|error$|security check|pardon our interruption)/i.test(c.title) && c.words < 250;
const READER = 'https://r.jina.ai/';
async function viaReader(url) {
  if (near(new URL(url).hostname)) throw Error('private'); const get = async h => { const r = await fetch(READER + url, { headers: h, signal: AbortSignal.timeout(45000), referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error(r.status === 429 ? 'busy' : 'reader ' + r.status); return r.text(); };
  let c = null; if (!/\.pdf($|\?)/i.test(url)) try { const [html, { read }] = await Promise.all([get({ 'X-Return-Format': 'html' }), import('./reader.js')]), d = new DOMParser().parseFromString(html, 'text/html'); if (!d.querySelector('base')) { const b = d.createElement('base'); b.href = url; d.head.prepend(b); } c = await read(d, url); } catch (e) { if (e.message === 'busy') throw e; console.warn(e); }
  if (c && (c.words >= 60 || isVideo(url)) && !shut(c)) return c;
  const t = await get({}), i = t.indexOf('Markdown Content:'), head = i < 0 ? '' : t.slice(0, i), md = (i < 0 ? t : t.slice(i + 17)).trim(), p = k => new RegExp(`^${k}: (.*)$`, 'm').exec(head)?.[1].trim() || '', plain = { url, title: p('Title'), author: '', site: '', published: p('Published Time'), description: '', markdown: md, words: md.split(/\s+/).length };
  const best = c && !shut(c) && c.words > 25 ? c : plain; if (/^Warning: Target URL returned error [45]/m.test(head) || shut(best) || best.words < 8) throw Error('shut'); return best;
}
// YouTube won't talk to readers, but it does say what a video is called and who made it
async function videoCard(url) { const r = await fetch('https://noembed.com/embed?url=' + encodeURIComponent(url), { signal: AbortSignal.timeout(12000), referrerPolicy: 'no-referrer' }), j = await r.json(); if (!j.title) throw Error('shut'); return { url, title: j.title, author: j.author_name || '', site: j.provider_name || '', published: '', description: '', markdown: '', words: 0 }; }
export async function grab(url) {
  if (clipper()) try { const c = await viaClipper(url); if (!shut(c) && (c.words || c.title)) return { ...c, url }; } catch (e) { console.warn('clipper', e); }
  if (!isVideo(url)) return viaReader(url);
  const [a, b] = await Promise.allSettled([videoCard(url), viaReader(url)]), v = a.value, p = b.value; if (!v && !p) throw Error('shut'); const yt = /youtu/.test(new URL(url).hostname); return { ...(p || v), ...(v ? { title: v.title, author: v.author || p?.author || '' } : {}), markdown: p && (!yt || p.markdown.length < 6000) ? p.markdown : '' };
}

// ---- the note. The same properties Obsidian Web Clipper writes, so old and new clippings match
const q = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ').trim() + '"', day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hasTranscript = md => /^#{1,3} transcript/im.test(md) || (md.match(/^\*\*\d+:\d\d(:\d\d)?\*\*/gm) || []).length > 2;
export function noteFrom(c, tags = tagsFor(c.url, CLIPS), now = new Date()) {
  const p = c.published && new Date(c.published), who = c.author.split(/\s*,\s*(?=\S)/).filter(Boolean).slice(0, 8), y = ['---', `title: ${q(c.title || c.url)}`, `source: ${q(c.url)}`];
  if (who.length) y.push('author:', ...who.map(a => `  - ${q('[[' + a.replace(/[[\]|#^]/g, ' ') + ']]')}`)); if (p && !isNaN(p)) y.push(`published: ${/^\d{4}-\d\d-\d\d/.exec(c.published)?.[0] || day(p)}`); y.push(`created: ${day(now)}`); if (c.description) y.push(`description: ${q(c.description.slice(0, 400))}`); if (tags.length) y.push('tags:', ...tags.map(t => `  - ${q(t)}`)); y.push('---');
  let md = c.markdown.replace(/\r\n?/g, '\n').trim(); if (isVideo(c.url) && autoEmbeds(c.url)) md = `![](${c.url})\n\n` + md.replace(/^!\[[^\]]*\]\(https?:\/\/(www\.)?(youtube(-nocookie)?\.com|youtu\.be|player\.vimeo\.com|vimeo\.com)[^)]*\)\s*/, '');
  return y.join('\n') + '\n\n' + (md || (isVideo(c.url) ? '' : `[${(c.title || c.url).replace(/[[\]]/g, '')}](${c.url})`)).trim() + '\n';
}
