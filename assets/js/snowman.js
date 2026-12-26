/* Snow along the bottom of the screen: it falls and piles up. Scoop a small
   snowball, roll it along the snow to make it grow, then stack the balls.
   Two make a small snowman, three a big one, and a fourth brings it down.
   Holding the right mouse button on the snow digs it away with a shovel.
   To remove it, delete this file's script line from index.html. */
(() => {
  const H = 400, STEP = 10, BASE = 54, DEEPEST = 82;
  const START = 10;          // radius of a freshly scooped ball
  const GROWTH = 0.05;       // radius gained per pixel rolled

  document.body.style.paddingBottom = '100px';   // lets the page scroll clear of the snow

  // only the snow can be dragged: no dragging pictures or links, no highlighting text
  for (const type of ['dragstart', 'selectstart']) addEventListener(type, e => e.preventDefault());
  document.body.style.userSelect = document.body.style.webkitUserSelect = 'none';
  document.body.style.webkitTouchCallout = 'none';

  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Snow you can scoop, roll and stack to build snowmen');
  cv.style.cssText = `position:fixed;left:0;bottom:0;width:100%;height:${H}px;z-index:9;pointer-events:none`;
  document.body.append(cv);
  const c = cv.getContext('2d');

  let W = 0, stacks = [], falling = [], wobbling = [], chunks = [], bits = [], held = null, last = 0;
  let heap = [], flakes = [], shovel = null;
  const rand = (a, b) => a + Math.random() * (b - a);

  // height of the snow surface at x, measured from the top of the canvas
  const ground = x => H - (heap[Math.max(0, Math.min(heap.length - 1, Math.round(x / STEP)))] ?? BASE);
  // biggest a ball can get; smaller on narrow screens
  const biggest = () => Math.max(30, Math.min(52, W * 0.11));
  const clampX = (x, r) => Math.max(r + 26, Math.min(W - r - 26, x));
  // centre of ball i (bottom first), measured up from the ground
  const lift = (balls, i) => {
    let y = balls[0].r * 0.85;
    for (let k = 1; k <= i; k++) y += (balls[k - 1].r + balls[k].r) * 0.78;
    return y;
  };

  function dot(x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); }
  function ball(x, y, r, spin) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#bcd5ee');
    dot(x, y, r, g);
    if (spin === undefined) return;
    // lumps that turn with the ball, so you can see it rolling
    for (let k = 0; k < 5; k++) {
      const a = spin + k * 2.4, d = r * (0.3 + 0.12 * k);
      dot(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.09, 'rgba(150,185,220,0.45)');
    }
  }

  // a stack of balls standing with its base line at (x, base)
  function figure(x, base, balls, scale = 1, tilt = 0) {
    const n = balls.length;
    c.save();
    c.translate(x, base);
    c.rotate(tilt);
    c.scale(scale, scale);
    for (let i = 0; i < n; i++) {
      const y = -lift(balls, i), s = balls[i].r;
      ball(0, y, s, n === 1 ? balls[i].spin : undefined);
      if (n > 1 && i === n - 2) {          // arms and buttons
        c.strokeStyle = '#7a5230'; c.lineWidth = Math.max(3, s * 0.11); c.lineCap = 'round';
        c.beginPath();
        for (const d of [-1, 1]) {
          c.moveTo(d * s * 0.9, y); c.lineTo(d * s * 1.8, y - s * 0.55);
          c.moveTo(d * s * 1.45, y - s * 0.34); c.lineTo(d * s * 1.65, y - s * 0.08);
        }
        c.stroke();
        for (const k of [-0.35, 0, 0.35]) dot(0, y + k * s, Math.max(2, s * 0.09), '#1d2a3a');
      }
    }
    if (n > 1) {                           // face, drawn last so nothing covers it
      const s = balls[n - 1].r, y = -lift(balls, n - 1);
      const eye = Math.max(2, s * 0.11);
      dot(-s * 0.32, y - s * 0.22, eye, '#1d2a3a'); dot(s * 0.32, y - s * 0.22, eye, '#1d2a3a');
      c.fillStyle = '#ff8c2e';
      c.beginPath(); c.moveTo(0, y - s * 0.05); c.lineTo(s * 1.05, y + s * 0.16); c.lineTo(0, y + s * 0.26); c.fill();
      for (const k of [-2, -1, 0, 1, 2]) dot(k * s * 0.17, y + s * (0.55 - 0.035 * k * k), eye * 0.55, '#1d2a3a');
      if (n === 3) {                       // the big one gets a scarf and hat
        c.fillStyle = '#e8622c';
        c.beginPath(); c.roundRect(-s * 0.85, y + s * 0.7, s * 1.7, s * 0.36, s * 0.18); c.fill();
        c.beginPath(); c.roundRect(s * 0.2, y + s * 0.85, s * 0.36, s * 1.05, s * 0.12); c.fill();
        c.fillStyle = '#16202e';
        c.fillRect(-s * 0.95, y - s * 0.92, s * 1.9, s * 0.18);
        c.fillRect(-s * 0.6, y - s * 1.7, s * 1.2, s * 0.8);
        c.fillStyle = '#c9303c';
        c.fillRect(-s * 0.6, y - s * 1.08, s * 1.2, s * 0.16);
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
    for (const s of stacks) figure(s.x, ground(s.x), s.balls, 1 + 0.18 * Math.sin(s.pop * Math.PI));
    for (const g of falling) figure(g.x, g.y, g.balls);
    for (const w of wobbling) figure(w.x, ground(w.x), w.balls.slice(0, 3), 1, Math.sin(w.t * 34) * w.t * 0.35);
    for (const k of chunks) ball(k.x, k.y, k.r);
    if (held) {
      // a scooped ball grows out of the snow
      const size = 0.25 + 0.75 * held.grow;
      const x = held.rolling ? clampX(held.x, held.balls[0].r) : held.x;
      const base = held.rolling ? ground(x) : held.y + lift(held.balls, 0);
      figure(x, base, held.balls, size);
    }
    if (shovel) drawShovel(shovel);
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); dot(b.x, b.y, b.r, '#fff'); }
    c.globalAlpha = 1;
  }

  // snowfall and rolling never take a patch below `floor`; the shovel can
  function addSnow(x, amount, floor = 38) {
    const i = Math.round(x / STEP);
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j >= 0 && j < heap.length) heap[j] = Math.max(Math.min(heap[j], floor), Math.min(DEEPEST, heap[j] + amount * (3 - Math.abs(k)) / 3));
    }
  }

  const stackAt = x => stacks.find(s => Math.abs(s.x - x) < Math.max(30, s.balls[0].r * 0.95));

  // the closest spot to x where a ball of radius r does not overlap another
  function freeSpot(x, r) {
    const clear = at => stacks.every(s => Math.abs(s.x - at) >= (s.balls[0].r + r) * 0.95);
    for (let off = 0; off < W; off += 6) {
      for (const at of [clampX(x - off, r), clampX(x + off, r)]) if (clear(at)) return at;
    }
    return clampX(x, r);
  }

  // put balls down on the ground, beside whatever is already there
  function settle(x, balls) {
    const at = freeSpot(x, balls[0].r);
    stacks.push({ x: at, balls, pop: 1 });
    spray(at, ground(at), 10, 90);
  }

  function land(g) {
    const s = stackAt(g.x);
    if (!s) {
      settle(g.x, g.balls);
      return;
    }
    if (g.balls[0].r > s.balls[s.balls.length - 1].r * 1.12) {   // too big to sit on top
      settle(g.x, g.balls);
      return;
    }
    s.balls.push(...g.balls);
    s.pop = 1;
    spray(s.x, ground(s.x), 10, 90);
    if (s.balls.length > 3) {              // too tall: wobble, then break
      stacks.splice(stacks.indexOf(s), 1);
      wobbling.push({ x: s.x, t: 0, balls: s.balls });
    }
  }

  function collapse(w) {
    w.balls.forEach((b, i) => {
      const y = ground(w.x) - lift(w.balls, i);
      chunks.push({ x: w.x, y, r: b.r, vx: (i % 2 ? 1 : -1) * rand(50, 160), vy: rand(-260, -60) });
      spray(w.x, y, 14, 150);
    });
  }

  const CYCLE = 0.55;        // seconds for one push, lift and throw

  // a garden shovel: the tip of the blade follows the pointer
  function drawShovel({ x, y, t }) {
    const u = (t % CYCLE) / CYCLE;
    const push = u < 0.4 ? Math.sin(u / 0.4 * Math.PI / 2) : Math.max(0, 1 - (u - 0.4) / 0.25);
    const fling = u > 0.55 ? Math.sin((u - 0.55) / 0.45 * Math.PI) : 0;
    const metal = c.createLinearGradient(-15, 0, 15, 0);
    metal.addColorStop(0, '#59636e');
    metal.addColorStop(0.45, '#e3e9ef');
    metal.addColorStop(1, '#6d7782');
    const wood = c.createLinearGradient(-4, 0, 4, 0);
    wood.addColorStop(0, '#7a4a21');
    wood.addColorStop(0.5, '#d29a5b');
    wood.addColorStop(1, '#8a5628');

    c.save();
    c.translate(x - push * 5 - fling * 6, y + push * 10 - fling * 26);
    c.rotate(0.65 - push * 0.3 + fling * 0.8);
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = wood;                            // shaft
    c.fillRect(-3.5, -90, 7, 56);
    c.strokeStyle = '#2b323b'; c.lineWidth = 5;    // D-shaped grip
    c.beginPath(); c.moveTo(0, -86); c.lineTo(-10, -100); c.lineTo(10, -100); c.closePath(); c.stroke();
    c.fillStyle = metal;                           // neck and blade
    c.fillRect(-5, -42, 10, 14);
    c.beginPath();
    c.moveTo(-15, -30); c.lineTo(15, -30); c.lineTo(14, -10);
    c.quadraticCurveTo(10, 1, 0, 6);
    c.quadraticCurveTo(-10, 1, -14, -10);
    c.closePath(); c.fill();
    c.strokeStyle = '#3d4650'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(0, -30); c.lineTo(0, -8); c.stroke();
    dot(0, -36, 1.8, '#3d4650');
    if (u > 0.4 && u < 0.75) {                     // snow riding on the blade
      for (const [a, b, r] of [[-7, -12, 7], [5, -14, 8], [0, -5, 6]]) ball(a, b, r);
    }
    c.restore();
  }

  // take away the snow under the shovel and throw it in the air
  function dig(x, y) {
    shovel.x = x; shovel.y = y;
    if (y < H - DEEPEST - 30 || ground(x) >= H - 1) return;   // above the snow, or already bare
    addSnow(x, -18, 0);
    spray(x, ground(x), 6, 110);
  }

  function update(dt) {
    if (shovel) {                          // keeps digging while the button is held
      const before = shovel.t % CYCLE;
      shovel.t += dt;
      const now = shovel.t % CYCLE;
      if (before < CYCLE * 0.4 && now >= CYCLE * 0.4) dig(shovel.x, shovel.y);
      if (before < CYCLE * 0.75 && now >= CYCLE * 0.75) spray(shovel.x - 20, shovel.y - 40, 10, 130);
    }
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
      let top = 0;                         // height the falling balls come to rest at
      if (under && g.balls[0].r <= under.balls[under.balls.length - 1].r * 1.12) {
        const u = under.balls, i = u.length - 1;
        top = lift(u, i) + (u[i].r + g.balls[0].r) * 0.78 - lift(g.balls, 0);
      }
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

  // a single ball that reaches the snow rolls along it, and grows as it goes
  function move(p) {
    const dx = p.x - held.x;
    held.x = p.x; held.y = p.y;
    const b = held.balls[0];
    const x = clampX(p.x, b.r);
    held.rolling = held.balls.length === 1 && p.y > ground(x) - b.r * 1.7 - 14;
    if (!held.rolling) return;
    const rolled = Math.min(Math.abs(dx), 60);
    b.spin += Math.sign(dx) * rolled / b.r;
    if (b.r >= biggest() || H - ground(x) < 8) return;
    b.r = Math.min(biggest(), b.r + rolled * GROWTH);
    addSnow(x, -rolled * 0.02);            // the ball picks snow up, leaving a track
    if (rolled > 2 && Math.random() < 0.3) spray(x, ground(x), 2, 50);
  }

  // The canvas lets clicks through, so listen on the page and take only
  // the presses that land on a snowball or on the snow itself.
  addEventListener('pointerdown', e => {
    if (held || shovel || e.target.closest('a, button, input')) return;
    if (e.button === 2) {                  // right button: shovel
      const at = pos(e);
      if (at.y < H - DEEPEST - 30) return;
      shovel = { id: e.pointerId, t: 0 };
      dig(at.x, at.y);
      document.body.style.cursor = 'none';
      return;
    }
    if (e.button > 0) return;
    const p = pos(e);
    for (const s of stacks) {
      for (let i = s.balls.length - 1; i >= 0; i--) {
        if (Math.hypot(p.x - s.x, p.y - (ground(s.x) - lift(s.balls, i))) <= s.balls[i].r + 6) {
          held = { balls: s.balls.splice(i), grow: 1 };   // this ball and all above it
          break;
        }
      }
      if (held) break;
    }
    if (!held && p.y > ground(p.x) - 12 && H - ground(p.x) >= 8) {
      held = { balls: [{ r: START, spin: 0 }], grow: 0 };
      spray(p.x, ground(p.x), 22, 130);
      addSnow(p.x, -6);                    // scooping leaves a dip
    }
    if (!held) return;
    e.preventDefault();
    stacks = stacks.filter(s => s.balls.length);
    Object.assign(held, { id: e.pointerId, x: p.x, y: p.y });
    move(p);
    document.body.style.cursor = 'grabbing';
  });
  addEventListener('pointermove', e => {
    if (held && e.pointerId === held.id) move(pos(e));
    if (shovel && e.pointerId === shovel.id) {
      if (!(e.buttons & 2)) return putAway();
      const p = pos(e);
      dig(p.x, p.y);
    }
  });
  function putAway() {
    shovel = null;
    document.body.style.cursor = '';
  }
  function drop(e) {
    if (shovel && e.pointerId === shovel.id) return putAway();
    if (!held || e.pointerId !== held.id) return;
    const x = clampX(held.x, held.balls[0].r);
    if (held.rolling) settle(x, held.balls);
    else falling.push({ x, y: Math.min(held.y + lift(held.balls, 0), ground(x)), vy: 0, balls: held.balls });
    held = null;
    document.body.style.cursor = '';
  }
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  addEventListener('blur', putAway);
  // no right-click menu over the snow; it still opens on the rest of the page
  addEventListener('contextmenu', e => {
    if (!e.target.closest('a, button, input') && pos(e).y >= H - DEEPEST - 30) e.preventDefault();
  });
  // stop the page scrolling on phones while snow is being dragged
  for (const type of ['touchstart', 'touchmove']) {
    addEventListener(type, e => { if (held) e.preventDefault(); }, { passive: false });
  }

  new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth;
    cv.width = W * d; cv.height = H * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    heap = Array.from({ length: Math.ceil(W / STEP) + 1 }, (_, i) => heap[i] ?? BASE + 4 * Math.sin(i / 5));
    flakes = Array.from({ length: Math.min(70, Math.round(W / 14)) }, () =>
      ({ x: rand(0, W), y: rand(0, H - DEEPEST), r: rand(1, 3), p: rand(0, 6.3) }));
    for (const s of stacks) s.x = clampX(s.x, s.balls[0].r);
  }).observe(cv);
  requestAnimationFrame(frame);
})();
