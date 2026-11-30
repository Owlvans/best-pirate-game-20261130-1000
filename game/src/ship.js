// ship.js — the player's ship: helm, sails, speed, load, damage and how she looks.
// One clear job: the ship the player sails.

import { normAngle, sailFactor, windNow } from './wind.js';
import { onLand } from './world.js';

export function makeShip() {
  return {
    kind: 'player',
    name: 'Golden Wake',
    x: 1150, y: 1050, angle: -Math.PI / 2, // heading, radians (0 = east)
    speed: 0, sail: 0.8,                   // sail set 0..1 (W/S trims)
    rudder: 0,                              // -1..1, set by helm keys
    hull: 100, maxHull: 100,
    crew: 24, cannons: 6, gold: 120,
    cargo: { Rum: 4, Sugar: 6, Spice: 0, Silk: 0, Powder: 2 },
    cargoCap: 40,
    fireCd: 0, shake: 0, sinking: 0,
  };
}

export function cargoUnits(ship) {
  return Object.values(ship.cargo).reduce((a, b) => a + b, 0);
}

// A laden ship is a slow ship: cargo, crew and guns all cost speed.
export function loadFactor(ship) {
  const f = 1 - 0.006 * cargoUnits(ship) - 0.004 * Math.max(0, ship.crew - 12) - 0.012 * Math.max(0, ship.cannons - 4);
  return Math.max(0.55, f);
}

export function updateShip(ship, wind, dt, input) {
  // Helm: A/D or Left/Right turn the rudder; the helm answers at once.
  const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  ship.rudder += (turn - ship.rudder) * Math.min(1, dt * 8);
  const steer = 1.9 * (0.35 + 0.65 * Math.min(1, Math.abs(ship.speed) / 60));
  ship.angle = normAngle(ship.angle + ship.rudder * steer * dt * Math.sign(ship.speed || 1));

  // Sail trim: W raises sail, S lowers it.
  if (input.up) ship.sail = Math.min(1, ship.sail + dt * 0.5);
  if (input.down) ship.sail = Math.max(0.15, ship.sail - dt * 0.5);

  // Speed chases its target: wind, point of sail, sail set and load.
  const target = 135 * windNow(wind) * sailFactor(ship.angle, wind.from) * ship.sail * loadFactor(ship);
  ship.speed += (target - ship.speed) * Math.min(1, dt * 0.7);
  if (Math.abs(ship.speed) < 0.5) ship.speed = 0;

  // Gentle swell: the sea breathes under the hull but never steers it.
  const swell = Math.sin(ship.x * 0.004 + ship.y * 0.003) * 0.35;
  const nx = ship.x + Math.cos(ship.angle) * ship.speed * dt;
  const ny = ship.y + Math.sin(ship.angle) * ship.speed * dt + swell * dt * 4;
  const land = onLand(nx, ny);
  if (!land) { ship.x = nx; ship.y = ny; }
  else { ship.speed *= 0.4; ship.hull = Math.max(0, ship.hull - 2 * dt); } // scraping a reef hurts

  // Keep her on the chart.
  ship.x = Math.max(60, Math.min(3540, ship.x));
  ship.y = Math.max(60, Math.min(2540, ship.y));
  ship.fireCd = Math.max(0, ship.fireCd - dt);
  ship.shake = Math.max(0, ship.shake - dt * 2.2);
}

// --- drawing ----------------------------------------------------------------

// Draw a ship at (x,y) with heading, hull/sail colours and a mast count.
// kind: 'player' | 'sloop' | 'brig' | 'galleon'. scale grows with the ship.
export function drawShip(ctx, x, y, angle, opts) {
  const { hull = '#5a3a22', sail = '#f2e3c2', masts = 2, scale = 1, list = 0, sailSet = 0.85 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2 + list); // sprite points up; angle 0 = east
  ctx.scale(scale, scale);
  const L = 46, W = 15; // hull length / beam
  // shadow on the water
  ctx.fillStyle = 'rgba(4, 30, 34, 0.35)';
  ctx.beginPath(); ctx.ellipse(3, 5, L * 0.62, W * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  // hull: shaded planks, dark keel line, brass trim
  const hg = ctx.createLinearGradient(-W, 0, W, 0);
  hg.addColorStop(0, shade(hull, -28)); hg.addColorStop(0.5, shade(hull, 14)); hg.addColorStop(1, shade(hull, -34));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(0, -L / 2);
  ctx.quadraticCurveTo(W, -L * 0.28, W * 0.82, L * 0.18);
  ctx.quadraticCurveTo(W * 0.6, L / 2, 0, L / 2);
  ctx.quadraticCurveTo(-W * 0.6, L / 2, -W * 0.82, L * 0.18);
  ctx.quadraticCurveTo(-W, -L * 0.28, 0, -L / 2);
  ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.4; ctx.stroke();
  // deck planks
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-W * 0.7, i * 11); ctx.lineTo(W * 0.7, i * 11); ctx.stroke(); }
  // stern castle (galleons) / quarterdeck
  if (masts >= 3) {
    ctx.fillStyle = shade(hull, -12);
    ctx.fillRect(-W * 0.55, L * 0.26, W * 1.1, 10);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(-W * 0.55, L * 0.26, W * 1.1, 2);
  }
  // masts + sails: light side and shadow side, billowing with sailSet
  const sailW = 30 * sailSet + 4;
  for (let m = 0; m < masts; m++) {
    const my = -L * 0.28 + m * (L * 0.56 / Math.max(1, masts - 1));
    const sw = sailW * (m === 1 && masts === 3 ? 1.15 : 1) * (masts === 1 ? 1.1 : 1);
    // sail: two-tone billow
    ctx.fillStyle = shade(sail, -26);
    ctx.beginPath();
    ctx.moveTo(0, my - 13); ctx.quadraticCurveTo(-sw / 2, my, 0, my + 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(sail, 12);
    ctx.beginPath();
    ctx.moveTo(0, my - 13); ctx.quadraticCurveTo(sw / 2, my, 0, my + 13); ctx.closePath(); ctx.fill();
    // mast + yard
    ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, my - 15); ctx.lineTo(0, my + 15); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-sw / 2 - 2, my - 12); ctx.lineTo(sw / 2 + 2, my - 12); ctx.stroke();
  }
  // bowsprit + flag
  ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -L / 2); ctx.lineTo(0, -L / 2 - 12); ctx.stroke();
  ctx.fillStyle = opts.flag || '#b3372e';
  ctx.beginPath(); ctx.moveTo(0, -L * 0.28 - 16); ctx.lineTo(12, -L * 0.28 - 12); ctx.lineTo(0, -L * 0.28 - 8); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Lighten (+) / darken (-) a #rrggbb colour.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
