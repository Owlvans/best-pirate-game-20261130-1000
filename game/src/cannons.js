// cannons.js — broadside cannons: the visible arc on the water, the shot, the splash.
// One clear job: firing and what flying iron does.

export function makeArsenal() {
  return { balls: [], parts: [] }; // balls: {x,y,vx,vy,from,life}; parts: {x,y,vx,vy,life,max,kind}
}

// Where a broadside from `ship` will land if fired toward `aim` now:
// a dotted arc from the firing side to the impact ring. Returns null when the
// aim is off the firing beam (cannons fire from the broadside, not the bow).
export function aimArc(ship, aim) {
  const toAim = Math.atan2(aim.y - ship.y, aim.x - ship.x);
  // off: 0 = dead ahead, PI/2 = dead abeam, PI = dead astern. Cannons fire
  // from the broadside, so the aim must be near abeam, not bow or stern.
  const off = Math.abs(norm2(toAim - ship.angle));
  if (Math.abs(off - Math.PI / 2) > 1.05) return null;
  const side = Math.sign(norm2(toAim - ship.angle)) || 1;
  const range = 430 * (0.75 + 0.25 * Math.min(1, Math.hypot(aim.x - ship.x, aim.y - ship.y) / 500));
  const dir = ship.angle + side * Math.PI / 2;
  const sx = ship.x + Math.cos(dir) * 16, sy = ship.y + Math.sin(dir) * 16;
  const tx = sx + Math.cos(dir) * range, ty = sy + Math.sin(dir) * range;
  // A gentle lob: the arc sags sideways a little, like a shell's high arc seen from above.
  const sag = 26;
  const mx = (sx + tx) / 2 - Math.sin(dir) * sag;
  const my = (sy + ty) / 2 + Math.cos(dir) * sag;
  return { sx, sy, tx, ty, mx, my, range, side, dir };
}

export function fireBroadside(ars, ship, aim, guns) {
  const arc = aimArc(ship, aim);
  if (!arc || ship.fireCd > 0) return false;
  const n = Math.max(2, Math.min(5, guns));
  for (let i = 0; i < n; i++) {
    const f = (i - (n - 1) / 2) / Math.max(1, n - 1); // spread along the ship
    const bx = arc.sx + Math.cos(ship.angle) * f * 34;
    const by = arc.sy + Math.sin(ship.angle) * f * 34;
    const spread = (Math.random() - 0.5) * 0.07;
    const spd = 560 + Math.random() * 40;
    ars.balls.push({
      x: bx, y: by,
      vx: Math.cos(arc.dir + spread) * spd,
      vy: Math.sin(arc.dir + spread) * spd,
      from: 'player', life: 0.85, max: 0.85,
    });
    puff(ars, bx, by, 6, 'smoke');
  }
  ship.fireCd = 1.25;
  ship.shake = 1;
  return true;
}

export function enemyFire(ars, e, player, type) {
  const dx = player.x - e.x, dy = player.y - e.y;
  const dist = Math.hypot(dx, dy);
  const aim = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.16;
  const n = type.guns;
  for (let i = 0; i < n; i++) {
    const f = (i - (n - 1) / 2) / Math.max(1, n - 1);
    const bx = e.x + Math.cos(e.angle) * f * 30;
    const by = e.y + Math.sin(e.angle) * f * 30;
    const spd = 500 + Math.random() * 50;
    ars.balls.push({
      x: bx, y: by,
      vx: Math.cos(aim) * spd, vy: Math.sin(aim) * spd,
      from: 'enemy', life: 0.95, max: 0.95,
    });
    puff(ars, bx, by, 4, 'smoke');
  }
}

export function updateArsenal(ars, ship, enemies, dt, onHit) {
  for (const b of ars.balls) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    b.vx *= 0.995; b.vy *= 0.995;
  }
  // Hits: player balls vs enemies, enemy balls vs player.
  for (const b of ars.balls) {
    if (b.life <= 0) continue;
    if (b.from === 'player') {
      for (const e of enemies) {
        if (e.sinkT > 0 || e.dead) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < 34) {
          b.life = 0; b.hit = true;
          onHit('enemy', e, 14 + Math.random() * 8);
          puff(ars, b.x, b.y, 10, 'wood');
          break;
        }
      }
    } else if (Math.hypot(b.x - ship.x, b.y - ship.y) < 30) {
      b.life = 0; b.hit = true;
      onHit('player', ship, 6 + Math.random() * 5);
      puff(ars, b.x, b.y, 8, 'splash');
    }
    if (b.life <= 0 && !b.hit) splash(ars, b.x, b.y); // spent its range: into the sea
  }
  ars.balls = ars.balls.filter((b) => b.life > 0 && b.x > 0 && b.x < 3600 && b.y > 0 && b.y < 2600);
  for (const p of ars.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  ars.parts = ars.parts.filter((p) => p.life > 0);
}

export function splash(ars, x, y) {
  puff(ars, x, y, 7, 'splash');
}

export function puff(ars, x, y, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 12 + Math.random() * 42;
    ars.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, max: 1, kind });
  }
}

function norm2(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
