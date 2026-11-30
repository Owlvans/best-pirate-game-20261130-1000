// world.js — the charted sea: size, islands, ports, goods, depth and chart marks.
// Everything here is data about the world; nothing moves. One clear job: say what the sea holds.

export const WORLD = { w: 3600, h: 2600 };

export const GOODS = ['Rum', 'Sugar', 'Spice', 'Silk', 'Powder'];
export const GOOD_BASE = { Rum: 12, Sugar: 9, Spice: 28, Silk: 34, Powder: 22 };
export const GOOD_COLOR = { Rum: '#c98a3d', Sugar: '#e8dcc0', Spice: '#b4552d', Silk: '#7fa8c9', Powder: '#5a5a5a' };

// Islands: charted landmasses the ship must sail around. {x, y, rx, ry, rot, name}
export const ISLANDS = [
  { x: 620,  y: 520,  rx: 260, ry: 170, rot: 0.4,  name: 'Gull Rock' },
  { x: 1850, y: 420,  rx: 200, ry: 140, rot: -0.3, name: 'Mirelle Cay' },
  { x: 3050, y: 700,  rx: 300, ry: 190, rot: 0.2,  name: 'Cask Island' },
  { x: 900,  y: 1750, rx: 320, ry: 200, rot: -0.5, name: 'Brine Atoll' },
  { x: 2400, y: 1950, rx: 240, ry: 160, rot: 0.6,  name: 'Widow Reef' },
  { x: 3250, y: 2050, rx: 180, ry: 120, rot: 0.1,  name: 'Last Light' },
  { x: 1500, y: 1150, rx: 150, ry: 100, rot: 0.9,  name: 'Heron Shoal' },
];

// Ports: where cargo is bought and sold. priceMul sets each port's flavour per good.
export const PORTS = [
  { x: 620,  y: 830,  name: 'Port Brine',   mul: { Rum: 0.85, Sugar: 1.15, Spice: 1.30, Silk: 1.25, Powder: 0.95 } },
  { x: 1850, y: 660,  name: 'Gullhaven',    mul: { Rum: 1.20, Sugar: 0.80, Spice: 1.05, Silk: 1.35, Powder: 1.10 } },
  { x: 2760, y: 700,  name: 'Cask Town',    mul: { Rum: 1.10, Sugar: 1.25, Spice: 0.85, Silk: 1.05, Powder: 0.90 } },
  { x: 900,  y: 1500, name: 'Mirelle Bay',  mul: { Rum: 1.30, Sugar: 1.05, Spice: 1.15, Silk: 0.80, Powder: 1.20 } },
  { x: 2400, y: 1720, name: 'Widow Port',   mul: { Rum: 1.00, Sugar: 1.30, Spice: 1.20, Silk: 1.10, Powder: 0.85 } },
  { x: 3250, y: 1850, name: 'Last Light',   mul: { Rum: 1.15, Sugar: 0.90, Spice: 1.35, Silk: 1.15, Powder: 1.00 } },
];

export const PORT_DOCK_RADIUS = 130;

// Depth shading: 0 (deep) to 1 (shallow) at a point, from island distance.
export function depthAt(x, y) {
  let d = 0;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dy = (y - isl.y) / isl.ry;
    const r = Math.sqrt(dx * dx + dy * dy);
    if (r < 2.2) d = Math.max(d, 1 - Math.max(0, r - 1) / 1.2);
  }
  return Math.min(1, d);
}

// True when the point is on land (inside an island's ellipse, shrunk a little for the beach).
export function onLand(x, y) {
  for (const isl of ISLANDS) {
    const c = Math.cos(-isl.rot), s = Math.sin(-isl.rot);
    const dx = x - isl.x, dy = y - isl.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    if ((lx * lx) / (isl.rx * isl.rx * 0.92) + (ly * ly) / (isl.ry * isl.ry * 0.92) < 1) return isl;
  }
  return null;
}

export function nearestPort(x, y) {
  let best = null, bd = Infinity;
  for (const p of PORTS) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return { port: best, dist: bd };
}

// Rhumb lines for the chart: a star of bearing lines from a few rose centres.
export const ROSES = [
  { x: 1200, y: 900, r: 90 },
  { x: 2600, y: 1300, r: 110 },
  { x: 1700, y: 2100, r: 80 },
];
