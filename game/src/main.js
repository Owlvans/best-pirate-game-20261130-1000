// main.js — Golden Wake: the game loop, the modes, and the staging hook the
// screenshots use. One clear job: run the game.

import { WORLD, PORTS, nearestPort, PORT_DOCK_RADIUS } from './world.js';
import { makeWind, updateWind, windNow } from './wind.js';
import { makeShip, updateShip, cargoUnits } from './ship.js';
import { spawnEnemy, spawnOnHorizon, updateEnemy, ENEMY_TYPES } from './enemy.js';
import { makeArsenal, fireBroadside, enemyFire, updateArsenal } from './cannons.js';
import { buy, sell, hireCrew, buyCannon, repairHull } from './trade.js';
import { makeInput, pressed, consumeClick } from './input.js';
import { initAudio, setWindAudio, sfx } from './audio.js';
import { drawWorld, drawHUD, drawTitle, drawEnd, drawPortPanel, portPanelRects } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);

export const G = {
  mode: 'title', // title | play | port | over | win
  t: 0,
  ship: makeShip(),
  wind: makeWind(),
  ars: makeArsenal(),
  enemies: [],
  score: 0, sunk: 0, goldGoal: 800,
  docked: null, spawnT: 6, toast: '', toastT: 0,
  camera: { x: 1150, y: 1050 },
  view: { w: 1280, h: 800 },
  aimHidden: false,
};
G.input = input;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  G.view.w = canvas.width; G.view.h = canvas.height;
}
window.addEventListener('resize', resize);
resize();

function toast(msg) { G.toast = msg; G.toastT = 3; }

function onHit(who, target, dmg) {
  if (who === 'enemy') {
    target.hull -= dmg;
    sfx('hit');
    if (target.hull <= 0 && target.sinkT === 0) {
      target.sinkT = 0.001;
      const reward = ENEMY_TYPES[target.type].reward;
      G.ship.gold += reward;
      G.score += reward * 2;
      G.sunk += 1;
      toast(`${target.name} goes down! +${reward} gold`);
      sfx('sink');
    }
  } else {
    target.hull -= dmg;
    target.shake = 1;
    sfx('hit');
    if (target.hull <= 0) {
      G.mode = 'over';
      sfx('sink');
    }
  }
}

function resetGame() {
  const keep = G.view;
  Object.assign(G, {
    mode: 'play', t: 0, ship: makeShip(), wind: makeWind(),
    ars: makeArsenal(), enemies: [], score: 0, sunk: 0,
    docked: null, spawnT: 8, toast: '', toastT: 0,
    camera: { x: 1150, y: 1050 },
  });
  G.view = keep;
  G.enemies.push(spawnOnHorizon(G.ship, 'sloop'));
}

function startSailing() {
  initAudio();
  if (G.mode === 'title') { G.mode = 'play'; G.enemies.push(spawnOnHorizon(G.ship, 'sloop')); }
}

