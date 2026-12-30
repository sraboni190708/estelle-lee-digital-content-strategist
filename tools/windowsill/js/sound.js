// Quiet sounds made on the spot from filtered noise, so there is nothing to download.
let ctx, out, keysOut, soft = .5;
const rnd = (a, b) => a + Math.random() * (b - a);
// Noise without a seam. One long stretch of each kind is made once, and its end melts into its start at an even loudness.
// Every sound then plays it twice, from two random places at two speeds, so the pair never lines up the same way again
const LONG = 29, bed = {};
function stretch(brown) {
  const sr = ctx.sampleRate, N = LONG * sr, F = sr * 2, b = ctx.createBuffer(2, N, sr);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; const next = brown ? () => (l = (l + .02 * (Math.random() * 2 - 1)) / 1.02) * 3.4 : () => Math.random() * 2 - 1; if (brown) for (let i = 0; i < 4000; i++) next(); for (let i = 0; i < N; i++) d[i] = next(); for (let i = 0; i < F; i++) { const a = i / F * Math.PI / 2; d[i] = d[i] * Math.sin(a) + next() * Math.cos(a); } }
  return b;
}
function noise(brown = 0) {
  const b = bed[brown] ||= stretch(brown), g = gain(.707), two = [1, rnd(.9, .95)].map(r => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.connect(g); return s; });
  return { connect: n => g.connect(n), start() { two.forEach(s => s.start(0, rnd(0, LONG))); }, stop() { two.forEach(s => s.stop()); } };
}
// Weather doesn't keep time. `path` gives the next stretch of a wandering line, and each stretch is lined up well before the last one runs out
const RATE = 10;
function along(params, path) {
  let t = ctx.currentTime + .02, id = 0;
  const more = () => { const now = ctx.currentTime; if (t < now) t = now + .02; while (t < now + 100) { const c = path(), len = (c.length - 1) / RATE; for (const [p, f] of params) p.setValueCurveAtTime(Float32Array.from(c, f), t, len); t += len; } id = setTimeout(more, 30000); };
  more(); return { stop() { clearTimeout(id); for (const [p] of params) p.cancelScheduledValues(ctx.currentTime); } };
}
// From 0 to 1 and back in its own time: a new height every `a` to `b` seconds, eased in and out
function drift(params, a, b) { let v = rnd(.3, .7); return along(params, () => { const c = [v]; while (c.length < 90 * RATE) { const to = Math.random(), n = Math.round(rnd(a, b) * RATE), from = v; for (let i = 1; i <= n; i++) c.push(from + (to - from) * (.5 - .5 * Math.cos(Math.PI * i / n))); v = to; } return c; }); }
// One wave after another, no two the same: each gathers, breaks and slides back, and the next is on its way before it's gone
function surf(params) { let v = .12; return along(params, () => { const c = [v]; while (c.length < 90 * RATE) { const top = rnd(.5, 1), low = rnd(.06, .2), up = Math.round(rnd(3, 5.5) * RATE), down = Math.round(rnd(5, 9) * RATE), from = v; for (let i = 1; i <= up; i++) { const x = i / up; c.push(from + (top - from) * (.5 - .5 * Math.cos(Math.PI * Math.pow(x, 1.35)))); } for (let i = 1; i <= down; i++) { const x = i / down; c.push(low + (top - low) * (.5 + .5 * Math.cos(Math.PI * Math.pow(x, .72)))); } v = low; } return c; }); }
const filt = (type, f, q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
function lfo(param, f, depth) { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = f; o.connect(g).connect(param); o.start(); return o; }
const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n; };

