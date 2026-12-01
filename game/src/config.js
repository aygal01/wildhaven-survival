// Wildhaven — every tuning number, colour and recipe in one place.
// The playfield is a fixed logical world; the renderer scales a 1280x720
// camera window over it, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds in one full day: dawn, day, dusk, then night. */
export const DAY_LENGTH = 180;
export const PHASES = [
  { name: 'dawn', from: 0, to: 18, light: 0.75 },
  { name: 'day', from: 18, to: 96, light: 1.0 },
  { name: 'dusk', from: 96, to: 122, light: 0.55 },
  { name: 'night', from: 122, to: 180, light: 0.22 },
];

export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  runSpeed: 265,
  reach: 108,
  swingArc: 1.9,
  swingTime: 0.32,
  invulnerable: 1.2,
  gatherHands: 4,
  gatherAxe: 2,
  mineHands: 5,
  mineAxe: 3,
};

export const STATS = {
  healthMax: 100,
  hungerMax: 100,
  warmthMax: 100,
  hungerDrain: 100 / 260,
  hungerRunDrain: 100 / 150,
  warmthNightDrain: 100 / 110,
  warmthRainDrain: 100 / 90,
  warmthFireGain: 26,
  warmthTorchGain: 10,
  healthStarveDrain: 3.2,
  healthFreezeDrain: 4.5,
  healthRegen: 2.2,
};

export const CREATURE = {
  rabbit: { hp: 20, speed: 150, fleeRadius: 170, meat: 2, hide: 1, damage: 0 },
  wolf: { hp: 55, speed: 185, chaseRadius: 330, damage: 12, attackCooldown: 1.1, meat: 2, hide: 2 },
  wraith: { hp: 40, speed: 225, chaseRadius: 520, damage: 18, attackCooldown: 0.9, shard: 2 },
};

export const WEAPON = {
  hands: { damage: 8, range: 84 },
  axe: { damage: 16, range: 96 },
  spear: { damage: 32, range: 132 },
};

export const YIELD = {
  treeWood: 3,
  treeWoodAxe: 5,
  rockStone: 3,
  rockStoneAxe: 4,
  bushBerry: 3,
  tuftFiber: 2,
};

/** Crafting recipes. kind 'tool' | 'food' | 'structure' | 'heal'. */
export const RECIPES = [
  { id: 'axe', name: 'Stone Axe', kind: 'tool', cost: { wood: 3, stone: 2 }, desc: 'Chops and mines 2x faster, a real weapon.' },
  { id: 'torch', name: 'Torch', kind: 'tool', cost: { wood: 2, fiber: 1 }, desc: 'Light and a little warmth through the night.' },
  { id: 'spear', name: 'Spear', kind: 'tool', cost: { wood: 3, stone: 2, fiber: 1 }, desc: 'Long reach, heavy hits. Wolves think twice.' },
  { id: 'campfire', name: 'Campfire', kind: 'structure', cost: { wood: 5, stone: 3 }, desc: 'Warmth, light, and a place to cook meat.' },
  { id: 'wall', name: 'Wooden Wall', kind: 'structure', cost: { wood: 4 }, desc: 'Blocks wolves and wraiths. Build a line of them.' },
  { id: 'shelter', name: 'Shelter', kind: 'structure', cost: { wood: 8, fiber: 4 }, desc: 'Rest beside it: health slowly returns.' },
  { id: 'snare', name: 'Snare', kind: 'structure', cost: { wood: 1, fiber: 2 }, desc: 'Catches a rabbit that wanders too close.' },
  { id: 'bandage', name: 'Bandage', kind: 'heal', cost: { fiber: 2 }, desc: 'Wraps a wound: restores 30 health.' },
  { id: 'cooked', name: 'Cooked Meat', kind: 'food', cost: { meat: 1 }, needsFire: true, desc: 'Roast raw meat at a campfire. Fills 40 hunger.' },
];

export const FOOD = {
  berry: { hunger: 16, health: 0 },
  cooked: { hunger: 42, health: 4 },
  meat: { hunger: 14, health: -5 },
};

export const PALETTE = {
  grass: '#5d8a3c',
  grassDark: '#527a35',
  grassLight: '#6b9a46',
  dirt: '#8a6b45',
  water: '#3f7ea6',
  waterDeep: '#2f6488',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  treeLeafDark: '#24521f',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c93b4a',
  fiber: '#c9b458',
  playerCloak: '#b0703a',
  playerHood: '#7a4a22',
  playerSkin: '#e8b98a',
  wolf: '#7a7a82',
  wolfDark: '#55555c',
  wraith: '#8a6fd6',
  wraithDark: '#5a3fa8',
  rabbitFur: '#c9a06a',
  rabbitEar: '#a67c4e',
  fire: '#ff9a2a',
  fireCore: '#ffd23e',
  hudPanel: '#2e2118',
  hudPanelEdge: '#6b4a2b',
  hudText: '#f2e6c9',
  hudMuted: '#c9b48a',
  health: '#d63b2f',
  hunger: '#e8912a',
  warmth: '#4aa3d8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'wildhaven.best';
