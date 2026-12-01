// The survivor: movement, gathering, fighting, eating, and the three
// needs — health, hunger and warmth — that the world wears down.
import { PLAYER, STATS, WEAPON, YIELD, FOOD } from './config.js';
import { clamp, distance, angleTo } from './random.js';
import { nearestNode, nearestCampfire, nearestShelter, isNight, isRaining, clampToWorld, blockedBy } from './world.js';
import { damageCreature } from './creatures.js';

export function createPlayer(x, y) {
  return {
    x, y, dir: -Math.PI / 2,
    health: STATS.healthMax, hunger: STATS.hungerMax, warmth: STATS.warmthMax,
    invuln: 0, swingT: 0, swingHitDone: false,
    tools: { axe: false, spear: false, torch: false },
    gatherKind: null, gatherNode: null, gatherProgress: 0, gatherNeed: 1,
    moving: false, running: false,
  };
}

function weaponOf(player) {
  if (player.tools.spear) return { ...WEAPON.spear, name: 'spear' };
  if (player.tools.axe) return { ...WEAPON.axe, name: 'axe' };
  return { ...WEAPON.hands, name: 'hands' };
}

export function hurtPlayer(state, damage, cause) {
  const p = state.player;
  if (p.invuln > 0 || state.screen !== 'play') return;
  p.health -= damage;
  p.invuln = PLAYER.invulnerable;
  state.audio.hurt();
  state.addMessage(`-${damage} health — ${cause}.`);
  if (p.health <= 0) {
    p.health = 0;
    state.screen = 'over';
    state.overCause = cause;
    state.audio.die();
  }
}

function healPlayer(state, amount) {
  state.player.health = clamp(state.player.health + amount, 0, STATS.healthMax);
}

/** Eat from the pack: 1 berry, 2 cooked meat, 3 raw meat, 4 bandage. */
export function useSlot(state, slot) {
  const p = state.player;
  if (state.screen !== 'play') return;
  if (slot === 1 && state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = clamp(p.hunger + FOOD.berry.hunger, 0, STATS.hungerMax);
    state.audio.eat();
    state.addMessage('Ate berries. +16 hunger.');
  } else if (slot === 2 && state.inv.cooked > 0) {
    state.inv.cooked -= 1;
    p.hunger = clamp(p.hunger + FOOD.cooked.hunger, 0, STATS.hungerMax);
    healPlayer(state, FOOD.cooked.health);
    state.audio.eat();
    state.addMessage('Ate cooked meat. +42 hunger.');
  } else if (slot === 3 && state.inv.meat > 0) {
    state.inv.meat -= 1;
    p.hunger = clamp(p.hunger + FOOD.meat.hunger, 0, STATS.hungerMax);
    healPlayer(state, FOOD.meat.health);
    state.audio.eat();
    state.addMessage('Ate raw meat… -5 health. Cook it next time.');
  } else if (slot === 4 && state.inv.bandage > 0) {
    state.inv.bandage -= 1;
    healPlayer(state, 30);
    state.audio.eat();
    state.addMessage('Bandaged up. +30 health.');
  }
}

/** Swing the equipped tool: hits the nearest creature in the arc, or works
 *  the nearest gatherable node in reach. */
export function swingTool(state) {
  const p = state.player;
  if (p.swingT > 0 || state.screen !== 'play') return;
  p.swingT = PLAYER.swingTime;
  p.swingHitDone = false;
  state.audio.swing();
  const weapon = weaponOf(p);
  // A creature in front takes the hit.
  let best = null;
  let bestDist = weapon.range;
  for (const c of state.creatures) {
    const d = distance(p.x, p.y, c.x, c.y);
    if (d > bestDist) continue;
    const a = angleTo(p.x, p.y, c.x, c.y);
    let diff = Math.abs(a - p.dir);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < PLAYER.swingArc) { best = c; bestDist = d; }
  }
  if (best) {
    const died = damageCreature(state, best, weapon.damage, p.x, p.y);
    state.audio.hit();
    if (died) state.addMessage(`The ${best.kind} is down.`);
    return;
  }
  // Otherwise work the nearest node in reach.
  const kinds = ['tree', 'rock', 'bush', 'tuft'];
  let node = null;
  let nodeKind = null;
  let nodeDist = PLAYER.reach;
  for (const kind of kinds) {
    const n = nearestNode(state.world, kind, p.x, p.y, PLAYER.reach);
    if (n) {
      const d = distance(p.x, p.y, n.x, n.y);
      if (d < nodeDist) { nodeDist = d; node = n; nodeKind = kind; }
    }
  }
  if (node) {
    const hasAxe = p.tools.axe;
    const need = nodeKind === 'tree' ? (hasAxe ? PLAYER.gatherAxe : PLAYER.gatherHands)
      : nodeKind === 'rock' ? (hasAxe ? PLAYER.mineAxe : PLAYER.mineHands) : 1;
    p.gatherKind = nodeKind;
    p.gatherNode = node;
    p.gatherNeed = need;
    p.gatherProgress += 1;
    node.shake = 0.5;
    if (nodeKind === 'tree') state.audio.chop();
    else if (nodeKind === 'rock') state.audio.mine();
    else state.audio.pickup();
    if (p.gatherProgress >= need) {
      p.gatherProgress = 0;
      gatherYield(state, nodeKind, node);
    }
  }
}

