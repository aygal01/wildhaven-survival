// The creatures of Wildhaven: rabbits that flee and feed you, wolves that
// hunt at dusk and night, and wraiths — the cold dead — that only walk
// after dark and burn away at dawn.
import { CREATURE, WORLD } from './config.js';
import { randRange, randInt, distance, angleTo, clamp } from './random.js';
import { blockedBy, isNight, inPond } from './world.js';

let nextId = 1;

export function createCreature(kind, x, y) {
  const spec = CREATURE[kind];
  return {
    id: nextId += 1,
    kind, x, y,
    hp: spec.hp, maxHp: spec.hp,
    speed: spec.speed,
    dir: randRange(Math.random, 0, Math.PI * 2),
    state: 'wander',
    tx: x, ty: y,
    think: 0,
    attackCd: 0,
    flash: 0,
    bob: Math.random() * 10,
  };
}

/** A dry-land spawn point near the player, re-rolled out of the pond. */
function spawnNear(state, rng, dist) {
  const player = state.player;
  for (let i = 0; i < 8; i += 1) {
    const a = randRange(rng, 0, Math.PI * 2);
    const x = clamp(player.x + Math.cos(a) * dist, 60, WORLD.width - 60);
    const y = clamp(player.y + Math.sin(a) * dist, 60, WORLD.height - 60);
    if (!inPond(state.world, x, y)) return { x, y };
  }
  return { x: clamp(player.x + dist, 60, WORLD.width - 60), y: player.y };
}

export function spawnInitialCreatures(world, rng) {
  const creatures = [];
  const dry = () => {
    let x = randRange(rng, 300, WORLD.width - 300);
    let y = randRange(rng, 300, WORLD.height - 300);
    let guard = 0;
    while (inPond(world, x, y) && guard < 20) {
      guard += 1;
      x = randRange(rng, 300, WORLD.width - 300);
      y = randRange(rng, 300, WORLD.height - 300);
    }
    return { x, y };
  };
  for (let i = 0; i < 7; i += 1) {
    const p = dry();
    creatures.push(createCreature('rabbit', p.x, p.y));
  }
  for (let i = 0; i < 3; i += 1) {
    const p = dry();
    creatures.push(createCreature('wolf', p.x, p.y));
  }
  return creatures;
}

function wanderTarget(c, rng) {
  c.tx = clamp(c.x + randRange(rng, -260, 260), 60, WORLD.width - 60);
  c.ty = clamp(c.y + randRange(rng, -260, 260), 60, WORLD.height - 60);
  c.think = randRange(rng, 1.5, 4);
}

function moveToward(c, tx, ty, speed, dt, world) {
  const a = angleTo(c.x, c.y, tx, ty);
  const nx = c.x + Math.cos(a) * speed * dt;
  const ny = c.y + Math.sin(a) * speed * dt;
  if (!blockedBy(world, nx, c.y, 14)) c.x = nx;
  if (!blockedBy(world, c.x, ny, 14)) c.y = ny;
  c.dir = a;
}

/** One creature's brain for one step. Returns 'bite' when it lands a hit. */
export function updateCreature(state, c, dt, rng) {
  const player = state.player;
  const spec = CREATURE[c.kind];
  const dPlayer = distance(c.x, c.y, player.x, player.y);
  c.attackCd = Math.max(0, c.attackCd - dt);
  c.flash = Math.max(0, c.flash - dt);
  c.bob += dt * 6;

  if (c.kind === 'rabbit') {
    if (dPlayer < spec.fleeRadius) {
      const a = angleTo(player.x, player.y, c.x, c.y);
      moveToward(c, c.x + Math.cos(a) * 100, c.y + Math.sin(a) * 100, spec.speed, dt, state.world);
    } else {
      c.think -= dt;
      if (c.think <= 0) wanderTarget(c, rng);
      if (distance(c.x, c.y, c.tx, c.ty) > 12) moveToward(c, c.tx, c.ty, spec.speed * 0.45, dt, state.world);
    }
    return null;
  }

  // Wolves and wraiths hunt the player when close — wraiths from much farther.
  if (dPlayer < spec.chaseRadius) {
    c.state = 'chase';
    moveToward(c, player.x, player.y, spec.speed, dt, state.world);
    if (dPlayer < 34 && c.attackCd <= 0) {
      c.attackCd = spec.attackCooldown;
      return { kind: 'bite', damage: spec.damage, from: c };
    }
  } else {
    c.state = 'wander';
    c.think -= dt;
    if (c.think <= 0) wanderTarget(c, rng);
    if (distance(c.x, c.y, c.tx, c.ty) > 12) moveToward(c, c.tx, c.ty, spec.speed * 0.4, dt, state.world);
  }

  // A wraith burns in the dawn light.
  if (c.kind === 'wraith' && !isNight(state.clock)) {
    c.hp -= 14 * dt;
    c.flash = Math.max(c.flash, 0.08);
  }
  return null;
}

/** Spawn the night's wraiths and keep rabbits topped up. */
export function updateSpawns(state, dt, rng) {
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  state.spawnTimer = 6;
  const night = isNight(state.clock);
  const wolves = state.creatures.filter((c) => c.kind === 'wolf').length;
  const wraiths = state.creatures.filter((c) => c.kind === 'wraith').length;
  const rabbits = state.creatures.filter((c) => c.kind === 'rabbit').length;
  const player = state.player;
  if (night) {
    const wantWraiths = Math.min(1 + Math.floor(state.day / 2), 3);
    if (wraiths < wantWraiths) {
      const p = spawnNear(state, rng, 620);
      state.creatures.push(createCreature('wraith', p.x, p.y));
      state.audio.howl();
      state.addMessage('Something cold is moving in the dark…');
    }
    if (wolves < 2 + Math.floor(state.day / 2)) {
      const p = spawnNear(state, rng, 560);
      state.creatures.push(createCreature('wolf', p.x, p.y));
    }
  } else if (rabbits < 6) {
    const p = spawnNear(state, rng, 500);
    state.creatures.push(createCreature('rabbit', p.x, p.y));
  }
}

/** Damage a creature; returns the drops it leaves when it dies. */
export function damageCreature(state, c, damage, kx, ky) {
  c.hp -= damage;
  c.flash = 0.15;
  const spec = CREATURE[c.kind];
  if (c.hp <= 0) {
    state.stats.kills += 1;
    const drops = [];
    if (c.kind === 'rabbit') { drops.push({ kind: 'meat', n: spec.meat }); drops.push({ kind: 'hide', n: spec.hide }); }
    if (c.kind === 'wolf') { drops.push({ kind: 'meat', n: spec.meat }); drops.push({ kind: 'hide', n: spec.hide }); }
    if (c.kind === 'wraith') { drops.push({ kind: 'shard', n: spec.shard }); }
    for (const d of drops) {
      state.world.drops.push({ kind: d.kind, n: d.n, x: c.x + randRange(state.rng, -14, 14), y: c.y + randRange(state.rng, -14, 14), t: 0 });
    }
    state.audio.die();
    state.addMessage(c.kind === 'rabbit' ? 'Rabbit down — meat and hide.' : c.kind === 'wolf' ? 'Wolf down! Meat and hide.' : 'The wraith dissolves into cold shards.');
    return true;
  }
  // A wounded animal bolts away from the blow.
  const a = angleTo(kx, ky, c.x, c.y);
  c.x += Math.cos(a) * 26;
  c.y += Math.sin(a) * 26;
  return false;
}
