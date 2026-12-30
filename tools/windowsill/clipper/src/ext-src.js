/*! Reads a page into Markdown with Defuddle, the engine behind Obsidian Web Clipper. MIT, (c) Steph Ango */
import { read } from './read-src.js';
globalThis.windowsillRead = async () => { try { return await read(document, location.href, true); } catch (e) { return { error: String(e?.message || e) }; } };
