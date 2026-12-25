/* Snow along the bottom of the screen: it falls, piles up, and can be
   dragged to build snowmen. Two balls make a small snowman, three a big
   one, and a fourth brings it down.
   To remove it, delete this file's script line from index.html. */
(() => {
  const H = 260, STEP = 10, BASE = 54, DEEPEST = 82;
  const HINT = 'Drag the snow to build a snowman ⛄';

  const tip = document.createElement('p');
  tip.textContent = HINT;
  // the bottom padding lets the page scroll clear of the snow
  tip.style.cssText = 'text-align:center;font-size:0.9rem;color:#e1edf8;padding:0 12px 100px';
  document.querySelector('footer').before(tip);

  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Snow you can drag to build snowmen');
  cv.style.cssText = `position:fixed;left:0;bottom:0;width:100%;height:${H}px;z-index:9;pointer-events:none`;
  document.body.append(cv);
  const c = cv.getContext('2d');

  let W = 0, stacks = [], falling = [], wobbling = [], chunks = [], bits = [], held = null, last = 0;
  let heap = [], flakes = [];
  const rand = (a, b) => a + Math.random() * (b - a);

  // height of the snow surface at x, measured from the top of the canvas
  const ground = x => H - (heap[Math.max(0, Math.min(heap.length - 1, Math.round(x / STEP)))] || BASE);
  const clampX = x => Math.max(50, Math.min(W - 50, x));

  // ball sizes (bottom first) depend on how tall the snowman is
  const sizes = n => n >= 3 ? [36, 27, 19] : n === 2 ? [24, 17] : [20];
  // centre of ball i, measured up from the ground
  const lift = (r, i) => { let y = r[0] * 0.8; for (let k = 1; k <= i; k++) y += (r[k - 1] + r[k]) * 0.78; return y; };

  function dot(x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); }
  function ball(x, y, r) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#bcd5ee');
    dot(x, y, r, g);
  }

  // a snowman of n balls standing with its base line at (x, base)
  function figure(x, base, n, scale = 1, tilt = 0) {
    const r = sizes(n);
    c.save();
    c.translate(x, base);
    c.rotate(tilt);
    c.scale(scale, scale);
    for (let i = 0; i < n; i++) {
      const y = -lift(r, i), s = r[i];
      ball(0, y, s);
      if (n > 1 && i === n - 2) {          // arms and buttons
        c.strokeStyle = '#7a5230'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath();
        for (const d of [-1, 1]) {
          c.moveTo(d * s * 0.9, y); c.lineTo(d * (s + 22), y - 14);
          c.moveTo(d * (s + 13), y - 8); c.lineTo(d * (s + 17), y - 1);
        }
        c.stroke();
        dot(0, y - 3, 2.4, '#1d2a3a'); dot(0, y + 8, 2.4, '#1d2a3a');
      }
      if (n > 1 && i === n - 1) {          // face
        dot(-s * 0.3, y - s * 0.25, 2.2, '#1d2a3a'); dot(s * 0.3, y - s * 0.25, 2.2, '#1d2a3a');
        c.fillStyle = '#ff8c2e';
        c.beginPath(); c.moveTo(0, y - 1); c.lineTo(s + 1, y + 3); c.lineTo(0, y + 5); c.fill();
        if (n === 3) {                     // the big one gets a scarf and hat
          c.fillStyle = '#c9303c';
          c.fillRect(-s * 0.8, y + s * 0.75, s * 1.6, 6);
          c.fillRect(s * 0.25, y + s * 0.75, 6, 18);
          c.fillStyle = '#16202e';
          c.fillRect(-s * 0.95, y - s * 0.9, s * 1.9, 4);
          c.fillRect(-s * 0.6, y - s * 1.75, s * 1.2, s * 0.9);
        }
      }
    }
    c.restore();
  }

  // little pieces of snow flying from a point
  function spray(x, y, count, power) {
    for (let k = 0; k < count; k++) {
      bits.push({ x, y, vx: rand(-power, power), vy: rand(-power * 1.6, -20), r: rand(1.5, 4.5), life: rand(0.5, 1.1) });
    }
  }

  function draw() {
    c.clearRect(0, 0, W, H);
    for (const f of flakes) dot(f.x, f.y, f.r, 'rgba(240,248,255,0.85)');
    c.fillStyle = '#e4f1fc';
    c.beginPath(); c.moveTo(0, H);
    heap.forEach((h, i) => c.lineTo(i * STEP, H - h));
    c.lineTo(W, H);
    c.fill();
    for (const s of stacks) figure(s.x, ground(s.x), s.n, 1 + 0.18 * Math.sin(s.pop * Math.PI));
    for (const g of falling) figure(g.x, g.y, g.n);
    for (const w of wobbling) figure(w.x, ground(w.x), 3, 1, Math.sin(w.t * 34) * w.t * 0.35);
    for (const k of chunks) ball(k.x, k.y, k.r);
    if (held) {
      // a scooped ball grows out of the snow
      const size = 0.25 + 0.75 * held.grow;
      figure(held.x, held.y + lift(sizes(held.n), 0), held.n, size);
    }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); dot(b.x, b.y, b.r, '#fff'); }
    c.globalAlpha = 1;
  }

  function addSnow(x, amount) {
    const i = Math.round(x / STEP);
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j >= 0 && j < heap.length) heap[j] = Math.max(38, Math.min(DEEPEST, heap[j] + amount * (3 - Math.abs(k)) / 3));
    }
  }

  const stackAt = x => stacks.find(s => Math.abs(s.x - x) < 44);

  function land(g) {
    let s = stackAt(g.x);
    if (!s) stacks.push(s = { x: g.x, n: 0, pop: 0 });
    s.n += g.n;
    s.pop = 1;
    spray(s.x, ground(s.x), 10, 90);
    if (s.n > 3) {                         // too tall: wobble, then break
      stacks.splice(stacks.indexOf(s), 1);
      wobbling.push({ x: s.x, t: 0, n: s.n });
      tip.textContent = HINT;
    } else {
      tip.textContent = s.n === 3 ? 'Big snowman! ⛄' : s.n === 2 ? 'Small snowman! One more makes it big' : HINT;
    }
  }

  function collapse(w) {
    const r = sizes(3);
    for (let i = 0; i < Math.min(w.n, 6); i++) {
      const s = r[Math.min(i, 2)], y = ground(w.x) - lift(r, Math.min(i, 2)) - Math.max(0, i - 2) * 30;
      chunks.push({ x: w.x, y, r: s, vx: (i % 2 ? 1 : -1) * rand(50, 160), vy: rand(-260, -60) });
      spray(w.x, y, 14, 150);
    }
  }

  function update(dt) {
    for (const f of flakes) {
      f.y += (30 + f.r * 16) * dt;
      f.x += Math.sin(f.y / 25 + f.p) * 14 * dt;
      if (f.y < ground(f.x)) continue;
      addSnow(f.x, f.r * 0.7);
      f.x = rand(0, W); f.y = -4;
    }
    if (held) held.grow = Math.min(1, held.grow + dt * 4);
    for (const s of stacks) s.pop = Math.max(0, s.pop - dt * 4);
    falling = falling.filter(g => {
      g.vy += 1400 * dt;
      g.y += g.vy * dt;
      const under = stackAt(g.x);
      const top = under ? lift(sizes(under.n), under.n - 1) + sizes(under.n)[under.n - 1] * 0.6 : 0;
      if (g.y < ground(g.x) - top) return true;
      land(g);
      return false;
    });
    wobbling = wobbling.filter(w => {
      if ((w.t += dt) < 0.6) return true;
      collapse(w);
      return false;
    });
    chunks = chunks.filter(k => {
      k.vy += 900 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (k.y < ground(k.x) - k.r * 0.5) return true;
      spray(k.x, ground(k.x), 18, 120);    // each ball shatters where it lands
      addSnow(k.x, k.r * 0.4);
      return false;
    });
    bits = bits.filter(b => {
      b.vy += 700 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > ground(b.x)) { b.y = ground(b.x); b.vx *= 0.8; b.vy = 0; }
      return (b.life -= dt) > 0;
    });
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000 || 0, 0.04);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };

  // The canvas lets clicks through, so listen on the page and take only
  // the presses that land on a snowball or on the snow itself.
  addEventListener('pointerdown', e => {
    if (held || e.button > 0 || e.target.closest('a, button, input')) return;
    const p = pos(e);
    for (const s of stacks) {
      const r = sizes(s.n);
      for (let i = s.n - 1; i >= 0; i--) {
        if (Math.hypot(p.x - s.x, p.y - (ground(s.x) - lift(r, i))) <= r[i] + 4) {
          held = { n: s.n - i, grow: 1 };  // take this ball and all above it
          s.n = i;
          break;
        }
      }
      if (held) break;
    }
    if (!held && p.y > ground(p.x) - 12) {
      held = { n: 1, grow: 0 };
      spray(p.x, ground(p.x), 22, 130);
      addSnow(p.x, -10);                   // scooping leaves a dip
    }
    if (!held) return;
    e.preventDefault();
    stacks = stacks.filter(s => s.n > 0);
    Object.assign(held, { id: e.pointerId, x: p.x, y: p.y });
    document.body.style.cursor = 'grabbing';
  });
  addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    const p = pos(e);
    held.x = p.x; held.y = p.y;
  });
  function drop(e) {
    if (!held || e.pointerId !== held.id) return;
    const x = clampX(held.x);
    falling.push({ x, y: Math.min(held.y + lift(sizes(held.n), 0), ground(x)), vy: 0, n: held.n });
    held = null;
    document.body.style.cursor = '';
  }
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  // stop the page scrolling on phones while snow is being dragged
  for (const type of ['touchstart', 'touchmove']) {
    addEventListener(type, e => { if (held) e.preventDefault(); }, { passive: false });
  }

  new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth;
    cv.width = W * d; cv.height = H * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    heap = Array.from({ length: Math.ceil(W / STEP) + 1 }, (_, i) => heap[i] || BASE + 4 * Math.sin(i / 5));
    flakes = Array.from({ length: Math.min(70, Math.round(W / 14)) }, () =>
      ({ x: rand(0, W), y: rand(0, H - DEEPEST), r: rand(1, 3), p: rand(0, 6.3) }));
    for (const s of stacks) s.x = clampX(s.x);
  }).observe(cv);
  requestAnimationFrame(frame);
})();