// Brown noise with the edges taken off: long, wide, no thumps. `soft` sets how deep it sits.
const brownHz = () => 1500 * Math.pow(.085, soft);
const live = {};
const MAKE = {
  brown(bus) { const a = noise(1), b = noise(1), hp = filt('highpass', 28), l1 = filt('lowpass', brownHz(), .5), l2 = filt('lowpass', brownHz() * 1.4, .5), g = gain(.95), g2 = gain(.45); chain(a, hp, l1, l2, g, bus); chain(b, g2, hp); a.start(); b.start(); const parts = [a, b]; parts.tune = () => { l1.frequency.setTargetAtTime(brownHz(), ctx.currentTime, .15); l2.frequency.setTargetAtTime(brownHz() * 1.4, ctx.currentTime, .15); g.gain.setTargetAtTime(.75 + soft * .55, ctx.currentTime, .15); }; parts.tune(); return parts; },
  deep(bus) { const a = noise(1), l = filt('lowpass', 210, .8), g = gain(.7); chain(a, l, g, bus); a.start(); let on = true; const go = () => { if (!on) return; let t = ctx.currentTime + .05; const n = 2 + (Math.random() * 5 | 0), p = ctx.createStereoPanner(); p.pan.value = rnd(-.7, .7); p.connect(bus); for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), v = gain(0), f = rnd(260, 620); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + .09); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.03, t + .02); v.gain.exponentialRampToValueAtTime(.0001, t + .11); chain(o, v, p); o.start(t); o.stop(t + .13); t += rnd(.06, .2); } setTimeout(go, rnd(2500, 8000)); }; setTimeout(go, 1200); return [a, drift([[l.frequency, x => 140 + x * 140], [g.gain, x => .5 + x * .36]], 5, 12), { stop() { on = false; } }]; },
  hum(bus) { const a = noise(1); chain(a, filt('lowpass', 170), gain(.38), bus); a.start(); return [a, ...[55, 82.6, 110.3, 164.5].map((f, i) => { const o = ctx.createOscillator(), g = gain([.085, .05, .032, .014][i]); o.type = 'sine'; o.frequency.value = f; chain(o, g, bus); o.start(); const l = lfo(g.gain, .05 + i * .023, [.03, .02, .016, .008][i]); return { stop() { o.stop(); l.stop(); } }; })]; },
  rain(bus) {
    const a = noise(), b = noise(1), g = gain(.075), l = filt('lowpass', 6500), low = gain(.3); chain(a, filt('highpass', 900), l, g, bus); chain(b, filt('lowpass', 420), low, bus); a.start(); b.start();
    return [a, b, drift([[g.gain, x => .064 + x * .022], [l.frequency, x => 5600 + x * 1800]], 6, 14), drift([[low.gain, x => .24 + x * .12]], 7, 16), drip(bus, 1500, 3200, .02, 60, 260)];
  },
  waves(bus) {
    const deep = noise(1), swell = gain(.2), parts = [deep, drift([[swell.gain, x => .13 + x * .15]], 6, 13)]; chain(deep, filt('lowpass', 260), swell, bus); deep.start();
    // two stretches of shore, a little apart, so one is still sliding back while the other comes in
    for (const side of [-.3, .3]) { const a = noise(), l = filt('lowpass', 500), g = gain(0), hiss = gain(0), p = ctx.createStereoPanner(); p.pan.value = side; p.connect(bus); chain(a, l, g, p); chain(a, filt('highpass', 2600), filt('lowpass', 7000), hiss, p); a.start(); parts.push(a, surf([[g.gain, x => .02 + x * .1], [l.frequency, x => 360 + x * x * 1250], [hiss.gain, x => x * x * x * .016]])); }
    return parts;
  },
  wind(bus) {
    const a = noise(1), b = noise(1), f = filt('bandpass', 380, .55), g = gain(.42), f2 = filt('bandpass', 760, 1.1), g2 = gain(.1); chain(a, f, g, bus); chain(b, f2, g2, bus); a.start(); b.start();
    return [a, b, drift([[f.frequency, x => 260 + x * 250], [g.gain, x => .27 + x * .33]], 4, 10), drift([[f2.frequency, x => 600 + x * 380], [g2.gain, x => .04 + x * x * .3]], 5, 13)];
  },
  fire(bus) { const a = noise(1), g = gain(.34); chain(a, filt('lowpass', 300), g, bus); a.start(); return [a, drift([[g.gain, x => .27 + x * .14]], .7, 2.4), crackle(bus)]; },
  crickets(bus) {
    const a = noise(1), dry = gain(1.25), wet = gain(.95), room = ctx.createConvolver(), srcs = []; let on = true;
    chain(a, filt('lowpass', 320), gain(.11), bus); a.start(); room.buffer = leaves(); chain(dry, filt('lowpass', 8500), bus); chain(room, filt('lowpass', 5200), wet, bus);
    // a few close by, and a whole field of them further off; two loops of different lengths, so it never quite repeats
    const near = [{ f: 4380, n: 4, rate: 29, per: .39, pan: -.55, v: .05 }, { f: 4690, n: 3, rate: 31, per: .47, pan: .62, v: .026 }, { f: 3080, n: 8, rate: 43, per: .68, pan: .2, v: .022 }];
    const far = Array.from({ length: 15 }, (_, i) => i % 6 ? { f: rnd(4000, 4950), n: 3 + (Math.random() * 2 | 0), rate: rnd(27, 32), per: rnd(.34, .56), pan: rnd(-.95, .95), v: rnd(.0025, .0075) } : { f: rnd(2950, 3650), n: 0, rate: rnd(44, 54), per: 0, pan: rnd(-.9, .9), v: rnd(.0012, .0024) });
    const put = (sec, list, d, w) => chorus(sec, list, () => on).then(b => { if (!b || !on) return; const s = ctx.createBufferSource(), g = gain(0); s.buffer = b; s.loop = true; g.gain.setTargetAtTime(1, ctx.currentTime, .6); s.connect(g); if (d) g.connect(dry); const send = gain(w); g.connect(send).connect(room); s.start(); srcs.push(s); });
    put(31, near, 1, .5); put(19, far, 1, 1);
    return [a, { stop() { on = false; srcs.forEach(s => s.stop()); } }];
  },
  birds(bus) { const a = noise(1), f = filt('bandpass', 420, .5), air = gain(.24); chain(a, f, air, bus); a.start(); let on = true; const go = () => { if (!on) return; const p = ctx.createStereoPanner(); p.pan.value = rnd(-.8, .8); p.connect(bus); let t = ctx.currentTime + .05; const base = rnd(2300, 3900), n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), g = gain(0), d = rnd(.06, .14); o.frequency.setValueAtTime(base * rnd(.92, 1.1), t); o.frequency.exponentialRampToValueAtTime(base * rnd(1.05, 1.35), t + d * .5); o.frequency.exponentialRampToValueAtTime(base * rnd(.85, 1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); chain(o, g, p); o.start(t); o.stop(t + d + .02); t += d + rnd(.03, .16); } setTimeout(go, rnd(1800, 6500)); }; setTimeout(go, 900); return [a, drift([[f.frequency, x => 330 + x * 180], [air.gain, x => .19 + x * .1]], 5, 12), { stop() { on = false; } }]; },
};
// A cricket is a wing scraped over a comb: quick rounded pulses that sag a little in pitch, a few to a chirp, on a steady beat.
// n pulses per chirp, `rate` pulses a second, one chirp every `per` seconds; n: 0 is one long trill.
async function chorus(sec, list, on) {
  const sr = ctx.sampleRate, N = Math.round(sec * sr), buf = ctx.createBuffer(2, N, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  let since = performance.now(); const breathe = async () => { if (performance.now() - since > 8) { await new Promise(z => setTimeout(z)); since = performance.now(); } }; // never holds up the typing
  for (const c of list) {
    if (!on()) return null; const l = Math.cos((c.pan + 1) * Math.PI / 4) * c.v, r = Math.sin((c.pan + 1) * Math.PI / 4) * c.v, lag = Math.round(c.pan * .0003 * sr);
    const pulse = (t, amp, len) => { const n = Math.round(len * sr), at = Math.round(t * sr), f = c.f * rnd(.996, 1.004); let ph = rnd(0, 6.28), rough = 0; for (let i = 0; i < n; i++) { const x = i / n, e = Math.sin(Math.PI * Math.pow(x, .72)); ph += 6.28318 * f * (1.012 - .03 * x) / sr; rough += (Math.random() * 2 - 1 - rough) * .22; const y = (Math.sin(ph) + .07 * Math.sin(2 * ph) + .02 * Math.sin(3 * ph)) * e * e * amp * (1 + rough * .5), p = (at + i) % N; L[(p + Math.max(0, lag)) % N] += y * l; R[(p + Math.max(0, -lag)) % N] += y * r; } };
    const gap = 1 / c.rate, swell = rnd(0, 6.28);
    if (!c.n) { const n = Math.round(sec * c.rate); for (let i = 0; i < n; i++) { const t = i * sec / n; await breathe(); pulse(t, .55 + .45 * Math.sin(6.28318 * 2 * t / sec + swell), gap * .62); } }
    else { const n = Math.round(sec / c.per), step = sec / n; let left = 0, sung = 0; for (let i = 0; i < n; i++) { if (left <= 0) { left = 12 + Math.random() * 22 | 0; sung = 0; i += Math.round(rnd(1.2, 3.6) / step); if (i >= n) break; } left--; await breathe(); const t = i * step + rnd(-.012, .012) + .02, warm = Math.min(1, .45 + sung++ * .2) * rnd(.88, 1); for (let k = 0; k < c.n; k++) { const grouped = c.n > 6 && k > 1 ? (k > 4 ? .014 : .007) : 0; pulse(t + k * gap + grouped, warm * (.5 + .5 * Math.min(1, (k + 1) / 3)), gap * .6); } } }
  }
  return on() ? buf : null;
}
// open air with grass and leaves in it: a short soft scatter, not a hall
function leaves() { const n = Math.round(ctx.sampleRate * .42), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 6.5) * Math.min(1, i / 300); } return b; }
function drip(bus, lo, hi, v, a, b) { let on = true; const go = () => { if (!on) return; const o = ctx.createOscillator(), g = gain(0), p = ctx.createStereoPanner(), t = ctx.currentTime + .02; p.pan.value = rnd(-.9, .9); o.frequency.setValueAtTime(rnd(lo, hi), t); o.frequency.exponentialRampToValueAtTime(lo * .6, t + .05); g.gain.setValueAtTime(rnd(.2, 1) * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06); chain(o, g, p, bus); o.start(t); o.stop(t + .08); setTimeout(go, rnd(a, b)); }; go(); return { stop() { on = false; } }; }
function crackle(bus) { let on = true; const go = () => { if (!on) return; const s = hiss(), g = gain(0), t = ctx.currentTime + .02; g.gain.setValueAtTime(rnd(.03, .2), t); g.gain.exponentialRampToValueAtTime(.0001, t + rnd(.008, .04)); chain(s, filt('bandpass', rnd(900, 4200), 1.4), g, bus); s.start(t, rnd(0, .3)); s.stop(t + .09); setTimeout(go, Math.random() < .3 ? rnd(20, 80) : rnd(120, 900)); }; go(); return { stop() { on = false; } }; }

