/*! Reads a page into Markdown with Defuddle, the engine behind Obsidian Web Clipper. MIT, (c) Steph Ango */
import { Defuddle } from './node_modules/defuddle/dist/defuddle.js';
import { createMarkdownContent } from './node_modules/defuddle/dist/markdown.js';
const one = s => String(s || '').replace(/\s+/g, ' ').trim();
// `live` means this is the page itself, in your browser, so a video's transcript can be looked up too
export async function read(doc, url, live) {
  // Short lists look like menus to the engine. One with no links in it, right after a paragraph or heading, is part of the article
  const keep = [...doc.querySelectorAll('article :is(ul,ol), main :is(ul,ol)')].filter(l => !l.closest('nav,aside,footer,header,form,[role=navigation],[data-defuddle]') && !l.querySelector('a,button,input') && /^(P|H[1-6])$/.test(l.previousElementSibling?.tagName || ''));
  keep.forEach(l => l.setAttribute('data-defuddle', '')); try { return await go(doc, url, live); } finally { keep.forEach(l => l.removeAttribute('data-defuddle')); }
}
async function go(doc, url, live) {
  const d = new Defuddle(doc, { url, useAsync: !!live }), r = live ? await d.parseAsync() : d.parse();
  return { url, title: one(r.title), author: one(r.author), site: one(r.site), published: one(r.published), description: one(r.description), markdown: createMarkdownContent(r.content || '', url).trim(), words: r.wordCount || 0 };
}
