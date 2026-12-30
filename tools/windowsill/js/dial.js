// A tile with a round slider in it: press it to switch on or off, drag around the ring to set how much.
const NS = 'http://www.w3.org/2000/svg', R = 33, A0 = 135, SWEEP = 270, at = v => { const a = (A0 + SWEEP * v) * Math.PI / 180; return [40 + R * Math.cos(a), 40 + R * Math.sin(a)]; };
const ARC = (() => { const [x, y] = at(0), [p, q] = at(1); return `M${x.toFixed(2)} ${y.toFixed(2)}A${R} ${R} 0 1 1 ${p.toFixed(2)} ${q.toFixed(2)}`; })();
export function dial({ name, icon, value = 0, usual = .5, on, idle }) {
  let v = value, last = value || usual, moved = false, from = null; const box = document.createElement('div'), face = document.createElement('div');
  box.className = 'dial'; face.className = 'dial-f'; box.tabIndex = 0; box.setAttribute('role', 'slider'); box.setAttribute('aria-label', name); box.setAttribute('aria-valuemin', 0); box.setAttribute('aria-valuemax', 100);
  face.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true"><path class="d-t" d="${ARC}"/><path class="d-v" d="${ARC}" pathLength="100"/><circle class="d-k" r="8"/></svg><span class="d-i">${icon}</span><b aria-hidden="true"></b>`;
  const n = document.createElement('span'); n.className = 'dial-n'; n.textContent = name; n.setAttribute('aria-hidden', 'true'); box.append(face, n); const val = face.querySelector('.d-v'), knob = face.querySelector('.d-k'), num = face.querySelector('b');
  const draw = () => { const p = Math.round(v * 100), [x, y] = at(v); box.classList.toggle('on', v > 0); val.style.strokeDasharray = `${v * 100} 200`; knob.setAttribute('cx', x); knob.setAttribute('cy', y); num.textContent = p; box.setAttribute('aria-valuenow', p); box.setAttribute('aria-valuetext', p ? p + '%' : 'Off'); };
  const set = x => { x = Math.max(0, Math.min(1, Math.round(x * 50) / 50)); if (x === v) return; v = x; if (v) last = v; draw(); on(v); };
  const flip = () => v && idle?.() ? on(v) : set(v ? 0 : last), spot = e => { const b = face.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { r: Math.hypot(x, y) / b.width * 80, a: ((Math.atan2(y, x) * 180 / Math.PI - A0) % 360 + 360) % 360 }; };
  // Past either end the ring stops, so a drag never leaps from loud to silent across the gap at the bottom
  const follow = (e, first) => { const { a } = spot(e), x = a <= SWEEP ? a / SWEEP : a < SWEEP + (360 - SWEEP) / 2 ? 1 : 0; if (first || Math.abs(x - v) < .5) set(x); };
  const ring = e => { const { r } = spot(e); return r > 22 && r < 47; };
  box.onpointerdown = e => { if (e.button) return; moved = false; from = null; if (!ring(e) || e.pointerType === 'touch' && !v) return; e.preventDefault(); box.focus({ preventScroll: true }); from = e.pointerId; moved = true; box.setPointerCapture(from); box.classList.add('held'); follow(e, true); };
  // With a finger, the ring turns and everything else still scrolls the page. While it's off there's no ring, so nothing starts by accident
  box.addEventListener('touchstart', e => { if (v && e.touches.length === 1 && ring(e.touches[0])) e.preventDefault(); }, { passive: false });
  box.onpointermove = e => { if (e.pointerId === from) follow(e); };
  box.onpointerup = box.onpointercancel = e => { if (e.pointerId !== from) return; from = null; box.classList.remove('held'); };
  box.onclick = () => { if (moved) moved = false; else flip(); };
  let t = 0; box.onkeydown = e => { const k = { ArrowUp: .04, ArrowRight: .04, ArrowDown: -.04, ArrowLeft: -.04, PageUp: .2, PageDown: -.2 }[e.key]; if (k) set(v + k); else if (e.key === 'Home') set(0); else if (e.key === 'End') set(1); else if (e.key === 'Enter' || e.key === ' ') flip(); else return; e.preventDefault(); if (e.key === 'Enter' || e.key === ' ') return; box.classList.add('held'); clearTimeout(t); t = setTimeout(() => box.classList.remove('held'), 900); };
  box.put = x => { v = x; if (v) last = v; draw(); }; draw(); return box;
}
