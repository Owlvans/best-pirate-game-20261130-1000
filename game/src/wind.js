// wind.js — the wind: direction, strength, slow veering, and how a point of sail
// turns wind into speed. One clear job: say where the wind blows and what it is worth.

export function makeWind() {
  return {
    from: Math.PI * 0.25, // wind blows FROM this bearing (radians, 0 = east)
    strength: 0.7,        // 0.2 (light airs) .. 1 (fresh gale)
    gust: 0,
    gustT: 0,
  };
}

// The wind veers slowly and gusts; called once a second from the main loop.
export function updateWind(wind, dt, t) {
  wind.from += Math.sin(t * 0.021) * 0.00012 * dt * 60 * 0.016;
  wind.gustT -= dt;
  if (wind.gustT <= 0) {
    wind.gust = (Math.random() - 0.5) * 0.25;
    wind.gustT = 4 + Math.random() * 6;
    wind.strength = Math.max(0.25, Math.min(1, wind.strength + (Math.random() - 0.5) * 0.12));
  }
}

// Effective strength right now, gusts included.
export function windNow(wind) {
  return Math.max(0.15, Math.min(1.1, wind.strength + wind.gust));
}

// Point of sail factor: 0 = dead into the wind (in irons), 1 = a beam reach.
// heading and wind.from are bearings in radians. Returns 0..1.
export function sailFactor(heading, windFrom) {
  let a = Math.abs(normAngle(heading - windFrom)); // 0 = wind dead ahead, PI = wind dead astern
  if (a < 0.5) return 0.04 + 0.10 * (a / 0.5);              // in irons: barely steerage way
  if (a < 1.1) return 0.14 + 0.42 * ((a - 0.5) / 0.6);     // close hauled: slow
  if (a < 2.0) return 0.56 + 0.44 * ((a - 1.1) / 0.9);     // beam reach: fastest
  return 1.0 - 0.18 * ((a - 2.0) / (Math.PI - 2.0));       // running: fast, a touch less
}

export function pointOfSailName(heading, windFrom) {
  const a = Math.abs(normAngle(heading - windFrom));
  if (a < 0.5) return 'In irons';
  if (a < 1.1) return 'Close hauled';
  if (a < 2.0) return 'Beam reach';
  return 'Running';
}

export function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Compass point name for a bearing (0 = east, clockwise in screen space).
export function compassName(bearing) {
  const names = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];
  const i = Math.round(((-bearing) / (Math.PI * 2)) * 16) % 16;
  return names[(i + 16) % 16];
}
