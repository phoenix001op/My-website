/* Snow play box under Skills: drag snow to build snowmen.
   Three balls make a snowman, a fourth one brings it down.
   To remove it, delete this file's script line from index.html. */
(() => {
  const skills = document.querySelector('.skills');
  if (!skills) return;

  const R = [30, 22, 16];                 // ball sizes: bottom, middle, head
  const H = 230, GROUND = H - 34;

  const box = document.createElement('div');
  box.style.cssText = 'grid-column:1/-1;justify-self:stretch;align-self:stretch;width:100%;margin-top:24px;text-align:center';
  const tip = document.createElement('p');
  tip.textContent = 'Drag the snow to build a snowman ⛄';
  tip.style.cssText = 'font-size:0.9rem;color:#e1edf8';
  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Snow you can drag to build snowmen');
  cv.style.cssText = `display:block;width:100%;height:${H}px;touch-action:none;cursor:grab;user-select:none`;
  box.append(tip, cv);
  skills.after(box);
  const c = cv.getContext('2d');

  let W = 0, stacks = [], falling = [], bits = [], held = null, running = false, last = 0;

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
    // snow bank, sloping down to nothing at both ends
    c.fillStyle = '#e4f1fc';
    c.beginPath(); c.moveTo(0, H);
    c.quadraticCurveTo(10, GROUND, 60, GROUND);
    for (let x = 80; x < W - 60; x += 20) c.lineTo(x, GROUND + 4 * Math.sin(x / 55));
    c.lineTo(W - 60, GROUND);
    c.quadraticCurveTo(W - 10, GROUND, W, H);
    c.fill();
    for (const s of stacks) figure(s.x, GROUND - lift(0), s.n, 0);
    for (const g of falling) figure(g.x, g.y, g.n, g.from);
    if (held) figure(held.x, held.y, held.n, held.from);
    for (const b of bits) dot(b.x, b.y, b.r, '#eef7ff');
  }

  function burst(x, n) {
    for (let i = 0; i < n; i++) {
      const y = GROUND - lift(Math.min(i, 2));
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

  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    falling = falling.filter(g => {
      g.vy += 1400 * dt;
      g.y += g.vy * dt;
      const under = stacks.find(s => Math.abs(s.x - g.x) < R[0] * 1.3);
      const stop = GROUND - lift(under ? Math.min(under.n, 2) : 0);
      if (g.y < stop) return true;
      land(g);
      return false;
    });
    bits = bits.filter(b => {
      b.vy += 700 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > GROUND + 8) { b.y = GROUND + 8; b.vx *= 0.8; b.vy = 0; }
      return (b.life -= dt) > 0;
    });
    draw();
    running = falling.length > 0 || bits.length > 0;   // rest when nothing moves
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
        if (Math.hypot(p.x - s.x, p.y - (GROUND - lift(i))) <= R[i] + 4) {
          held = { n: s.n - i, from: i };
          s.n = i;
          break;
        }
      }
      if (held) break;
    }
    // or scoop a new ball from the snow bank
    if (!held && p.y > GROUND - 14) held = { n: 1, from: 0 };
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
    falling.push({ x: clampX(held.x), y: Math.min(held.y, GROUND - R[0]), vy: 0, n: held.n, from: held.from });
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
    for (const s of stacks) s.x = clampX(s.x);
    draw();
  }).observe(cv);
})();
