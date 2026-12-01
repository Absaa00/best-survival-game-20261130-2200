// Emberfall — deterministic randomness.
// mulberry32 is a tiny seeded generator: the same seed always grows the
// same island, so a screenshot staged with ?shot=...&seed=7 renders the
// exact same world every time, while a fresh play still gets a new island.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Value-noise on a coarse grid, smoothed: rolling green hills of terrain
// without any library. Returns 0..1 for tile (x, y).
export function makeNoise(seed) {
  const rand = mulberry32(seed);
  const grid = 12;
  const values = [];
  for (let i = 0; i < (grid + 1) * (grid + 1); i++) values.push(rand());
  const at = (gx, gy) => values[((gy % (grid + 1)) + grid + 1) % (grid + 1) * (grid + 1) + ((gx % (grid + 1)) + grid + 1) % (grid + 1)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    const fx = (x / 46) * grid;
    const fy = (y / 46) * grid;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
  };
}
