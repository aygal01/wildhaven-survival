// The screenshot scenes behind ?shot=day|night|craft|storm. Each one plays
// the real rules forward from a fresh world — gathering, crafting and
// building through the game's own functions — so the frame is what a real
// game looks like, and the same seed always gives the same frame.
import { STEP, DAY_LENGTH } from './config.js';
import { nearestNode, timeOfDay } from './world.js';
import { createCreature } from './creatures.js';
import { craftRecipe } from './crafting.js';
import { swingTool } from './player.js';
import { stepGame } from './main.js';

/** Move the player beside a node and swing until it is spent. */
function workNode(state, kind, times) {
  for (let i = 0; i < times; i += 1) {
    const node = nearestNode(state.world, kind, state.player.x, state.player.y, 2400);
    if (!node) return;
    state.player.x = node.x + 60;
    state.player.y = node.y + 20;
    state.player.dir = Math.atan2(node.y - state.player.y, node.x - state.player.x);
    let guard = 0;
    while (guard < 1200) {
      guard += 1;
      const input = { keys: new Set(), mouse: { x: 640, y: 360, down: false, clicked: false }, mouseWorld: { x: node.x, y: node.y }, useTool: true, wheel: 0 };
      stepGame(state, input, STEP);
      const left = kind === 'tree' ? node.wood : kind === 'rock' ? node.stone
        : kind === 'bush' ? node.berries : node.fiber;
      if (left <= 0) break;
    }
  }
}

function idle(state, seconds) {
  const input = { keys: new Set(), mouse: { x: 900, y: 300, down: false, clicked: false }, mouseWorld: null, useTool: false, wheel: 0 };
  for (let i = 0; i < seconds / STEP; i += 1) stepGame(state, input, STEP);
}

function placeNear(state, kind) {
  craftRecipe(state, kind);
}

/** Craft a structure while facing `angle`, so it lands in that direction. */
function buildFacing(state, kind, angle) {
  state.player.dir = angle;
  craftRecipe(state, kind);
}

/** Set `state` to the named scene and return the screen to draw. */
export function stageShot(name, state) {
  state.screen = 'play';
  if (name === 'day') {
    // Morning of day 1: an axe in hand, wood and stone in the pack, a rabbit
    // grazing and a wolf watching from the trees.
    workNode(state, 'tree', 2);
    workNode(state, 'rock', 1);
    workNode(state, 'bush', 1);
    workNode(state, 'tuft', 1);
    craftRecipe(state, 'axe');
    state.clock = 40;
    state.player.health = 100;
    state.player.hunger = 92;
    state.player.warmth = 100;
    const wolf = state.creatures.find((c) => c.kind === 'wolf');
    if (wolf) { wolf.x = state.player.x + 360; wolf.y = state.player.y - 40; wolf.tx = wolf.x; wolf.ty = wolf.y; wolf.think = 10; }
    const rabbit = state.creatures.find((c) => c.kind === 'rabbit');
    if (rabbit) { rabbit.x = state.player.x - 190; rabbit.y = state.player.y + 90; rabbit.tx = rabbit.x; rabbit.ty = rabbit.y; rabbit.think = 5; }
    idle(state, 1.5);
    return 'play';
  }
  if (name === 'craft') {
    // Dusk: a camp is built — campfire, wall, shelter, snare — the pack is
    // full and the crafting panel is open over the recipes.
    workNode(state, 'tree', 4);
    workNode(state, 'rock', 3);
    workNode(state, 'tuft', 5);
    workNode(state, 'bush', 2);
    craftRecipe(state, 'axe');
    craftRecipe(state, 'torch');
    buildFacing(state, 'campfire', -Math.PI / 2);
    buildFacing(state, 'wall', Math.PI);
    buildFacing(state, 'shelter', 0);
    buildFacing(state, 'snare', Math.PI / 2);
    craftRecipe(state, 'bandage');
    state.clock = 104;
    state.craftOpen = true;
    idle(state, 1);
    return 'play';
  }
  if (name === 'night') {
    // Deep night: the campfire burns, the torch is lit, a wolf closes in and
    // a wraith drifts out of the dark. Health and hunger show the day's cost.
    workNode(state, 'tree', 4);
    workNode(state, 'rock', 3);
    workNode(state, 'tuft', 2);
    craftRecipe(state, 'axe');
    craftRecipe(state, 'torch');
    craftRecipe(state, 'spear');
    craftRecipe(state, 'campfire');
    state.clock = 150;
    const wolf = state.creatures.find((c) => c.kind === 'wolf');
    if (wolf) { wolf.x = state.player.x + 290; wolf.y = state.player.y - 90; wolf.dir = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x); }
    const wraith = createCreature('wraith', state.player.x - 300, state.player.y - 180);
    state.creatures.push(wraith);
    idle(state, 1);
    state.player.health = 68;
    state.player.hunger = 54;
    state.player.warmth = 82;
    return 'play';
  }
  if (name === 'storm') {
    // Rain at dusk, by the fire: meat roasting, shelter behind, warmth
    // falling and the player eating berries to hold on.
    workNode(state, 'tree', 4);
    workNode(state, 'rock', 3);
    workNode(state, 'tuft', 3);
    workNode(state, 'bush', 2);
    craftRecipe(state, 'axe');
    craftRecipe(state, 'torch');
    buildFacing(state, 'campfire', -Math.PI / 2);
    buildFacing(state, 'shelter', 0);
    state.world.weather = { kind: 'rain', t: 0, duration: 40, rainDrops: [] };
    state.clock = 112;
    const rabbit = state.creatures.find((c) => c.kind === 'rabbit');
    if (rabbit) { rabbit.x = state.player.x + 230; rabbit.y = state.player.y - 60; }
    idle(state, 2);
    state.player.hunger = 38;
    state.player.warmth = 61;
    state.player.health = 84;
    return 'play';
  }
  // Anything else is the day scene.
  return stageShot('day', state);
}