export const SOUNDS = { brown: 'Brown noise', rain: 'Rain', waves: 'Waves', wind: 'Soft wind', fire: 'Fireplace', crickets: 'Crickets', birds: 'Birdsong', deep: 'Under water', hum: 'Starship hum' };
function ready() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const c = ctx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 6; c.connect(ctx.destination); out = gain(.6); out.connect(c); keysOut = gain(.5); keysOut.connect(c); } if (ctx.state === 'suspended') ctx.resume(); }
// Give it the levels you want ({ rain: .4, brown: .7 }); it fades each layer to match.
export function mix(levels, master = .6) {
  ready(); out.gain.setTargetAtTime(master, ctx.currentTime, .1);
  for (const k in MAKE) { const v = (levels[k] || 0) * TRIM[k], t = ctx.currentTime; if (v && !live[k]) { const bus = gain(0); bus.connect(out); live[k] = { bus, parts: MAKE[k](bus) }; } if (!live[k]) continue; live[k].bus.gain.setTargetAtTime(v, t, v ? .5 : .25); if (!v) { const d = live[k]; delete live[k]; setTimeout(() => { d.parts.forEach(p => { try { p.stop(); } catch { } }); d.bus.disconnect(); }, 1600); } }
}
// evens out how loud each one feels
const TRIM = { brown: .8, rain: 1.9, waves: 1.9, wind: 1.7, fire: 1.9, crickets: 1.9, birds: 2.1, deep: 1.1, hum: 1.2 };
export const silence = () => { if (ctx) mix({}, .6); };
export function softness(v) { soft = v; live.brown?.parts.tune(); }