function step(dt) {
  G.t += dt;
  const s = G.ship;
  if (G.mode === 'title') {
    // The chart breathes behind the title: slow drift, no play.
    G.camera.x = s.x; G.camera.y = s.y;
    updateWind(G.wind, dt, G.t);
    if (pressed(input, 'Enter') || consumeClick(input)) startSailing();
    return;
  }
  if (G.mode === 'over' || G.mode === 'win') {
    if (pressed(input, 'KeyR') || consumeClick(input)) resetGame();
    return;
  }
  if (pressed(input, 'KeyP')) { G.mode = G.mode === 'play' ? 'paused' : 'play'; return; }
  if (G.mode === 'paused') return;
  if (G.mode === 'port') {
    if (pressed(input, 'KeyE') || pressed(input, 'Escape')) { G.mode = 'play'; G.docked = null; return; }
    if (consumeClick(input)) {
      const { rects } = portPanelRects(G);
      for (const r of rects) {
        if (input.mouseX >= r.x && input.mouseX <= r.x + r.w && input.mouseY >= r.y && input.mouseY <= r.y + r.h) {
          const a = r.action;
          let res = null;
          if (a.type === 'buy') res = buy(s, G.docked, a.good, a.qty);
          else if (a.type === 'sell') res = sell(s, G.docked, a.good, a.qty);
          else if (a.type === 'hire') res = hireCrew(s, a.n);
          else if (a.type === 'cannon') res = buyCannon(s);
          else if (a.type === 'repair') res = repairHull(s);
          else if (a.type === 'leave') { G.mode = 'play'; G.docked = null; return; }
          if (res) { toast(res.msg); if (res.ok) sfx('coin'); }
          break;
        }
      }
    }
    return;
  }

  // --- play ---
  updateWind(G.wind, dt, G.t);
  updateShip(s, G.wind, dt, input);
  setWindAudio(windNow(G.wind), Math.abs(s.speed));
  if (Math.random() < dt * 0.15) sfx('creak');

  // Docking.
  const { port, dist } = nearestPort(s.x, s.y);
  if (dist < PORT_DOCK_RADIUS && Math.abs(s.speed) < 25 && pressed(input, 'KeyE')) {
    G.docked = port; G.mode = 'port'; s.speed = 0; sfx('coin');
  }

  // Firing: click or Space, from the broadside the mouse is on.
  if ((consumeClick(input) || pressed(input, 'Space')) && s.fireCd <= 0) {
    const aim = { x: input.mouseX + (G.camera.x - G.view.w / 2), y: input.mouseY + (G.camera.y - G.view.h / 2) };
    if (fireBroadside(G.ars, s, aim, s.cannons)) sfx('cannon');
  }

  // Enemies: spawn over the horizon, keep 1–3 abroad.
  G.spawnT -= dt;
  if (G.spawnT <= 0 && G.enemies.filter((e) => !e.dead && e.sinkT === 0).length < 3) {
    const types = ['sloop', 'sloop', 'brig', 'galleon'];
    G.enemies.push(spawnOnHorizon(s, types[Math.floor(Math.random() * types.length)]));
    G.spawnT = 14 + Math.random() * 10;
  }
  for (const e of G.enemies) updateEnemy(e, s, dt, (en, pl, ty) => { enemyFire(G.ars, en, pl, ty); sfx('cannon'); });
  G.enemies = G.enemies.filter((e) => !e.dead);

  updateArsenal(G.ars, s, G.enemies, dt, onHit);

  // Camera follows the ship, eased.
  G.camera.x += (s.x - G.camera.x) * Math.min(1, dt * 3);
  G.camera.y += (s.y - G.camera.y) * Math.min(1, dt * 3);

  // Score trickles with distance sailed; the gold goal is the win.
  G.score += Math.abs(s.speed) * dt * 0.02;
  if (s.gold >= G.goldGoal && G.mode === 'play') { G.mode = 'win'; sfx('coin'); }
  if (G.toastT > 0) G.toastT -= dt;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  drawWorld(ctx, G, G.t);
  if (G.mode === 'title') drawTitle(ctx, G);
  else if (G.mode === 'port') { drawHUD(ctx, G); drawPortPanel(ctx, G); }
  else if (G.mode === 'over') { drawHUD(ctx, G); drawEnd(ctx, G, false); }
  else if (G.mode === 'win') { drawHUD(ctx, G); drawEnd(ctx, G, true); }
  else if (G.mode === 'paused') {
    drawHUD(ctx, G);
    ctx.fillStyle = 'rgba(6,20,22,0.6)'; ctx.fillRect(0, 0, G.view.w, G.view.h);
    ctx.fillStyle = '#f2e3c2'; ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('BECALMED — PAUSED', G.view.w / 2, G.view.h / 2);
    ctx.textAlign = 'left';
  } else drawHUD(ctx, G);
  document.getElementById('status').textContent =
    `Golden Wake: ${Math.floor(G.ship.gold)} gold, hull ${Math.ceil(G.ship.hull)}, ${G.enemies.length} enemy sails, mode ${G.mode}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- screenshot staging -------------------------------------------------------
// window.__stage(n) puts the game in the exact state a screenshot needs.
// The shots are real renders of the running game, staged, never edited.
// NOTE: resetGame() replaces G.ship, so every stage re-reads G.ship afterwards.
window.__stage = function (n) {
  initAudio();
  if (n === 1) {
    G.mode = 'title';
    const s = G.ship;
    s.x = 1150; s.y = 1050; s.angle = -Math.PI / 2; s.sail = 1; s.speed = 0;
    // Ship sits low on the screen, clear of the title and controls.
    G.camera.x = s.x - 100; G.camera.y = s.y - 320;
    G.enemies = [spawnEnemy(1420, 760, 'brig')];
  } else if (n === 2) {
    resetGame();
    const s = G.ship;
    // Open water east of Heron Shoal — never stage the ship on an island.
    s.x = 2000; s.y = 1200; s.angle = -0.9; s.sail = 1; s.speed = 95;
    G.wind.from = Math.PI * 0.75; G.wind.strength = 0.8;
    G.camera.x = s.x; G.camera.y = s.y;
    G.enemies = [spawnEnemy(2350, 950, 'sloop'), spawnEnemy(1650, 1550, 'brig')];
    s.gold = 214; G.score = 312; G.sunk = 1;
    // Aim abeam to starboard so the gold arc is drawn on the water.
    input.mouseX = 900; input.mouseY = 400;
  } else if (n === 3) {
    resetGame();
    const s = G.ship;
    s.x = 2000; s.y = 1200; s.angle = -0.4; s.sail = 1; s.speed = 80;
    G.wind.from = Math.PI * 0.6; G.wind.strength = 0.9;
    G.camera.x = s.x; G.camera.y = s.y;
    // Foe dead abeam to port, so the broadside arc points straight at her.
    const foe = spawnEnemy(2128, 1503, 'brig');
    foe.angle = Math.PI * 0.9;
    G.enemies = [foe];
    // Aim the broadside at the enemy so the gold arc is drawn on the water.
    input.mouseX = foe.x - (G.camera.x - G.view.w / 2);
    input.mouseY = foe.y - (G.camera.y - G.view.h / 2);
    s.gold = 342; G.score = 518; G.sunk = 2;
    G.ars.balls.push({ x: 2060, y: 1360, vx: 300, vy: 380, from: 'player', life: 0.5, max: 0.85 });
  } else if (n === 4) {
    resetGame();
    const s = G.ship;
    s.x = 620; s.y = 830; s.speed = 0; s.angle = Math.PI / 2;
    G.camera.x = s.x; G.camera.y = s.y;
    G.docked = PORTS[0]; G.mode = 'port';
    s.gold = 486; G.score = 640; G.sunk = 1;
    s.cargo = { Rum: 8, Sugar: 12, Spice: 3, Silk: 2, Powder: 5 };
    G.enemies = [];
  }
  return G.mode;
};
window.__game = G;
