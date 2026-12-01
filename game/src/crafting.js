// Crafting and building: every recipe, what it costs, and what it makes.
// Gathering fills the pack; crafting spends it to answer a danger.
import { RECIPES } from './config.js';
import { nearestCampfire } from './world.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

/** Can the player afford this recipe right now (and is a fire near, if it needs one)? */
export function canCraft(state, id) {
  const recipe = recipeById(id);
  if (!recipe) return { ok: false, why: 'No such recipe.' };
  if (recipe.kind === 'tool' && state.player.tools[recipe.id]) return { ok: false, why: 'Already made.' };
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((state.inv[item] || 0) < n) return { ok: false, why: `Need ${n - (state.inv[item] || 0)} more ${item}.` };
  }
  if (recipe.needsFire && !nearestCampfire(state.world, state.player.x, state.player.y, 190)) {
    return { ok: false, why: 'Needs a campfire nearby.' };
  }
  return { ok: true, recipe };
}

/** Spend the cost and apply the recipe. Structures land beside the player. */
export function craftRecipe(state, id) {
  const check = canCraft(state, id);
  if (!check.ok) return check;
  const recipe = check.recipe;
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;

  if (recipe.kind === 'tool') {
    state.player.tools[recipe.id] = true;
    state.addMessage(`${recipe.name} crafted.`);
  } else if (recipe.kind === 'food') {
    state.inv.cooked = (state.inv.cooked || 0) + 1;
    state.addMessage('Meat roasted over the fire.');
  } else if (recipe.kind === 'heal') {
    state.inv.bandage = (state.inv.bandage || 0) + 1;
    state.addMessage('Bandage ready — press 4 to use it.');
  } else if (recipe.kind === 'structure') {
    const placed = placeStructure(state, recipe.id);
    if (!placed) {
      for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] += n;
      return { ok: false, why: 'No room to build here.' };
    }
    state.stats.built += 1;
    state.audio.build();
    state.addMessage(`${recipe.name} built.`);
  }
  state.stats.crafted += 1;
  state.audio.craft();
  return { ok: true, recipe };
}

/** Drop a structure in front of the player, in the direction they face. */
export function placeStructure(state, kind) {
  const p = state.player;
  const a = p.dir;
  const x = p.x + Math.cos(a) * 64;
  const y = p.y + Math.sin(a) * 64;
  const world = state.world;
  if (world.structures.some((s) => Math.hypot(s.x - x, s.y - y) < 60)) return false;
  if (world.pond && Math.hypot((x - world.pond.x) / world.pond.rx, (y - world.pond.y) / world.pond.ry) < 1.1) return false;
  const structure = { kind, x, y, t: 0, hp: kind === 'wall' ? 60 : 999 };
  if (kind === 'campfire') structure.fuel = 999;
  if (kind === 'snare') structure.armed = true;
  world.structures.push(structure);
  return true;
}

/** A snare springs when a rabbit wanders onto it. */
export function updateSnares(state) {
  for (const s of state.world.structures) {
    if (s.kind !== 'snare' || !s.armed) continue;
    for (const c of state.creatures) {
      if (c.kind === 'rabbit' && Math.hypot(c.x - s.x, c.y - s.y) < 46) {
        s.armed = false;
        c.hp = 0;
        state.world.drops.push({ kind: 'meat', n: 2, x: s.x, y: s.y - 10, t: 0 });
        state.world.drops.push({ kind: 'hide', n: 1, x: s.x + 12, y: s.y + 8, t: 0 });
        state.stats.kills += 1;
        state.addMessage('Your snare caught a rabbit!');
        state.audio.pickup();
        break;
      }
    }
  }
}
