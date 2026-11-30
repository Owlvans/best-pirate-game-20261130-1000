// enemy.js — enemy sails: the ships that close, chase and fire on the player.
// One clear job: hostile ships and their behaviour.

import { normAngle } from './wind.js';
import { onLand } from './world.js';

export const ENEMY_TYPES = {
  sloop:   { name: 'Sloop',   masts: 1, scale: 0.85, speed: 118, hull: 40,  guns: 3, range: 330, reward: 45, hullColor: '#6e3b2a', sailColor: '#e8d5a8', flag: '#7a1f1f' },
  brig:    { name: 'Brig',    masts: 2, scale: 1.0,  speed: 96,  hull: 70,  guns: 5, range: 370, reward: 80, hullColor: '#3d3a4d', sailColor: '#d8c9a3', flag: '#1f2a5a' },
  galleon: { name: 'Galleon', masts: 3, scale: 1.3,  speed: 74,  hull: 130, guns: 8, range: 410, reward: 150, hullColor: '#2e2a1e', sailColor: '#cbb98d', flag: '#202020' },
};

let nextId = 1;

export function spawnEnemy(x, y, typeKey) {
  const t = ENEMY_TYPES[typeKey];
  return {
    id: nextId++, type: typeKey, name: t.name,
    x, y, angle: Math.random() * Math.PI * 2,
    speed: 0, hull: t.hull, maxHull: t.hull,
    fireCd: 2 + Math.random() * 3, sinkT: 0, dead: false,
    wanderT: 0, wanderAngle: Math.random() * Math.PI * 2,
  };
}

// Spawn just over the horizon from the player, at a random bearing.
export function spawnOnHorizon(player, typeKey) {
  const a = Math.random() * Math.PI * 2;
  const d = 750 + Math.random() * 250;
  const x = Math.max(80, Math.min(3520, player.x + Math.cos(a) * d));
  const y = Math.max(80, Math.min(2520, player.y + Math.sin(a) * d));
  return spawnEnemy(x, y, typeKey);
}

export function updateEnemy(e, player, dt, fireAt) {
  const t = ENEMY_TYPES[e.type];
  if (e.sinkT > 0) { // going down: list, slow, bubbles
    e.sinkT += dt;
    e.speed *= 0.94;
    e.x += Math.cos(e.angle) * e.speed * dt * 0.2;
    e.y += Math.sin(e.angle) * e.speed * dt * 0.2;
    if (e.sinkT > 3.2) e.dead = true;
    return;
  }
  const dx = player.x - e.x, dy = player.y - e.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  // Chase inside 900, wander outside it; never sail onto land.
  const target = dist < 900 ? want : e.wanderAngle;
  e.angle = normAngle(e.angle + Math.max(-1, Math.min(1, normAngle(target - e.angle))) * 1.4 * dt);
  e.speed += (t.speed * (dist < 900 ? 1 : 0.45) - e.speed) * Math.min(1, dt * 0.6);
  const nx = e.x + Math.cos(e.angle) * e.speed * dt;
  const ny = e.y + Math.sin(e.angle) * e.speed * dt;
  if (!onLand(nx, ny)) { e.x = nx; e.y = ny; }
  else e.angle = normAngle(e.angle + Math.PI * 0.6);
  e.wanderT -= dt;
  if (e.wanderT <= 0) { e.wanderAngle = Math.random() * Math.PI * 2; e.wanderT = 5 + Math.random() * 6; }

  // Broadside when close and roughly abeam of the player.
  e.fireCd -= dt;
  if (dist < t.range && e.fireCd <= 0) {
    const abeam = Math.abs(Math.sin(normAngle(want - e.angle)));
    if (abeam > 0.55) {
      fireAt(e, player, t);
      e.fireCd = 3.2 + Math.random() * 2.2;
    } else {
      e.fireCd = 0.5; // re-check soon while manoeuvring
    }
  }
}
