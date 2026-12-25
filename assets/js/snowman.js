/* Snow along the bottom of the page: it falls, piles up, and can be
   dragged to build snowmen.
   Three balls make a snowman, a fourth one brings it down.
   To remove it, delete this file's script line from index.html. */
(() => {
  const footer = document.querySelector('footer');
  if (!footer) return;

  const R = [30, 22, 16];                 // ball sizes: bottom, middle, head
  const H = 240, STEP = 10, DEEPEST = 64;

  const box = document.createElement('div');
  box.style.cssText = 'width:100%;text-align:center';
  const tip = document.createElement('p');
  tip.textContent = 'Drag the snow to build a snowman ⛄';
  tip.style.cssText = 'font-size:0.9rem;color:#e1edf8';
  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Snow you can drag to build snowmen');
  cv.style.cssText = `display:block;width:100%;height:${H}px;touch-action:none;cursor:grab;user-select:none`;
  box.append(tip, cv);
  footer.after(box);
  footer.style.paddingBottom = '15px';   // the snow below gives the space now
  const c = cv.getContext('2d');

  let W = 0, stacks = [], falling = [], bits = [], held = null, running = false, last = 0;
  let heap = [], flakes = [], visible = false;
  // height of the snow surface at x, measured from the top of the box
  const ground = x => H - (heap[Math.max(0, Math.min(heap.length - 1, Math.round(x / STEP)))] || 0);

  // centre of ball number i, measured up from the ground
  const lift = i => { let y = R[0] * 0.85; for (let k = 1; k <= i; k++) y += (R[k - 1] + R[k]) * 0.78; return y; };
  const clampX = x => Math.max(R[0] + 20, Math.min(W - R[0] - 20, x));

  function ball(x, y, r) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#c3daf0');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
  }
  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); };

  // n balls; "from" is the size of the lowest one; (x, y) is its centre
  function figure(x, y, n, from) {
    for (let i = 0; i < n; i++) {
      const level = from + i;
      const by = y - (lift(level) - lift(from));
      const r = R[level];
      ball(x, by, r);
      if (level === 1) {
        c.strokeStyle = '#7a5230'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath();
        for (const s of [-1, 1]) {
          c.moveTo(x + s * r * 0.9, by); c.lineTo(x + s * (r + 22), by - 14);
          c.moveTo(x + s * (r + 13), by - 8); c.lineTo(x + s * (r + 17), by - 1);
        }
        c.stroke();
        dot(x, by - 5, 2.4, '#1d2a3a'); dot(x, by + 6, 2.4, '#1d2a3a');
      }
      if (level === 2) {
        dot(x - 5, by - 4, 2.2, '#1d2a3a'); dot(x + 5, by - 4, 2.2, '#1d2a3a');
        c.fillStyle = '#ff8c2e';
        c.beginPath(); c.moveTo(x, by - 1); c.lineTo(x + 17, by + 3); c.lineTo(x, by + 5); c.fill();
      }
    }
  }

  function draw() {
    c.clearRect(0, 0, W, H);
    for (const f of flakes) dot(f.x, f.y, f.r, 'rgba(240,248,255,0.85)');
    // the collected snow, edge to edge
    c.fillStyle = '#e4f1fc';
    c.beginPath(); c.moveTo(0, H);
    heap.forEach((h, i) => c.lineTo(i * STEP, H - h));
    c.lineTo(W, H);
    c.fill();
    for (const s of stacks) figure(s.x, ground(s.x) - lift(0), s.n, 0);
    for (const g of falling) figure(g.x, g.y, g.n, g.from);
    if (held) figure(held.x, held.y, held.n, held.from);
    for (const b of bits) dot(b.x, b.y, b.r, '#eef7ff');
  }

  function burst(x, n) {
    for (let i = 0; i < n; i++) {
      const y = ground(x) - lift(Math.min(i, 2));
      for (let k = 0; k < 16; k++) {
        bits.push({ x: x + Math.random() * 30 - 15, y: y - Math.max(0, i - 2) * 24,
          vx: Math.random() * 260 - 130, vy: -Math.random() * 220, r: 2 + Math.random() * 5, life: 0.9 + Math.random() * 0.5 });
      }
    }
  }

  function land(g) {
    let s = stacks.find(s => Math.abs(s.x - g.x) < R[0] * 1.3);
    if (!s) { stacks.push(s = { x: g.x, n: 0 }); }
    s.n += g.n;
    if (s.n > 3) {                         // too tall: it falls apart
      burst(s.x, s.n);
      stacks.splice(stacks.indexOf(s), 1);
      tip.textContent = 'Too much snow! It fell apart 💥';
    } else {
      tip.textContent = s.n === 3 ? 'You built a snowman! ⛄' : 'Keep stacking: 3 balls make a snowman';
    }
  }

  function snowfall(dt) {
    for (const f of flakes) {
      f.y += (30 + f.r * 16) * dt;
      f.x += Math.sin(f.y / 25 + f.p) * 14 * dt;
      if (f.y < ground(f.x)) continue;
      // it landed: add it to the pile, spread over the neighbours
      const i = Math.round(f.x / STEP);
      for (let k = -2; k <= 2; k++) {
        const j = i + k;
        if (j >= 0 && j < heap.length && heap[j] < DEEPEST) heap[j] += f.r * 0.7 * (3 - Math.abs(k)) / 3;
      }
      f.x = Math.random() * W; f.y = -4;
    }
  }

  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    falling = falling.filter(g => {
      g.vy += 1400 * dt;
      g.y += g.vy * dt;
      const under = stacks.find(s => Math.abs(s.x - g.x) < R[0] * 1.3);
      const stop = ground(g.x) - lift(under ? Math.min(under.n, 2) : 0);
      if (g.y < stop) return true;
      land(g);
      return false;
    });
    bits = bits.filter(b => {
      b.vy += 700 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > ground(b.x)) { b.y = ground(b.x); b.vx *= 0.8; b.vy = 0; }
      return (b.life -= dt) > 0;
    });
    snowfall(dt);
    draw();
    running = visible || falling.length > 0 || bits.length > 0;   // rest when off screen
    if (running) requestAnimationFrame(step);
  }
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(step);
  }

  const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };

  cv.addEventListener('pointerdown', e => {
    if (held) return;
    const p = pos(e);
    // grab a ball (and everything on top of it)
    for (const s of stacks) {
      for (let i = s.n - 1; i >= 0; i--) {
        if (Math.hypot(p.x - s.x, p.y - (ground(s.x) - lift(i))) <= R[i] + 4) {
          held = { n: s.n - i, from: i };
          s.n = i;
          break;
        }
      }
      if (held) break;
    }
    // or scoop a new ball from the snow bank
    if (!held && p.y > ground(p.x) - 14) {
      held = { n: 1, from: 0 };
      const i = Math.round(p.x / STEP);      // scooping leaves a dip
      for (let k = -2; k <= 2; k++) if (heap[i + k] > 14) heap[i + k] -= (3 - Math.abs(k)) * 2;
    }
    if (!held) return;
    stacks = stacks.filter(s => s.n > 0);
    Object.assign(held, { id: e.pointerId, x: p.x, y: p.y });
    cv.setPointerCapture(e.pointerId);
    cv.style.cursor = 'grabbing';
    draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    const p = pos(e);
    held.x = p.x; held.y = p.y;
    draw();
  });
  function drop(e) {
    if (!held || e.pointerId !== held.id) return;
    falling.push({ x: clampX(held.x), y: Math.min(held.y, ground(held.x) - R[0]), vy: 0, n: held.n, from: held.from });
    held = null;
    cv.style.cursor = 'grab';
    wake();
  }
  cv.addEventListener('pointerup', drop);
  cv.addEventListener('pointercancel', drop);

  new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth;
    cv.width = W * d; cv.height = H * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    heap = Array.from({ length: Math.ceil(W / STEP) + 1 }, (_, i) => heap[i] || 24 + 4 * Math.sin(i / 5));
    flakes = Array.from({ length: Math.min(70, Math.round(W / 14)) }, () =>
      ({ x: Math.random() * W, y: Math.random() * (H - 40), r: 1 + Math.random() * 2, p: Math.random() * 6.3 }));
    for (const s of stacks) s.x = clampX(s.x);
    draw();
  }).observe(cv);
  // only animate while the snow is on screen
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  }).observe(cv);
})();
