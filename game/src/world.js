// The world: terrain, gatherable resources, placed structures, weather and
// the day/night clock. Nothing here draws anything; render.js reads it.
import { WORLD, DAY_LENGTH, PHASES } from './config.js';
import { mulberry32, randRange, randInt, clamp, distance } from './random.js';

const POND = { x: 1850, y: 1150, rx: 260, ry: 150 };

function scatter(rng, count, margin, avoidPond) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = randRange(rng, margin, WORLD.width - margin);
    const y = randRange(rng, margin, WORLD.height - margin);
    if (avoidPond) {
      const dx = (x - POND.x) / (POND.rx + 40);
      const dy = (y - POND.y) / (POND.ry + 40);
      if (dx * dx + dy * dy < 1) continue;
    }
    if (spots.some((s) => distance(s.x, s.y, x, y) < 46)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const trees = scatter(rng, 46, 90, true).map((s) => ({
    kind: 'tree', x: s.x, y: s.y, wood: randInt(rng, 3, 4), maxWood: 4,
    size: randRange(rng, 0.85, 1.25), shake: 0, phase: rng() * Math.PI * 2,
  }));
  const rocks = scatter(rng, 26, 90, true).map((s) => ({
    kind: 'rock', x: s.x, y: s.y, stone: randInt(rng, 3, 4), maxStone: 4,
    size: randRange(rng, 0.8, 1.3), shake: 0, phase: rng() * Math.PI * 2,
  }));
  const bushes = scatter(rng, 20, 90, true).map((s) => ({
    kind: 'bush', x: s.x, y: s.y, berries: randInt(rng, 2, 3), maxBerries: 3,
    regrow: 0, phase: rng() * Math.PI * 2,
  }));
  const tufts = scatter(rng, 26, 90, true).map((s) => ({
    kind: 'tuft', x: s.x, y: s.y, fiber: 2, maxFiber: 2,
    regrow: 0, phase: rng() * Math.PI * 2,
  }));
  const flowers = scatter(rng, 90, 60, true).map((s) => ({
    x: s.x, y: s.y, color: ['#e8a0b4', '#f2d06b', '#b48ae0', '#f2f2f2'][randInt(rng, 0, 3)],
  }));
  const grassTufts = scatter(rng, 160, 40, false).map((s) => ({ x: s.x, y: s.y, seed: rng() * 10 }));
  return {
    seed,
    pond: POND,
    trees, rocks, bushes, tufts, flowers, grassTufts,
    structures: [],
    drops: [],
    weather: { kind: 'clear', t: 0, duration: 42, rainDrops: [] },
    spawn: { x: 480, y: 620 },
  };
}

/** Phase of the day for a clock value, with the light level 0..1. */
export function timeOfDay(clock) {
  const t = ((clock % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  for (const p of PHASES) {
    if (t >= p.from && t < p.to) return { name: p.name, light: p.light, t };
  }
  return { name: 'night', light: 0.22, t };
}

export function isNight(clock) {
  return timeOfDay(clock).name === 'night';
}

export function isRaining(world) {
  return world.weather.kind === 'rain';
}

/** Roll the weather forward; rain and fog come and go on their own. */
export function updateWeather(world, rng, dt) {
  const w = world.weather;
  w.t += dt;
  if (w.kind === 'rain') {
    if (w.rainDrops.length < 90) {
      for (let i = 0; i < 4; i += 1) {
        w.rainDrops.push({ x: rng() * 1280, y: rng() * -40, speed: randRange(rng, 700, 950) });
      }
    }
    for (const d of w.rainDrops) {
      d.y += d.speed * dt;
      d.x -= 160 * dt;
      if (d.y > 760) { d.y = randRange(rng, -60, -10); d.x = randRange(rng, 0, 1400); }
    }
    if (w.t > w.duration) { w.kind = 'clear'; w.t = 0; w.duration = randRange(rng, 30, 60); w.rainDrops = []; }
  } else if (w.kind === 'fog') {
    if (w.t > w.duration) { w.kind = 'clear'; w.t = 0; w.duration = randRange(rng, 25, 50); }
  } else if (w.t > w.duration) {
    w.kind = rng() < 0.55 ? 'rain' : 'fog';
    w.t = 0;
    w.duration = randRange(rng, 14, 26);
  }
}

/** Berry bushes and fiber tufts grow back over time. */
export function regrowResources(world, dt) {
  for (const b of world.bushes) {
    if (b.berries < b.maxBerries) {
      b.regrow += dt;
      if (b.regrow > 25) { b.berries += 1; b.regrow = 0; }
    }
  }
  for (const t of world.tufts) {
    if (t.fiber < t.maxFiber) {
      t.regrow += dt;
      if (t.regrow > 30) { t.fiber += 1; t.regrow = 0; }
    }
  }
  for (const node of [...world.trees, ...world.rocks]) {
    if (node.shake > 0) node.shake = Math.max(0, node.shake - dt * 3);
  }
}

/** The nearest node of a kind within maxDist of a point, or null. */
export function nearestNode(world, kind, x, y, maxDist) {
  const list = kind === 'tree' ? world.trees : kind === 'rock' ? world.rocks
    : kind === 'bush' ? world.bushes : world.tufts;
  let best = null;
  let bestDist = maxDist;
  for (const node of list) {
    const remaining = kind === 'tree' ? node.wood : kind === 'rock' ? node.stone
      : kind === 'bush' ? node.berries : node.fiber;
    if (remaining <= 0) continue;
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

/** Is a point in the pond's water? */
export function inPond(world, x, y) {
  const pond = world.pond;
  if (!pond) return false;
  const dx = (x - pond.x) / (pond.rx - 12);
  const dy = (y - pond.y) / (pond.ry - 8);
  return dx * dx + dy * dy < 1;
}

/** Is a point blocked by a wall, the pond, or the world border? */
export function blockedBy(world, x, y, radius) {
  if (x < 30 + radius || y < 30 + radius || x > WORLD.width - 30 - radius || y > WORLD.height - 30 - radius) return true;
  if (inPond(world, x, y)) return true;
  for (const s of world.structures) {
    if (s.kind === 'wall' && distance(x, y, s.x, s.y) < 34 + radius) return true;
  }
  return false;
}

/** The nearest lit campfire to a point, within radius, or null. */
export function nearestCampfire(world, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = distance(x, y, s.x, s.y);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return best;
}

/** The nearest shelter to a point, within radius, or null. */
export function nearestShelter(world, x, y, radius) {
  for (const s of world.structures) {
    if (s.kind === 'shelter' && distance(x, y, s.x, s.y) < radius) return s;
  }
  return null;
}

export function clampToWorld(x, y, radius) {
  return {
    x: clamp(x, 30 + radius, WORLD.width - 30 - radius),
    y: clamp(y, 30 + radius, WORLD.height - 30 - radius),
  };
}
