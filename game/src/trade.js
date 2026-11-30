// trade.js — cargo and coin: what a port buys and sells, and what a trade costs.
// One clear job: the market.

import { GOODS, GOOD_BASE } from './world.js';

export function priceOf(port, good, buying) {
  const base = GOOD_BASE[good] * port.mul[good];
  // Buyers pay a little over the board; sellers get a little under it.
  return Math.max(1, Math.round(base * (buying ? 1.06 : 0.92)));
}

// What the port itself stocks (for flavour; the player may always buy, the port always buys).
export function makeStock() {
  const stock = {};
  for (const g of GOODS) stock[g] = 6 + Math.floor(Math.random() * 14);
  return stock;
}

export function cargoUnitsOf(cargo) {
  return Object.values(cargo).reduce((a, b) => a + b, 0);
}

// Buy `qty` of good at this port. Returns {ok, msg}.
export function buy(ship, port, good, qty) {
  const price = priceOf(port, good, true) * qty;
  if (ship.gold < price) return { ok: false, msg: `Need ${price} gold` };
  if (cargoUnitsOf(ship.cargo) + qty > ship.cargoCap) return { ok: false, msg: 'Hold is full' };
  ship.gold -= price;
  ship.cargo[good] = (ship.cargo[good] || 0) + qty;
  return { ok: true, msg: `Bought ${qty} ${good} for ${price}g` };
}

export function sell(ship, port, good, qty) {
  const held = ship.cargo[good] || 0;
  if (held < qty) return { ok: false, msg: `Only ${held} ${good} aboard` };
  const price = priceOf(port, good, false) * qty;
  ship.gold += price;
  ship.cargo[good] = held - qty;
  return { ok: true, msg: `Sold ${qty} ${good} for ${price}g` };
}

// Hiring and guns, bought in port with gold.
export function hireCrew(ship, n) {
  const cost = 8 * n;
  if (ship.gold < cost) return { ok: false, msg: `Need ${cost} gold` };
  ship.gold -= cost; ship.crew += n;
  return { ok: true, msg: `Hired ${n} hands` };
}

export function buyCannon(ship) {
  if (ship.cannons >= 10) return { ok: false, msg: 'No more gunports' };
  if (ship.gold < 60) return { ok: false, msg: 'Need 60 gold' };
  ship.gold -= 60; ship.cannons += 1;
  return { ok: true, msg: 'A new gun is mounted' };
}

export function repairHull(ship) {
  const missing = ship.maxHull - ship.hull;
  if (missing <= 0) return { ok: false, msg: 'Hull is sound' };
  const cost = Math.min(ship.gold, Math.ceil(missing * 0.8));
  const fixed = Math.floor(cost / 0.8);
  ship.gold -= cost; ship.hull = Math.min(ship.maxHull, ship.hull + fixed);
  return { ok: true, msg: `Patched ${fixed} hull for ${cost}g` };
}
