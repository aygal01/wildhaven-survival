// Every pixel of Wildhaven: the world, its creatures, the day/night light,
// the weather, and a HUD drawn in the same hand-painted style as the world.
import { VIEW, WORLD, PALETTE, FONT, RECIPES, FOOD } from './config.js';
import { timeOfDay, isRaining } from './world.js';
import { clamp } from './random.js';
import { canCraft } from './crafting.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width;
lightCanvas.height = VIEW.height;
const lightCtx = lightCanvas.getContext('2d');

export function cameraFor(state) {
  const p = state.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGround(ctx, state, cam) {
  const w = state.world;
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Patchy meadow: darker and lighter grass blobs, stable per world seed.
  for (let i = 0; i < w.grassTufts.length; i += 1) {
    const g = w.grassTufts[i];
    const sx = g.x - cam.x;
    const sy = g.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW.width + 20 || sy > VIEW.height + 20) continue;
    ctx.fillStyle = (i % 3 === 0) ? PALETTE.grassDark : PALETTE.grassLight;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 26 + (g.seed % 18), 16 + (g.seed % 10), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The pond, south-east.
  const pond = w.pond;
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x - 40, pond.y - cam.y - 20, 70, 22, -0.3, 0.4, 2.4);
  ctx.stroke();
  for (const f of w.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < 0 || sy < 0 || sx > VIEW.width || sy > VIEW.height) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, t, cam, time) {
  const shake = t.shake > 0 ? Math.sin(time * 40) * t.shake * 4 : 0;
  const x = t.x - cam.x + shake;
  const y = t.y - cam.y;
  const s = t.size;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(x - 5 * s, y - 6 * s, 10 * s, 22 * s);
  ctx.fillStyle = PALETTE.treeLeafDark;
  ctx.beginPath(); ctx.arc(x, y - 26 * s, 30 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath(); ctx.arc(x - 12 * s, y - 18 * s, 22 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 12 * s, y - 18 * s, 22 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.treeLeafLight;
  ctx.beginPath(); ctx.arc(x, y - 34 * s, 18 * s, 0, Math.PI * 2); ctx.fill();
  if (t.wood <= 0) {
    ctx.fillStyle = 'rgba(60,40,20,0.55)';
    ctx.beginPath(); ctx.arc(x, y - 24 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRock(ctx, r, cam, time) {
  const shake = r.shake > 0 ? Math.sin(time * 40) * r.shake * 3 : 0;
  const x = r.x - cam.x + shake;
  const y = r.y - cam.y;
  const s = r.size;
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y + 8 * s);
  ctx.lineTo(x - 14 * s, y - 20 * s);
  ctx.lineTo(x + 12 * s, y - 22 * s);
  ctx.lineTo(x + 26 * s, y + 6 * s);
  ctx.lineTo(x + 8 * s, y + 14 * s);
  ctx.lineTo(x - 12 * s, y + 14 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 20 * s, y + 4 * s);
  ctx.lineTo(x - 10 * s, y - 16 * s);
  ctx.lineTo(x + 10 * s, y - 18 * s);
  ctx.lineTo(x + 18 * s, y + 4 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  ctx.fillStyle = '#3a7a2e';
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 14, y + 6, 14, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 14, y + 6, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (let i = 0; i < b.berries; i += 1) {
    const a = b.phase + (i * 2.1);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 12, y + Math.sin(a) * 8 - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTuft(ctx, t, cam) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  ctx.strokeStyle = PALETTE.fiber;
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 5, y + 8);
    ctx.quadraticCurveTo(x + i * 6, y - 8, x + i * 9, y - 14 - (t.fiber > 0 ? 4 : 0));
    ctx.stroke();
  }
}

function drawStructure(ctx, s, cam, time) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (s.kind === 'campfire') {
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const flick = 1 + Math.sin(time * 9 + s.x) * 0.15;
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.quadraticCurveTo(x - 4, y - 30 * flick, x, y - 38 * flick);
    ctx.quadraticCurveTo(x + 4, y - 30 * flick, x + 12, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 4);
    ctx.quadraticCurveTo(x, y - 18 * flick, x + 6, y + 4);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(x - 30, y - 22, 60, 14);
    ctx.fillStyle = '#8f6c40';
    ctx.fillRect(x - 30, y - 10, 60, 14);
    ctx.fillStyle = '#5d4326';
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(x + i * 20 - 3, y - 24, 6, 30);
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#a67c4e';
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 14);
    ctx.lineTo(x, y - 34);
    ctx.lineTo(x + 34, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 14);
    ctx.lineTo(x, y - 12);
    ctx.lineTo(x + 12, y + 14);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'snare') {
    ctx.strokeStyle = s.armed ? '#d8c890' : '#8a7a50';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 10);
    ctx.lineTo(x + 18, y - 10);
    ctx.stroke();
  }
}

function drawDrop(ctx, d, cam, time) {
  const x = d.x - cam.x;
  const y = d.y - cam.y + Math.sin(time * 3 + d.x) * 2;
  if (d.kind === 'meat') {
    ctx.fillStyle = '#c94a3a';
    ctx.beginPath(); ctx.ellipse(x, y, 11, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2d8c9';
    ctx.beginPath(); ctx.arc(x + 8, y - 4, 4, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'hide') {
    ctx.fillStyle = '#d8b078';
    ctx.fillRect(x - 10, y - 7, 20, 14);
    ctx.fillStyle = '#b98a54';
    ctx.fillRect(x - 10, y - 7, 20, 4);
  } else {
    ctx.fillStyle = PALETTE.wraith;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
  }
}

function drawCreature(ctx, c, cam) {
  const x = c.x - cam.x;
  const y = c.y - cam.y;
  const bob = Math.sin(c.bob) * 2;
  if (c.flash > 0) ctx.globalAlpha = 0.6;
  if (c.kind === 'rabbit') {
    ctx.fillStyle = PALETTE.rabbitFur;
    ctx.beginPath(); ctx.ellipse(x, y + bob, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10, y - 6 + bob, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rabbitEar;
    ctx.beginPath(); ctx.ellipse(x + 6, y - 16 + bob, 2.5, 7, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 12, y - 16 + bob, 2.5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'wolf') {
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath(); ctx.ellipse(x - 14, y - 2, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath(); ctx.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    const hx = x + Math.cos(c.dir) * 20;
    const hy = y + Math.sin(c.dir) * 12 + bob;
    ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 8); ctx.lineTo(hx - 3, hy - 16); ctx.lineTo(hx + 1, hy - 8);
    ctx.moveTo(hx + 2, hy - 9); ctx.lineTo(hx + 6, hy - 16); ctx.lineTo(hx + 9, hy - 8);
    ctx.fill();
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath(); ctx.arc(hx + Math.cos(c.dir) * 4, hy - 2, 2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Wraith: a cold violet wisp.
    ctx.globalAlpha *= 0.85;
    ctx.fillStyle = PALETTE.wraithDark;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 16 + bob);
    ctx.quadraticCurveTo(x - 18, y - 10, x, y - 22 + bob);
    ctx.quadraticCurveTo(x + 18, y - 10, x + 14, y + 16 + bob);
    ctx.quadraticCurveTo(x + 6, y + 8, x, y + 16 + bob);
    ctx.quadraticCurveTo(x - 6, y + 8, x - 14, y + 16 + bob);
    ctx.fill();
    ctx.fillStyle = '#c9b8ff';
    ctx.beginPath(); ctx.arc(x - 5, y - 8 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 5, y - 8 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (c.hp < c.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 30, 32, 5);
    ctx.fillStyle = '#d63b2f';
    ctx.fillRect(x - 16, y - 30, 32 * (c.hp / c.maxHp), 5);
  }
}

function drawPlayer(ctx, state, cam, time) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(time * 14) * 2 : Math.sin(time * 2) * 1;
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 16);
  ctx.quadraticCurveTo(x - 16, y - 8, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 16, y - 8, x + 14, y + 16);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath(); ctx.arc(x, y - 14 + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(x + Math.cos(p.dir) * 3, y - 13 + bob, 7, 0, Math.PI * 2); ctx.fill();
  // Tool in hand, swinging.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.32) * Math.PI) * 1.1 : 0;
  const toolAngle = p.dir - 0.9 + swing;
  const hx = x + Math.cos(toolAngle) * 20;
  const hy = y + bob + Math.sin(toolAngle) * 20;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + Math.cos(p.dir) * 8, y + bob + Math.sin(p.dir) * 8); ctx.lineTo(hx, hy); ctx.stroke();
  if (p.tools.spear) {
    ctx.strokeStyle = '#c9c9c9';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(toolAngle) * 14, hy + Math.sin(toolAngle) * 14); ctx.stroke();
  } else if (p.tools.axe) {
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.arc(hx, hy, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Gather progress ring.
  if (p.gatherProgress > 0 && p.gatherNode) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y - 30, 16, -Math.PI / 2, -Math.PI / 2 + (p.gatherProgress / p.gatherNeed) * Math.PI * 2);
    ctx.stroke();
  }
}

// --- lighting, weather and HUD ---

function drawLighting(ctx, state, cam) {
  const tod = timeOfDay(state.clock);
  let darkness = (1 - tod.light) * 0.82;
  if (isRaining(state.world)) darkness = Math.min(0.85, darkness + 0.12);
  if (darkness <= 0.02) return;
  lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = `rgba(8,12,34,${darkness.toFixed(3)})`;
  lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = state.player;
  holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: p.tools.torch ? 210 : 105 });
  for (const s of state.world.structures) {
    if (s.kind === 'campfire') holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: 250 });
  }
  for (const c of state.creatures) {
    if (c.kind === 'wraith') holes.push({ x: c.x - cam.x, y: c.y - cam.y, r: 70 });
  }
  for (const h of holes) {
    const g = lightCtx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawWeather(ctx, state, cam) {
  const w = state.world.weather;
  if (w.kind === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,230,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of w.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 8, d.y + 18);
    }
    ctx.stroke();
  } else if (w.kind === 'fog') {
    const p = state.player;
    const g = ctx.createRadialGradient(p.x - cam.x, p.y - cam.y, 120, p.x - cam.x, p.y - cam.y, 520);
    g.addColorStop(0, 'rgba(220,225,235,0)');
    g.addColorStop(1, 'rgba(220,225,235,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Vignette.
  const v = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${Math.ceil(value)}`, x + 8, y + h / 2 + 0.5);
}

function drawHUD(ctx, state) {
  const p = state.player;
  const tod = timeOfDay(state.clock);
  ctx.save();
  // Top-left stat panel.
  ctx.fillStyle = 'rgba(46,33,24,0.88)';
  roundRect(ctx, 14, 14, 250, 108, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 14, 14, 250, 108, 10);
  ctx.stroke();
  bar(ctx, 26, 26, 226, 22, p.health / 100, PALETTE.health, '♥ Health', p.health);
  bar(ctx, 26, 56, 226, 22, p.hunger / 100, PALETTE.hunger, '🍖 Hunger', p.hunger);
  bar(ctx, 26, 86, 226, 22, p.warmth / 100, PALETTE.warmth, '🔥 Warmth', p.warmth);

  // Top-right day dial.
  ctx.fillStyle = 'rgba(46,33,24,0.88)';
  roundRect(ctx, VIEW.width - 214, 14, 200, 66, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  roundRect(ctx, VIEW.width - 214, 14, 200, 66, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${state.day}`, VIEW.width - 200, 34);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(`${tod.name}${isRaining(state.world) ? ' · rain' : ''}`, VIEW.width - 200, 58);
  const cx = VIEW.width - 48;
  const cy = 47;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
  const sunAngle = -Math.PI / 2 + (state.clock / 180) * Math.PI * 2;
  const sx = cx + Math.cos(sunAngle) * 20;
  const sy = cy + Math.sin(sunAngle) * 20;
  ctx.fillStyle = tod.name === 'night' ? '#e8e4ff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill();

  // Messages, top centre.
  ctx.textAlign = 'center';
  const now = state.elapsed;
  let shown = 0;
  for (let i = state.messages.length - 1; i >= 0 && shown < 3; i -= 1) {
    const m = state.messages[i];
    if (now - m.t > 5) continue;
    const alpha = clamp(1 - (now - m.t - 3.5) / 1.5, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = `15px ${FONT}`;
    const w = ctx.measureText(m.text).width + 24;
    ctx.fillStyle = 'rgba(46,33,24,0.85)';
    roundRect(ctx, VIEW.width / 2 - w / 2, 16 + shown * 30, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(m.text, VIEW.width / 2, 30 + shown * 30);
    ctx.globalAlpha = 1;
    shown += 1;
  }

  drawHotbar(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);
  else {
    ctx.fillStyle = 'rgba(46,33,24,0.88)';
    roundRect(ctx, VIEW.width - 150, VIEW.height - 52, 136, 38, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudPanelEdge;
    roundRect(ctx, VIEW.width - 150, VIEW.height - 52, 136, 38, 9);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Craft  [ C ]', VIEW.width - 82, VIEW.height - 32);
  }
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · mouse aim · click gather / fight · Shift run · 1-4 eat & heal · P pause', 16, VIEW.height - 16);
  ctx.restore();
}

const HOTBAR = [
  { key: 'wood', label: 'Wood', color: '#8a6b45', icon: '🪵' },
  { key: 'stone', label: 'Stone', color: '#8d8d94', icon: '🪨' },
  { key: 'fiber', label: 'Fiber', color: '#c9b458', icon: '🌾' },
  { key: 'berry', label: 'Berry [1]', color: '#c93b4a', icon: '🫐' },
  { key: 'meat', label: 'Raw meat [3]', color: '#c94a3a', icon: '🥩' },
  { key: 'cooked', label: 'Cooked [2]', color: '#e8912a', icon: '🍗' },
  { key: 'hide', label: 'Hide', color: '#d8b078', icon: '🦌' },
  { key: 'bandage', label: 'Bandage [4]', color: '#f2e6c9', icon: '🩹' },
];

function drawHotbar(ctx, state) {
  const slot = 62;
  const gap = 6;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const x0 = (VIEW.width - total) / 2;
  const y0 = VIEW.height - 84;
  ctx.textAlign = 'center';
  for (let i = 0; i < HOTBAR.length; i += 1) {
    const item = HOTBAR[i];
    const x = x0 + i * (slot + gap);
    ctx.fillStyle = 'rgba(46,33,24,0.9)';
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudPanelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.stroke();
    ctx.font = '22px sans-serif';
    ctx.fillText(item.icon, x + slot / 2, y0 + 26);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(String(state.inv[item.key] || 0), x + slot / 2, y0 + 50);
  }
  // Tools owned, as badges above the hotbar.
  const tools = [];
  if (state.player.tools.axe) tools.push('🪓 Axe');
  if (state.player.tools.spear) tools.push('🔱 Spear');
  if (state.player.tools.torch) tools.push('🔦 Torch');
  if (tools.length > 0) {
    ctx.font = `bold 14px ${FONT}`;
    const label = tools.join('   ');
    const w = ctx.measureText(label).width + 24;
    ctx.fillStyle = 'rgba(46,33,24,0.85)';
    roundRect(ctx, (VIEW.width - w) / 2, y0 - 32, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(label, VIEW.width / 2, y0 - 14);
  }
}

/** Rects of the craft panel's clickable rows, in screen space. */
export function craftPanelRects(state) {
  const rects = [];
  const x = VIEW.width - 330;
  let y = 122;
  for (const recipe of RECIPES) {
    rects.push({ id: recipe.id, x, y, w: 316, h: 52 });
    y += 58;
  }
  return rects;
}

function drawCraftPanel(ctx, state) {
  const rects = craftPanelRects(state);
  const panelH = 34 + rects.length * 58 + 30;
  ctx.fillStyle = 'rgba(46,33,24,0.92)';
  roundRect(ctx, VIEW.width - 342, 88, 328, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW.width - 342, 88, 328, panelH, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Crafting  [ C to close ]', VIEW.width - 330, 110);
  ctx.textAlign = 'left';
  for (let i = 0; i < RECIPES.length; i += 1) {
    const recipe = RECIPES[i];
    const r = rects[i];
    const check = canCraft(state, recipe.id);
    ctx.fillStyle = check.ok ? 'rgba(107,154,70,0.5)' : 'rgba(0,0,0,0.35)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(recipe.name, r.x + 10, r.y + 19);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    const cost = Object.entries(recipe.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
    ctx.fillText(`${cost}${recipe.needsFire ? ' · at campfire' : ''}`, r.x + 10, r.y + 38);
    ctx.fillStyle = check.ok ? '#b8e986' : '#c98a7a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(check.ok ? 'CRAFT' : 'need more', r.x + r.w - 10, r.y + 19);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Click a recipe to craft it. Structures land in front of you.', VIEW.width - 330, 88 + panelH - 12);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#1d2f16';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, VIEW.height - 180, VIEW.width, 180);
  ctx.fillStyle = PALETTE.treeLeaf;
  for (let i = 0; i < 9; i += 1) {
    const x = 60 + i * 140;
    ctx.beginPath(); ctx.arc(x, VIEW.height - 190, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 8, VIEW.height - 190, 16, 60);
    ctx.fillStyle = PALETTE.treeLeaf;
  }
  ctx.fillStyle = '#f2e6c9';
  ctx.font = `bold 84px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WILDHAVEN', VIEW.width / 2, 190);
  ctx.font = `26px ${FONT}`;
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('Gather by day. Craft by dusk. Survive the night.', VIEW.width / 2, 240);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = PALETTE.hudText;
  const lines = [
    'Chop wood, mine stone, pick berries and fiber — then craft an axe, a torch,',
    'a spear, a campfire, walls and a shelter. Wolves hunt at dusk; the wraiths',
    'walk only at night. Eat, stay warm, and see how many days you last.',
    '',
    'WASD move · mouse aim · click to gather & fight · Shift run',
    'C crafting · 1 berries · 2 cooked meat · 3 raw meat · 4 bandage · P pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 310 + i * 30));
  if (state.bestDays > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`Best so far: ${state.bestDays} day${state.bestDays === 1 ? '' : 's'}`, VIEW.width / 2, 520);
  }
  ctx.fillStyle = Math.floor(state.elapsed * 2) % 2 === 0 ? '#ffd23e' : '#f2e6c9';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('— Click to begin —', VIEW.width / 2, 580);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,14,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#f2e6c9';
  ctx.font = `bold 54px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The wild claims another.', VIEW.width / 2, 220);
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = '#c9b48a';
  ctx.fillText(`You ${state.overCause || 'fell'} on day ${state.day}.`, VIEW.width / 2, 270);
  const s = state.stats;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(`Days survived: ${state.day}   ·   Gathered: ${s.gathered}   ·   Crafted: ${s.crafted}   ·   Built: ${s.built}   ·   Creatures felled: ${s.kills}`, VIEW.width / 2, 330);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Click to try again', VIEW.width / 2, 420);
}

/** Draw one frame of the game into ctx. */
export function drawGame(ctx, state) {
  const cam = cameraFor(state);
  state.cam = cam;
  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  drawGround(ctx, state, cam);
  const w = state.world;
  for (const s of w.structures) drawStructure(ctx, s, cam, state.elapsed);
  for (const d of w.drops) drawDrop(ctx, d, cam, state.elapsed);
  for (const t of w.tufts) drawTuft(ctx, t, cam);
  for (const b of w.bushes) drawBush(ctx, b, cam);
  // Sort trees, rocks and creatures by y so nearer things overlap farther ones.
  const actors = [];
  for (const t of w.trees) actors.push({ y: t.y, draw: () => drawTree(ctx, t, cam, state.elapsed) });
  for (const r of w.rocks) actors.push({ y: r.y, draw: () => drawRock(ctx, r, cam, state.elapsed) });
  for (const c of state.creatures) actors.push({ y: c.y, draw: () => drawCreature(ctx, c, cam) });
  actors.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, cam, state.elapsed) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawLighting(ctx, state, cam);
  drawWeather(ctx, state, cam);
  drawHUD(ctx, state);
  if (state.screen === 'over') drawGameOver(ctx, state);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(10,8,14,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2e6c9';
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Paused — press P to carry on', VIEW.width / 2, VIEW.height / 2);
  }
}