function gatherYield(state, kind, node) {
  const p = state.player;
  const hasAxe = p.tools.axe;
  if (kind === 'tree') {
    node.wood -= 1;
    const n = hasAxe ? YIELD.treeWoodAxe : YIELD.treeWood;
    state.inv.wood += n;
    state.stats.gathered += n;
    state.addMessage(`+${n} wood.`);
  } else if (kind === 'rock') {
    node.stone -= 1;
    const n = hasAxe ? YIELD.rockStoneAxe : YIELD.rockStone;
    state.inv.stone += n;
    state.stats.gathered += n;
    state.addMessage(`+${n} stone.`);
  } else if (kind === 'bush') {
    node.berries -= 1;
    state.inv.berry += YIELD.bushBerry;
    state.stats.gathered += YIELD.bushBerry;
    state.addMessage(`+${YIELD.bushBerry} berries.`);
  } else if (kind === 'tuft') {
    node.fiber -= 1;
    state.inv.fiber += YIELD.tuftFiber;
    state.stats.gathered += YIELD.tuftFiber;
    state.addMessage(`+${YIELD.tuftFiber} fiber.`);
  }
  if ((kind === 'tree' && node.wood <= 0) || (kind === 'rock' && node.stone <= 0)) {
    state.addMessage(kind === 'tree' ? 'The tree is spent.' : 'The rock is spent.');
  }
  state.audio.pickup();
}

/** Pick up drops the player walks over. */
function collectDrops(state) {
  const p = state.player;
  for (const d of state.world.drops) {
    if (distance(p.x, p.y, d.x, d.y) < 34) {
      state.inv[d.kind] = (state.inv[d.kind] || 0) + d.n;
      state.addMessage(`+${d.n} ${d.kind}.`);
      state.audio.pickup();
      d.taken = true;
    }
  }
  state.world.drops = state.world.drops.filter((d) => !d.taken);
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  p.invuln = Math.max(0, p.invuln - dt);
  p.swingT = Math.max(0, p.swingT - dt);

  // Aim at the mouse; move with WASD or arrows; Shift runs, and hunger pays.
  const aim = input.mouseWorld;
  if (aim) p.dir = angleTo(p.x, p.y, aim.x, aim.y);
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  p.running = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && (mx !== 0 || my !== 0);
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    const speed = p.running ? PLAYER.runSpeed : PLAYER.walkSpeed;
    const nx = p.x + (mx / len) * speed * dt;
    const ny = p.y + (my / len) * speed * dt;
    if (!blockedBy(state.world, nx, p.y, PLAYER.radius)) p.x = nx;
    if (!blockedBy(state.world, p.x, ny, PLAYER.radius)) p.y = ny;
    const clamped = clampToWorld(p.x, p.y, PLAYER.radius);
    p.x = clamped.x;
    p.y = clamped.y;
    p.gatherProgress = 0;
  }

  if (input.useTool) swingTool(state);
  collectDrops(state);

  // The needs tick down; fire, food and shelter push back.
  const night = isNight(state.clock);
  const raining = isRaining(state.world);
  const fire = nearestCampfire(state.world, p.x, p.y, 230);
  const shelter = nearestShelter(state.world, p.x, p.y, 200);
  p.hunger = clamp(p.hunger - (p.running ? STATS.hungerRunDrain : STATS.hungerDrain) * dt, 0, STATS.hungerMax);
  if (night || raining) {
    const drain = (night ? STATS.warmthNightDrain : 0) + (raining ? STATS.warmthRainDrain : 0);
    p.warmth = clamp(p.warmth - drain * dt, 0, STATS.warmthMax);
  } else {
    p.warmth = clamp(p.warmth + 6 * dt, 0, STATS.warmthMax);
  }
  if (fire) p.warmth = clamp(p.warmth + STATS.warmthFireGain * dt, 0, STATS.warmthMax);
  else if (p.tools.torch) p.warmth = clamp(p.warmth + STATS.warmthTorchGain * dt, 0, STATS.warmthMax);
  if (p.hunger <= 0) p.health -= STATS.healthStarveDrain * dt;
  if (p.warmth <= 0) p.health -= STATS.healthFreezeDrain * dt;
  if (p.hunger > 40 && p.warmth > 25 && p.health > 0 && p.health < STATS.healthMax) {
    p.health = clamp(p.health + STATS.healthRegen * dt, 0, STATS.healthMax);
  }
  if (shelter && p.hunger > 20) p.health = clamp(p.health + 3.5 * dt, 0, STATS.healthMax);
  if (p.health <= 0) {
    p.health = 0;
    state.screen = 'over';
    state.overCause = p.hunger <= 0 ? 'starved' : p.warmth <= 0 ? 'froze in the cold' : 'worn down';
    state.audio.die();
  }
}
