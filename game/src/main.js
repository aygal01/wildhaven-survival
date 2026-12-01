// Wildhaven — boot, the fixed-step loop, and the screens. The game state
// lives here; the rules live in the files it imports.
import { VIEW, STEP, DAY_LENGTH, BEST_KEY } from './config.js';
import { createWorld, updateWeather, regrowResources, timeOfDay } from './world.js';
import { createPlayer, updatePlayer, useSlot, hurtPlayer } from './player.js';
import { spawnInitialCreatures, updateCreature, updateSpawns } from './creatures.js';
import { updateSnares, craftRecipe } from './crafting.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawGame, craftPanelRects } from './render.js';
import { mulberry32, hashSeed } from './random.js';
import { stageShot } from './shots.js';

export function createGame(seed) {
  const rng = mulberry32(seed);
  const world = createWorld(seed);
  const player = createPlayer(world.spawn.x, world.spawn.y);
  const state = {
    seed, rng, world, player,
    creatures: spawnInitialCreatures(world, rng),
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, cooked: 0, hide: 0, bandage: 0, shard: 0 },
    screen: 'title',
    clock: 8,
    day: 1,
    elapsed: 0,
    spawnTimer: 6,
    messages: [],
    craftOpen: false,
    stats: { gathered: 0, crafted: 0, built: 0, kills: 0 },
    overCause: '',
    bestDays: 0,
    audio: createAudio(),
    cam: { x: 0, y: 0 },
  };
  try {
    state.bestDays = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    state.bestDays = 0;
  }
  state.addMessage = (text) => {
    state.messages.push({ text, t: state.elapsed });
    if (state.messages.length > 8) state.messages.shift();
  };
  return state;
}

/** One fixed step of the live game. Also drives the screenshot scenes. */
export function stepGame(state, input, dt) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  const prevPhase = timeOfDay(state.clock).name;
  state.clock += dt;
  if (state.clock >= DAY_LENGTH) {
    state.clock -= DAY_LENGTH;
    state.day += 1;
    state.addMessage(`Day ${state.day} — you survived the night.`);
    state.audio.dawn();
  }
  const phase = timeOfDay(state.clock).name;
  if (prevPhase !== 'night' && phase === 'night') {
    state.addMessage('Night falls. The wraiths are out — stay near fire.');
    state.audio.howl();
  }
  // Mouse position in world space, for aiming.
  if (input.mouse) {
    const scaleX = VIEW.width / input.canvasWidth || 1;
    const scaleY = VIEW.height / input.canvasHeight || 1;
    input.mouseWorld = {
      x: state.cam.x + input.mouse.x * scaleX,
      y: state.cam.y + input.mouse.y * scaleY,
    };
  }
  updatePlayer(state, input, dt);
  if (state.screen !== 'play') return;
  updateWeather(state.world, state.rng, dt);
  regrowResources(state.world, dt);
  updateSnares(state);
  updateSpawns(state, dt, state.rng);
  for (let i = state.creatures.length - 1; i >= 0; i -= 1) {
    const c = state.creatures[i];
    const hit = updateCreature(state, c, dt, state.rng);
    if (hit && hit.kind === 'bite') hurtPlayer(state, hit.damage, `a ${c.kind} bite`);
    if (c.hp <= 0) state.creatures.splice(i, 1);
  }
  if (state.screen === 'over') {
    try {
      const best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
      if (state.day > best) window.localStorage.setItem(BEST_KEY, String(state.day));
    } catch {
      // Best score is a nicety; the game plays on without it.
    }
  }
}

function handleClick(state, input) {
  const mx = input.mouse.x;
  const my = input.mouse.y;
  if (state.screen === 'title') {
    state.screen = 'play';
    state.audio.ensure();
    state.addMessage('Gather wood and stone before dark.');
    return;
  }
  if (state.screen === 'over') {
    const fresh = createGame(state.seed + 1);
    Object.assign(state, fresh);
    state.screen = 'play';
    return;
  }
  if (state.screen === 'paused') return;
  if (state.craftOpen) {
    for (const r of craftPanelRects(state)) {
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        const result = craftRecipe(state, r.id);
        if (!result.ok) state.addMessage(result.why);
        return;
      }
    }
  }
  // The Craft button, bottom right.
  if (!state.craftOpen && mx >= VIEW.width - 150 && mx <= VIEW.width - 14 && my >= VIEW.height - 52 && my <= VIEW.height - 14) {
    state.craftOpen = true;
    return;
  }
}

function handleKey(state, code) {
  if (code === 'KeyC' && state.screen === 'play') state.craftOpen = !state.craftOpen;
  if (code === 'KeyP') {
    if (state.screen === 'play') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'play';
  }
  if (code === 'KeyM') state.audio.muted = !state.audio.muted;
  if (state.screen === 'play') {
    if (code === 'Digit1') useSlot(state, 1);
    if (code === 'Digit2') useSlot(state, 2);
    if (code === 'Digit3') useSlot(state, 3);
    if (code === 'Digit4') useSlot(state, 4);
  }
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = hashSeed(params.get('seed') || 'wildhaven-1');
  const state = createGame(seed);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const shot = params.get('shot');

  if (shot) {
    // Screenshot mode: stage the scene, draw one frame, stop. The canvas
    // is sized to the logical view so the capture is exactly 1280x720.
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    stageShot(shot, state);
    state.elapsed = 0.5;
    drawGame(ctx, state);
    document.title = `Wildhaven — ${shot}`;
    return;
  }

  const resize = () => {
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  };
  resize();
  window.addEventListener('resize', resize);

  const input = createInput(canvas, (code) => handleKey(state, code));
  input.canvasWidth = VIEW.width;
  input.canvasHeight = VIEW.height;

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.mouse.clicked) {
      handleClick(state, input);
      input.mouse.clicked = false;
    }
    if (state.screen === 'play') {
      acc += dt;
      while (acc >= STEP) {
        stepGame(state, input, STEP);
        acc -= STEP;
        if (state.screen !== 'play') { acc = 0; break; }
      }
      input.useTool = input.mouse.down && !state.craftOpen;
    } else {
      state.elapsed += dt;
    }
    drawGame(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
