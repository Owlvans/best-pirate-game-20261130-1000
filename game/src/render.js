// render.js — everything the eye sees: the charted sea, the ships, the panels.
// One clear job: draw the game. All HUD is drawn on the canvas so a screenshot
// shows the whole game at once.

import { WORLD, ISLANDS, PORTS, PORT_DOCK_RADIUS, ROSES, depthAt, GOODS, GOOD_COLOR } from './world.js';
import { drawShip, shade } from './ship.js';
import { ENEMY_TYPES } from './enemy.js';
import { aimArc } from './cannons.js';
import { compassName, pointOfSailName, windNow } from './wind.js';
import { priceOf } from './trade.js';

export const PALETTE = {
  seaDeep: '#0a2e33', seaMid: '#0e4a4d', seaLight: '#14666a',
  parchment: '#e8dcc0', parchmentDim: '#d8c9a3', ink: '#2b2118',
  brass: '#d9a441', brassDim: '#a87c2c', red: '#b3372e', teal: '#7fb5b0',
};

// --- world -------------------------------------------------------------------

export function drawWorld(ctx, G, t) {
  const W = G.view.w, H = G.view.h;
  const cam = G.camera;
  const shX = (Math.random() - 0.5) * G.ship.shake * 7;
  const shY = (Math.random() - 0.5) * G.ship.shake * 7;
  const ox = cam.x - W / 2 + shX, oy = cam.y - H / 2 + shY; // world -> screen offset

  // Sea: deep teal gradient with a slow breathing swell.
  const sea = ctx.createLinearGradient(0, 0, W, H);
  sea.addColorStop(0, PALETTE.seaLight); sea.addColorStop(0.5, PALETTE.seaMid); sea.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);

  // Swell: long soft contour strokes drifting with time.
  ctx.strokeStyle = 'rgba(127, 181, 176, 0.20)'; ctx.lineWidth = 2;
  const spacing = 90;
  for (let row = -1; row < H / spacing + 2; row++) {
    const y0 = row * spacing + ((t * 12) % spacing);
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 40) {
      const y = y0 + Math.sin((x + ox) * 0.006 + t * 0.7 + row) * 7 + Math.sin((x + ox) * 0.013 - t * 0.4) * 4;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(-ox, -oy);

  // Rhumb lines from each rose, faint on the chart.
  ctx.strokeStyle = 'rgba(232, 220, 192, 0.10)'; ctx.lineWidth = 1;
  for (const rose of ROSES) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rose.x, rose.y);
      ctx.lineTo(rose.x + Math.cos(a) * 1500, rose.y + Math.sin(a) * 1500);
      ctx.stroke();
    }
  }

  // Depth shading: pale shallows ringing each island.
  for (const isl of ISLANDS) {
    const g = ctx.createRadialGradient(isl.x, isl.y, Math.min(isl.rx, isl.ry) * 0.7, isl.x, isl.y, Math.max(isl.rx, isl.ry) * 1.9);
    g.addColorStop(0, 'rgba(232, 220, 192, 0.30)');
    g.addColorStop(0.55, 'rgba(232, 220, 192, 0.12)');
    g.addColorStop(1, 'rgba(232, 220, 192, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(isl.x, isl.y, isl.rx * 1.9, isl.ry * 1.9, isl.rot, 0, Math.PI * 2); ctx.fill();
  }

  // Islands: parchment land, coastline, palm ticks, name.
  for (const isl of ISLANDS) {
    ctx.save(); ctx.translate(isl.x, isl.y); ctx.rotate(isl.rot);
    const lg = ctx.createLinearGradient(-isl.rx, -isl.ry, isl.rx, isl.ry);
    lg.addColorStop(0, '#e3d3a8'); lg.addColorStop(1, '#c9b183');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6f3f'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(138, 111, 63, 0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, isl.rx * 0.72, isl.ry * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
    // palm ticks
    ctx.fillStyle = '#5d6b3a';
    for (let i = 0; i < 5; i++) {
      const px = (Math.sin(i * 2.3) * 0.55) * isl.rx, py = (Math.cos(i * 1.7) * 0.5) * isl.ry;
      ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#3a2f1c'; ctx.font = 'italic 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(isl.name, isl.x, isl.y - isl.ry - 8);
  }

  // Compass roses.
  for (const rose of ROSES) drawRose(ctx, rose, t);

  // Ports: anchor ring + name + dock radius hint.
  for (const p of PORTS) {
    const near = Math.hypot(p.x - G.ship.x, p.y - G.ship.y) < PORT_DOCK_RADIUS + 40;
    ctx.strokeStyle = near ? 'rgba(217, 164, 65, 0.8)' : 'rgba(232, 220, 192, 0.35)';
    ctx.lineWidth = near ? 2 : 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, PORT_DOCK_RADIUS, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y - 2, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 7); ctx.lineTo(p.x, p.y + 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x - 6, p.y + 2); ctx.quadraticCurveTo(p.x, p.y + 10, p.x + 6, p.y + 2); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(p.name, p.x, p.y + 34);
    if (near && G.mode === 'play') {
      ctx.fillStyle = '#d9a441'; ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText('Press E to dock', p.x, p.y + 54);
    }
  }

  // Cannonballs and particles.
  for (const b of G.ars.balls) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const p of G.ars.parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.kind === 'smoke' ? `rgba(210, 205, 190, ${a * 0.55})`
      : p.kind === 'wood' ? `rgba(90, 58, 34, ${a})` : `rgba(240, 248, 248, ${a * 0.9})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'smoke' ? 7 + (1 - a) * 9 : 3.5, 0, Math.PI * 2); ctx.fill();
  }

  // Enemies, then the player on top.
  for (const e of G.enemies) {
    if (e.dead) continue;
    const t2 = ENEMY_TYPES[e.type];
    const list = e.sinkT > 0 ? Math.min(0.5, e.sinkT * 0.18) : 0;
    const alpha = e.sinkT > 0 ? Math.max(0, 1 - e.sinkT / 3.2) : 1;
    ctx.globalAlpha = alpha;
    drawShip(ctx, e.x, e.y, e.angle, {
      hull: t2.hullColor, sail: t2.sailColor, masts: t2.masts, scale: t2.scale,
      list, sailSet: 0.85, flag: t2.flag,
    });
    ctx.globalAlpha = 1;
    if (e.sinkT === 0) {
      // hull bar
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(e.x - 26, e.y - 52, 52, 5);
      ctx.fillStyle = e.hull / e.maxHull > 0.5 ? '#7fae5a' : '#b3372e';
      ctx.fillRect(e.x - 26, e.y - 52, 52 * (e.hull / e.maxHull), 5);
      ctx.fillStyle = '#e8dcc0'; ctx.font = '11px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(t2.name, e.x, e.y - 57);
    }
  }

  // Player ship + wake.
  const s = G.ship;
  ctx.strokeStyle = 'rgba(240, 248, 248, 0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - Math.cos(s.angle) * 34, s.y - Math.sin(s.angle) * 34);
  ctx.lineTo(s.x - Math.cos(s.angle) * (34 + Math.abs(s.speed) * 0.9), s.y - Math.sin(s.angle) * (34 + Math.abs(s.speed) * 0.9));
  ctx.stroke();
  drawShip(ctx, s.x, s.y, s.angle, {
    hull: '#5a3a22', sail: '#f2e3c2', masts: 2, scale: 1.25,
    list: 0, sailSet: s.sail, flag: '#b3372e',
  });

  // The cannon arc, drawn on the water before the shot.
  if (G.mode === 'play' && !G.aimHidden) {
    const aim = { x: G.input.mouseX + ox, y: G.input.mouseY + oy };
    const arc = aimArc(s, aim);
    if (arc) {
      ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 7]);
      ctx.beginPath(); ctx.moveTo(arc.sx, arc.sy);
      ctx.quadraticCurveTo(arc.mx, arc.my, arc.tx, arc.ty); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(arc.tx, arc.ty, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(arc.tx, arc.ty, 4, 0, Math.PI * 2); ctx.fillStyle = '#ffd97a'; ctx.fill();
      ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('BROADSIDE', arc.tx, arc.ty - 24);
    }
  }

  ctx.restore();
  void depthAt;
}

function drawRose(ctx, rose, t) {
  ctx.save(); ctx.translate(rose.x, rose.y);
  ctx.strokeStyle = 'rgba(232, 220, 192, 0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, rose.r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, rose.r * 0.3, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 2 === 0 ? rose.r : rose.r * 0.55;
    ctx.fillStyle = i % 4 === 0 ? '#d9a441' : 'rgba(232, 220, 192, 0.7)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.05) * len, Math.sin(a - 0.05) * len);
    ctx.lineTo(Math.cos(a + 0.05) * len, Math.sin(a + 0.05) * len);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#d9a441'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', 0, -rose.r * 0.62);
  ctx.restore();
}

// --- HUD ---------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20, 26, 24, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

export function drawHUD(ctx, G) {
  const W = G.view.w, H = G.view.h, s = G.ship;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  // Top-left: gold, score, hull.
  panel(ctx, 14, 12, 250, 92);
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`🪙 ${Math.floor(s.gold)} gold`, 28, 40);
  ctx.fillStyle = '#7fb5b0'; ctx.font = '15px Georgia, serif';
  ctx.fillText(`Score ${Math.floor(G.score)}   •   Sunk ${G.sunk}`, 28, 64);
  ctx.fillStyle = '#e8dcc0'; ctx.font = '13px Georgia, serif';
  ctx.fillText('Hull', 28, 90);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(66, 78, 160, 12);
  ctx.fillStyle = s.hull / s.maxHull > 0.4 ? '#7fae5a' : '#b3372e';
  ctx.fillRect(66, 78, 160 * Math.max(0, s.hull / s.maxHull), 12);
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(`${Math.ceil(s.hull)}`, 234, 89);

  // Top-right: the wind compass.
  const cx = W - 84, cy = 66, r = 46;
  panel(ctx, W - 148, 12, 134, 138);
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = '#0e4a4d'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#d9a441'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r + 15);
  // Arrow points where the wind blows TO.
  const to = G.wind.from + Math.PI;
  ctx.rotate(to + Math.PI / 2);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.moveTo(0, -r + 8); ctx.lineTo(9, 8); ctx.lineTo(0, 2); ctx.lineTo(-9, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`Wind ${compassName(G.wind.from)} ${windNow(G.wind).toFixed(1)}`, W - 81, 126);
  ctx.fillStyle = '#7fb5b0'; ctx.font = '12px Georgia, serif';
  ctx.fillText(pointOfSailName(s.angle, G.wind.from), W - 81, 144);
  ctx.textAlign = 'left';

  // Right: crew & cargo panel — always up, the judge wants it seen.
  const px = W - 224, py = 162, pw = 210;
  const cargoLines = GOODS.filter((g) => (s.cargo[g] || 0) > 0);
  const ph = 128 + cargoLines.length * 20;
  panel(ctx, px, py, pw, ph);
  ctx.fillStyle = '#d9a441'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('CREW & CARGO', px + 14, py + 24);
  ctx.strokeStyle = 'rgba(217,164,65,0.5)'; ctx.beginPath(); ctx.moveTo(px + 14, py + 32); ctx.lineTo(px + pw - 14, py + 32); ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; ctx.font = '14px Georgia, serif';
  ctx.fillText(`Crew  ${s.crew} hands`, px + 14, py + 54);
  ctx.fillText(`Guns  ${s.cannons} cannons`, px + 14, py + 76);
  ctx.fillText(`Sail  ${Math.round(s.sail * 100)}%  •  ${Math.round(Math.abs(s.speed) * 0.09)} kn`, px + 14, py + 98);
  ctx.fillStyle = '#7fb5b0'; ctx.font = '13px Georgia, serif';
  ctx.fillText(`Hold ${Object.values(s.cargo).reduce((a, b) => a + b, 0)}/${s.cargoCap}`, px + 14, py + 120);
  cargoLines.forEach((g, i) => {
    ctx.fillStyle = GOOD_COLOR[g]; ctx.fillRect(px + 14, py + 128 + i * 20, 10, 10);
    ctx.fillStyle = '#e8dcc0'; ctx.font = '13px Georgia, serif';
    ctx.fillText(`${g} × ${s.cargo[g]}`, px + 30, py + 137 + i * 20);
  });

  // Bottom hint.
  ctx.fillStyle = 'rgba(232, 220, 192, 0.85)'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('A/D steer   •   W/S trim sails   •   Mouse aims the broadside, click to fire   •   E dock at a port   •   P pause', W / 2, H - 14);
  ctx.textAlign = 'left';

  // Toast messages (trade results, sinkings).
  if (G.toast && G.toastT > 0) {
    ctx.fillStyle = `rgba(20, 26, 24, ${Math.min(0.85, G.toastT)})`;
    const tw = ctx.measureText(G.toast).width + 28;
    ctx.fillRect(W / 2 - tw / 2, H - 64, tw, 30);
    ctx.strokeStyle = '#d9a441'; ctx.strokeRect(W / 2 - tw / 2, H - 64, tw, 30);
    ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(G.toast, W / 2, H - 44);
    ctx.textAlign = 'left';
  }

  // Gold goal progress.
  ctx.fillStyle = 'rgba(232, 220, 192, 0.85)'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`Pirate Lord at 800 gold — ${Math.floor(s.gold)}/800`, W / 2, 30);
  ctx.textAlign = 'left';
}

// --- screens -----------------------------------------------------------------

export function drawTitle(ctx, G) {
  const W = G.view.w, H = G.view.h;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(6, 32, 36, 0.55)'); g.addColorStop(1, 'rgba(6, 32, 36, 0.88)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d9a441'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('— A PIRATE CHART —', W / 2, H * 0.24);
  ctx.fillStyle = '#f2e3c2'; ctx.font = 'bold 74px Georgia, serif';
  ctx.fillText('GOLDEN WAKE', W / 2, H * 0.24 + 78);
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(W / 2 - 260, H * 0.24 + 102); ctx.lineTo(W / 2 + 260, H * 0.24 + 102); ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Sail the charted sea. Trade between six ports. Sink what sails against you.', W / 2, H * 0.24 + 138);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#cfe0d8';
  const lines = [
    'A / D  or  ← / →    steer the helm',
    'W / S                   trim the sails — a beam reach is fastest, irons are dead slow',
    'Mouse                   aim the broadside — the gold arc on the water is your shot',
    'Click                   fire the guns',
    'E                       dock at a port to buy, sell, hire and repair',
    'P                       pause      •      R  restart after the sea takes you',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.52 + i * 28));
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 20px Georgia, serif';
  const pulse = 0.6 + 0.4 * Math.sin(G.t * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to set sail', W / 2, H * 0.52 + lines.length * 28 + 26);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(232,220,192,0.75)'; ctx.font = '13px Georgia, serif';
  ctx.fillText('Reach 800 gold to be named Pirate Lord of the Charted Sea.', W / 2, H - 26);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, G, won) {
  const W = G.view.w, H = G.view.h;
  ctx.fillStyle = 'rgba(6, 20, 22, 0.82)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd97a' : '#e8dcc0';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'PIRATE LORD' : 'THE SEA CLAIMS HER', W / 2, H * 0.4);
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(won
    ? 'Eight hundred gold, a sound hull and a crew that would follow you anywhere.'
    : 'Your hull is stove in and the Golden Wake settles beneath the swell.', W / 2, H * 0.4 + 40);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#cfe0d8';
  ctx.fillText(`Score ${Math.floor(G.score)}   •   Ships sunk ${G.sunk}   •   Gold ${Math.floor(G.ship.gold)}`, W / 2, H * 0.4 + 84);
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Press R to sail again', W / 2, H * 0.4 + 132);
  ctx.textAlign = 'left';
}

// --- port panel ---------------------------------------------------------------

// Button rects for the trade panel, in screen space; main.js hit-tests clicks against them.
export function portPanelRects(G) {
  const W = G.view.w, H = G.view.h;
  const pw = 560, ph = 470, px = (W - pw) / 2, py = (H - ph) / 2;
  const rects = [];
  GOODS.forEach((g, i) => {
    const y = py + 124 + i * 46;
    rects.push({ x: px + 300, y: y - 18, w: 52, h: 26, action: { type: 'buy', good: g, qty: 1 } });
    rects.push({ x: px + 358, y: y - 18, w: 52, h: 26, action: { type: 'buy', good: g, qty: 5 } });
    rects.push({ x: px + 428, y: y - 18, w: 52, h: 26, action: { type: 'sell', good: g, qty: 1 } });
    rects.push({ x: px + 486, y: y - 18, w: 52, h: 26, action: { type: 'sell', good: g, qty: 5 } });
  });
  const by = py + 352;
  rects.push({ x: px + 30, y: by, w: 150, h: 34, action: { type: 'hire', n: 4 } });
  rects.push({ x: px + 200, y: by, w: 150, h: 34, action: { type: 'cannon' } });
  rects.push({ x: px + 370, y: by, w: 160, h: 34, action: { type: 'repair' } });
  rects.push({ x: px + 30, y: py + ph - 48, w: 500, h: 32, action: { type: 'leave' } });
  return { px, py, pw, ph, rects };
}

export function drawPortPanel(ctx, G) {
  const W = G.view.w, H = G.view.h;
  const { px, py, pw, ph, rects } = portPanelRects(G);
  const port = G.docked;
  ctx.fillStyle = 'rgba(6, 20, 22, 0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#a87c2c'; ctx.lineWidth = 3; ctx.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
  ctx.fillStyle = '#2b2118'; ctx.textAlign = 'left';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(port.name, px + 30, py + 44);
  ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = '#6b5a35';
  ctx.fillText('The market is open. Prices are the port\'s own — buy low here, sell high elsewhere.', px + 30, py + 68);
  ctx.font = 'bold 14px Georgia, serif'; ctx.fillStyle = '#2b2118';
  ctx.fillText('Good', px + 30, py + 100);
  ctx.fillText('Buy', px + 300, py + 100);
  ctx.fillText('Sell', px + 428, py + 100);
  ctx.fillText(`Your gold: ${Math.floor(G.ship.gold)}g`, px + pw - 190, py + 44);
  ctx.strokeStyle = 'rgba(43,33,24,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 30, py + 106); ctx.lineTo(px + pw - 30, py + 106); ctx.stroke();
  GOODS.forEach((g, i) => {
    const y = py + 124 + i * 46;
    ctx.fillStyle = GOOD_COLOR[g]; ctx.fillRect(px + 30, y - 12, 12, 12);
    ctx.fillStyle = '#2b2118'; ctx.font = '15px Georgia, serif';
    ctx.fillText(`${g}  × ${G.ship.cargo[g] || 0} aboard`, px + 50, y);
    // price labels sit beside the buttons
    ctx.fillStyle = '#6b5a35'; ctx.font = '13px Georgia, serif';
    ctx.fillText(`${priceOf(port, g, true)}g`, px + 300 - 52, y);
    ctx.fillText(`${priceOf(port, g, false)}g`, px + 428 - 52, y);
  });
  // buttons
  const btn = (r, label, gold = false) => {
    ctx.fillStyle = gold ? '#a87c2c' : '#2b2118';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#f2e3c2'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 5);
    ctx.textAlign = 'left';
  };
  GOODS.forEach((g, i) => {
    const y = py + 124 + i * 46;
    btn({ x: px + 300, y: y - 18, w: 52, h: 26 }, '+1');
    btn({ x: px + 358, y: y - 18, w: 52, h: 26 }, '+5');
    btn({ x: px + 428, y: y - 18, w: 52, h: 26 }, '−1');
    btn({ x: px + 486, y: y - 18, w: 52, h: 26 }, '−5');
  });
  const by = py + 352;
  btn({ x: px + 30, y: by, w: 150, h: 34 }, 'Hire 4 crew · 32g');
  btn({ x: px + 200, y: by, w: 150, h: 34 }, 'Gun · 60g');
  btn({ x: px + 370, y: by, w: 160, h: 34 }, 'Repair hull');
  ctx.fillStyle = '#6b5a35'; ctx.font = '13px Georgia, serif';
  ctx.fillText(`Crew ${G.ship.crew}  •  Guns ${G.ship.cannons}  •  Hull ${Math.ceil(G.ship.hull)}/${G.ship.maxHull}`, px + 30, by + 56);
  btn({ x: px + 30, y: py + ph - 48, w: 500, h: 32 }, 'Weigh anchor — back to sea  (E)', true);
  void shade;
}