// ---- the keyboard. Each key is made fresh, so no two are quite the same.
export const KEYS = { creamy: 'Creamy', typewriter: 'Typewriter', bubbles: 'Bubbles', kalimba: 'Kalimba', pencil: 'Pencil' };
let short, walk = 4; const hiss = () => { if (!short) { short = ctx.createBuffer(1, ctx.sampleRate * .4, ctx.sampleRate); const d = short.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = short; return s; };
function tick(t, f, q, v, len, type = 'bandpass') { const s = hiss(), g = gain(0); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); chain(s, filt(type, f, q), g, keysOut); s.start(t, Math.random() * .2); s.stop(t + len + .01); }
function tone(t, f, to, v, len, type = 'sine') { const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len * .8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + len); chain(o, g, keysOut); o.start(t); o.stop(t + len + .02); }
const TAP = {
  creamy(t, k) { const p = (k === 'space' ? .72 : k === 'enter' ? .8 : 1) * rnd(.93, 1.08); tick(t, 1250 * p, 1.1, .34, .035); tone(t, 205 * p, 128 * p, .34, .075); tick(t + .055 + rnd(0, .02), 2100 * p, 1.4, .06, .02); },
  typewriter(t, k) { if (k === 'enter') { tone(t + .05, 2093, 0, .11, 1.1); tone(t + .05, 4190, 0, .035, .7); } const p = rnd(.92, 1.1) * (k === 'space' ? .7 : 1); tick(t, 2900 * p, .8, .62, .026); tick(t + .004, 720 * p, 2.2, .5, .05); tone(t, 172 * p, 90, .16, .05, 'triangle'); tick(t + .06, 4200, 2, .07, .018); },
  bubbles(t, k) { const f = rnd(240, 430) * (k === 'enter' ? .7 : 1); tone(t, f, f * 2.5, .26, .07); tone(t + .025, f * 1.7, f * 3.3, .07, .05); },
  kalimba(t, k) { const S = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880]; if (k === 'enter') { for (const i of [0, 2, 5]) { tone(t + i * .012, S[i], 0, .13, 1.3); } return; } walk = Math.max(0, Math.min(9, walk + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); const f = k === 'space' ? S[walk] / 2 : S[walk]; tone(t, f, 0, .2, .85); tone(t, f * 5.4, 0, .02, .09); },
  pencil(t, k) { const p = rnd(.8, 1.25); tick(t, 3300 * p, .9, .2, k === 'space' ? .03 : .075); tick(t + .02, 5200 * p, 1.2, .09, .05); if (k === 'enter') tick(t + .07, 2400, .7, .2, .13); },
};
export function key(kind, which, v) { ready(); keysOut.gain.value = v * 3.4; TAP[kind]?.(ctx.currentTime + .002, which); }
// Three soft bells, for the end of a focus session
export function chime(v = .5) { ready(); keysOut.gain.value = v * 1.4; const t = ctx.currentTime + .05; [523.25, 659.25, 783.99].forEach((f, i) => { tone(t + i * .34, f, 0, .3, 2.4); tone(t + i * .34, f * 2.01, 0, .06, 1.2); }); }
