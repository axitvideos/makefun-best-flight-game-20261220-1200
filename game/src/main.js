// Lantern Coast — a dusk courier flight over an island archipelago.
// Thread the lantern gates, watch fuel and hull, and put the seaplane
// down on the lamp-lit water runway. Keyboard and mouse, no build step.

import { MISSIONS, buildRoute, drawWorld, groundHeightAt, clamp, lerp } from './world.js';
import { drawPlane, drawCockpit } from './plane.js';
import { drawHud, drawTitle, drawBrief, drawPause, drawDebrief, vignette } from './hud.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const view = { w: 1280, h: 720, horizon: 380 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  view.w = Math.round(innerWidth * dpr);
  view.h = Math.round(innerHeight * dpr);
  canvas.width = view.w;
  canvas.height = view.h;
}
addEventListener('resize', resize);
resize();

const game = {
  state: 'title', // title | brief | fly | pause | debrief
  missionIndex: 0,
  phase: 'gates', // gates | land
  score: 0, time: 0, windNow: 0,
  message: '', messageT: 0,
  outcome: '', headline: '', detail: '', grade: '', breakdown: [],
  camera: 'chase',
  best: {},
};
try { game.best = JSON.parse(localStorage.getItem('lantern-coast-best') || '{}'); } catch { game.best = {}; }

let mission = MISSIONS[0];
let route = buildRoute(mission, seed);
let plane = freshPlane();
let particles = [];
let warnTimer = 0;
let elapsed = 0;

function freshPlane() {
  return {
    x: 0, y: 195, z: 0, heading: 0, speed: 94, throttle: 0.62,
    pitch: 0, roll: 0, pitchInput: 0, rollInput: 0, vspeed: 0,
    fuel: mission.fuel, hull: 100, gear: false, flaps: false,
    stalled: false, targetBearing: null,
  };
}

function startSortie(index) {
  game.missionIndex = index;
  mission = MISSIONS[index];
  route = buildRoute(mission, seed);
  plane = freshPlane();
  particles = [];
  game.phase = 'gates';
  game.score = 0;
  game.time = 0;
  game.outcome = '';
  game.state = 'fly';
  say(`${mission.name} — gate 1 ahead`, 2.6);
}

function say(text, seconds = 2.2) {
  game.message = text;
  game.messageT = seconds;
}

function burst(x, y, z, colour, n = 26, spread = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.284, v = (0.3 + Math.random()) * spread;
    particles.push({
      x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (Math.random() - 0.5) * 8,
      life: 0.9 + Math.random() * 0.7, colour,
    });
  }
}

function nextGate() {
  return route.gates.find((g) => !g.hit && !g.missed) || null;
}

function finish(outcome, headline, detail) {
  game.outcome = outcome;
  game.headline = headline;
  game.detail = detail;
  game.state = 'debrief';
  const gatesHit = route.gates.filter((g) => g.hit).length;
  const rows = [
    [`Lantern gates  ${gatesHit} / ${route.gates.length}`, game.score],
  ];
  let total = game.score;
  if (outcome === 'landed') {
    const landing = game.landingBonus || 0;
    const fuelBonus = Math.round(plane.fuel) * 4;
    const hullBonus = Math.round(plane.hull) * 3;
    const par = route.length / 46;
    const timeBonus = Math.max(0, Math.round((par - game.time) * 6));
    rows.push(['Touchdown', landing], ['Fuel remaining', fuelBonus],
      ['Hull intact', hullBonus], ['Ahead of schedule', timeBonus]);
    total += landing + fuelBonus + hullBonus + timeBonus;
  }
  game.score = total;
  game.breakdown = rows;
  const maxPossible = route.gates.length * 420 + 1400;
  const frac = total / maxPossible;
  game.grade = frac > 0.82 ? 'S — Lantern Keeper' : frac > 0.66 ? 'A — Harbour Pilot'
    : frac > 0.5 ? 'B — Steady Hand' : frac > 0.34 ? 'C — Getting There' : 'D — Wet Boots';
  const prev = game.best[mission.id] || 0;
  if (total > prev) {
    game.best[mission.id] = total;
    try { localStorage.setItem('lantern-coast-best', JSON.stringify(game.best)); } catch { /* private mode */ }
    if (outcome === 'landed' && prev > 0) game.detail += ' A new personal best for this sortie.';
  }
  if (outcome === 'landed') audio.fanfare(); else audio.thump();
}

function crash(headline, detail) {
  burst(plane.x, plane.y, plane.z, '#ffb35c', 42, 34);
  audio.splash();
  finish('crashed', headline, detail);
}

function updateFlight(dt) {
  game.time += dt;
  const axes = input.axes();
  plane.rollInput = lerp(plane.rollInput, axes.roll, 1 - Math.exp(-dt * 7));
  plane.pitchInput = lerp(plane.pitchInput, axes.pitch, 1 - Math.exp(-dt * 7));

  if (input.down('shift')) plane.throttle += dt * 0.55;
  if (input.down('control')) plane.throttle -= dt * 0.55;
  if (input.down('=', '+')) plane.throttle += dt * 0.55;
  if (input.down('-', '_')) plane.throttle -= dt * 0.55;
  plane.throttle = clamp(plane.throttle, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Gusting crosswind, stronger in the squall sortie.
  const gust = Math.sin(elapsed * 0.9) * 0.4 + Math.sin(elapsed * 2.7 + 1.3) * 0.35;
  game.windNow = mission.wind * (0.75 + gust * 0.55);
  const windX = game.windNow * Math.sin(elapsed * 0.13 + mission.id * 2.1);

  // Attitude: roll banks into a turn, pitch trades speed for height.
  const turbulence = plane.y < 130 ? Math.sin(elapsed * 7.3) * 0.012 * mission.wind : 0;
  plane.roll = lerp(plane.roll, plane.rollInput * 0.98 + turbulence, 1 - Math.exp(-dt * 3.4));
  plane.pitch = lerp(plane.pitch, plane.pitchInput * 0.44, 1 - Math.exp(-dt * 3.0));

  const stallSpeed = plane.flaps ? 44 : 53;
  plane.stalled = plane.speed < stallSpeed && plane.y > 14;
  if (plane.stalled) {
    plane.pitch = lerp(plane.pitch, -0.30, 1 - Math.exp(-dt * 2.2));
    plane.roll += Math.sin(elapsed * 11) * 0.05 * dt * 8;
    warnTimer -= dt;
    if (warnTimer <= 0) { audio.warn(); warnTimer = 0.55; }
  }

  const brake = input.down('b') ? 26 : 0;
  const targetSpeed = 36 + plane.throttle * 122 - plane.pitch * 118
    - (plane.flaps ? 13 : 0) - (plane.gear ? 7 : 0) - brake;
  plane.speed = lerp(plane.speed, clamp(targetSpeed, 24, 168), 1 - Math.exp(-dt * 0.42));

  const turnRate = Math.tan(clamp(plane.roll, -1.1, 1.1)) * 34 * clamp(86 / Math.max(plane.speed, 30), 0.55, 1.5);
  plane.heading += turnRate * dt;

  const liftBonus = plane.flaps ? 1.6 : 0;
  let targetV = plane.pitch * plane.speed * 0.30 + liftBonus;
  if (plane.stalled) targetV = -9 - (stallSpeed - plane.speed) * 0.35;
  if (plane.fuel <= 0) targetV = Math.min(targetV, -2.2); // dead-stick glide
  plane.vspeed = lerp(plane.vspeed, targetV, 1 - Math.exp(-dt * 2.4));

  const fwd = plane.speed * 0.514; // knots to m/s
  const hRad = plane.heading * Math.PI / 180;
  const prevZ = plane.z;
  plane.x += (Math.sin(hRad) * fwd + windX) * dt;
  plane.z += Math.cos(hRad) * fwd * dt;
  plane.y += plane.vspeed * dt;
  if (plane.y > 540) { plane.y = 540; plane.vspeed = Math.min(plane.vspeed, 0); }
  plane.x = clamp(plane.x, -1500, 1500);

  plane.fuel = Math.max(0, plane.fuel - (0.20 + plane.throttle * 0.52) * dt);
  if (plane.hull < 45 && Math.random() < dt * 14) {
    particles.push({
      x: plane.x, y: plane.y + 4, z: plane.z - 6, vx: 0, vy: 3, vz: -9,
      life: 1.4, colour: 'rgba(70,70,80,0.8)',
    });
  }

  // Gates: judged as the nose crosses the ring's plane.
  const gate = nextGate();
  if (gate) {
    plane.targetBearing = Math.atan2(gate.x - plane.x, gate.z - plane.z) * 180 / Math.PI;
    if (prevZ < gate.z && plane.z >= gate.z) {
      const dx = plane.x - gate.x, dy = plane.y - gate.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= gate.r) {
        gate.hit = true;
        const centreBonus = Math.round((1 - dist / gate.r) * 120);
        game.score += 300 + centreBonus;
        burst(gate.x, gate.y, gate.z, '#ffd166', 30, 30);
        audio.gate();
        const left = route.gates.filter((g) => !g.hit && !g.missed).length;
        say(dist < gate.r * 0.3 ? `Dead centre! +${300 + centreBonus}`
          : left > 0 ? `Gate lit +${300 + centreBonus}` : 'All gates lit — bring her home', 2.0);
      } else {
        gate.missed = true;
        audio.miss();
        say('Gate missed — the light stays dark', 2.2);
      }
      if (!nextGate()) game.phase = 'land';
    }
  } else {
    game.phase = 'land';
    plane.targetBearing = Math.atan2(0 - plane.x, route.runwayZ + 200 - plane.z) * 180 / Math.PI;
  }

  // Ground, sea and the runway.
  const ground = groundHeightAt(route, plane.x, plane.z);
  const overRunway = plane.z > route.runwayZ - 10 && plane.z < route.runwayZ + 640 && Math.abs(plane.x) < 40;
  if (ground > 8 && plane.y <= ground + 5) {
    crash('Into the hillside', 'The Moth clipped an island ridge in the dusk. The lanterns will have to wait for a calmer evening.');
    return;
  }
  if (plane.y <= 6) {
    if (overRunway) { touchdown(); return; }
    if (plane.vspeed > -3.5 && plane.speed < 82 && Math.abs(plane.roll) < 0.35) {
      finish('ditched', 'Down on the water', 'A gentle ditching between the islands. The mail is damp, the pilot is fine, and the harbour launch is already on its way.');
    } else {
      crash('Hard arrival', 'The sea is unforgiving at that sink rate. Ease the throttle back, flare, and let the floats kiss the water.');
    }
    return;
  }
  if (plane.z > route.length + 700 || plane.z < -900) {
    finish('lost', 'Past Gull Rock', 'The runway lamps slid by in the dark and the coast ran out. Circle back earlier next time — the approach lights start five buoys out.');
    return;
  }
  if (game.time > 420) {
    finish('lost', 'Out of evening', 'Seven minutes is all the light there is. Keep the throttle up between gates and the route fits inside it.');
  }
}

function touchdown() {
  const sink = -plane.vspeed;
  const centre = Math.abs(plane.x);
  if (sink > 9.5 || plane.speed > 118 || Math.abs(plane.roll) > 0.55) {
    crash('Floats first, questions later', 'Too fast, too steep, or too banked — the pontoon deck is narrow and the Moth came apart on it.');
    return;
  }
  if (sink > 5.6 || plane.speed > 99) {
    // A bounce: back into the air with a dent, one more chance.
    plane.y = 16;
    plane.vspeed = 3.2;
    plane.hull = Math.max(8, plane.hull - 22);
    audio.thump(); audio.splash();
    burst(plane.x, 4, plane.z, '#cfe8f4', 30, 20);
    say('Bounce! Power on, settle her down', 2.4);
    return;
  }
  let bonus = 500 + Math.round((5.6 - sink) * 60) + Math.round(Math.max(0, 30 - centre) * 6);
  let detail = 'The floats settled onto the deck between the lamps and the harbour crew caught the lines.';
  if (!plane.gear) {
    bonus = Math.round(bonus * 0.45);
    plane.hull = Math.max(5, plane.hull - 30);
    detail = 'Wheels-up on the pontoons — sparks, splinters, and a very quiet harbour crew. Press G on final next time.';
  } else if (sink < 1.6 && centre < 10 && plane.speed < 84) {
    detail = 'A greaser. The lamp oil never sloshed, and old Tomas on the dock actually applauded.';
    bonus += 200;
  }
  game.landingBonus = bonus;
  plane.y = 5;
  burst(plane.x, 5, plane.z, '#ffe3a1', 36, 24);
  audio.splash();
  finish('landed', 'Home before dark', detail);
}

function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 9 * dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

function drawParticles() {
  for (const p of particles) {
    const dz = p.z - plane.z;
    if (dz < 4 || dz > 900) continue;
    const s = view.h * 1.05 / dz;
    const x = view.w / 2 + (p.x - plane.x) * s - plane.heading * view.w * 0.011;
    const y = view.horizon - (p.y - plane.y) * s;
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(x, y, clamp(2.2 * s, 1.2, 7), 0, 6.284); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain() {
  if (mission.id !== 1) return;
  ctx.strokeStyle = 'rgba(190,214,240,0.35)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  const n = 130, slant = 14 + game.windNow * 2;
  for (let i = 0; i < n; i++) {
    const x = ((i * 173.3 + elapsed * 620) % (view.w + 80)) - 40;
    const y = ((i * 291.7 + elapsed * 980) % (view.h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - slant * 0.4, y + 22);
  }
  ctx.stroke();
}

function render() {
  view.horizon = view.h * 0.54 + plane.pitch * view.h * 0.30 - clamp(plane.vspeed, -14, 14) * 1.6;
  drawWorld(ctx, view, plane, route, mission, nextGate(), elapsed, game.state === 'title');
  drawParticles();

  if (game.state !== 'title') {
    if (game.camera === 'cockpit') {
      drawCockpit(ctx, view, plane, elapsed);
    } else {
      const u = Math.min(view.w, view.h) * 0.115;
      const cx = view.w / 2 - plane.roll * view.w * 0.045;
      const cy = view.h * 0.635 + plane.pitch * view.h * 0.07;
      // Soft shadow on the sea when low.
      if (plane.y < 170) {
        ctx.fillStyle = `rgba(8,14,28,${0.30 * (1 - plane.y / 170)})`;
        ctx.beginPath();
        ctx.ellipse(cx + plane.y * 0.35, view.h * 0.94, u * 2.5, u * 0.30, 0, 0, 6.284);
        ctx.fill();
      }
      drawPlane(ctx, cx, cy, u, plane, elapsed);
    }
    drawRain();
    if (game.state === 'fly' || game.state === 'pause') {
      drawHud(ctx, view, plane, route, mission, game);
    }
  } else {
    // Title: the Moth parked in the foreground of her own harbour.
    const u = Math.min(view.w, view.h) * 0.105;
    drawPlane(ctx, view.w / 2, view.h * 0.845, u, { ...plane, y: 30, speed: 0, throttle: 0.12, roll: 0, pitch: 0, rollInput: 0 }, elapsed);
  }

  vignette(ctx, view, mission.dusk * 0.22 + 0.16);
  if (game.state === 'title') drawTitle(ctx, view, MISSIONS, game.missionIndex, elapsed);
  else if (game.state === 'brief') drawBrief(ctx, view, mission);
  else if (game.state === 'pause') drawPause(ctx, view);
  else if (game.state === 'debrief') drawDebrief(ctx, view, game, mission);
}

function handleKeys() {
  if (input.take('m')) { audio.start(); say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.2); }
  if (game.state === 'title') {
    for (let i = 0; i < 3; i++) {
      if (input.take(String(i + 1))) { game.missionIndex = i; mission = MISSIONS[i]; route = buildRoute(mission, seed); plane = freshPlane(); audio.start(); audio.click(); }
    }
    if (input.take('enter') || input.take('click')) {
      audio.start(); audio.click();
      mission = MISSIONS[game.missionIndex];
      game.state = 'brief';
    }
  } else if (game.state === 'brief') {
    if (input.take('enter') || input.take('click')) { audio.start(); startSortie(game.missionIndex); }
    if (input.take('escape')) game.state = 'title';
  } else if (game.state === 'fly') {
    if (input.take('p') || input.take('escape')) game.state = 'pause';
    if (input.take('c')) { game.camera = game.camera === 'chase' ? 'cockpit' : 'chase'; say(game.camera === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.2); }
    if (input.take('f')) { plane.flaps = !plane.flaps; say(plane.flaps ? 'Flaps down' : 'Flaps up', 1.2); audio.click(); }
    if (input.take('g')) { plane.gear = !plane.gear; say(plane.gear ? 'Gear down' : 'Gear up', 1.2); audio.click(); }
    if (input.take('r')) startSortie(game.missionIndex);
  } else if (game.state === 'pause') {
    if (input.take('p') || input.take('enter')) game.state = 'fly';
    if (input.take('r')) startSortie(game.missionIndex);
    if (input.take('escape')) game.state = 'title';
  } else if (game.state === 'debrief') {
    if (input.take('enter')) startSortie(game.missionIndex);
    if (input.take('escape')) game.state = 'title';
  }
  input.clearPressed();
}

// Screenshot poses: deterministic framings of the real game for the
// entry's screenshots (cover, cockpit, storm, menu, debrief).
function applyShot(name) {
  if (name === 'menu') { game.state = 'title'; return; }
  if (name === 'storm') {
    startSortie(1);
    plane.z = route.gates[2].z - 330; plane.x = route.gates[2].x - 60;
    plane.y = route.gates[2].y + 26; plane.roll = 0.52; plane.rollInput = 0.55;
    plane.speed = 108; plane.throttle = 0.8; plane.heading = 6;
    route.gates[0].hit = route.gates[1].hit = true;
    game.score = 740; game.time = 48; game.windNow = 6.8; game.messageT = 0;
    return;
  }
  if (name === 'end') {
    startSortie(0);
    route.gates.forEach((g) => { g.hit = true; });
    plane.z = route.runwayZ + 260; plane.y = 6; plane.speed = 62;
    plane.gear = true; plane.flaps = true; plane.fuel = 31; plane.hull = 94;
    game.score = 2410; game.time = 112; game.landingBonus = 860;
    finish('landed', 'Home before dark', 'A greaser. The lamp oil never sloshed, and old Tomas on the dock actually applauded.');
    return;
  }
  startSortie(0);
  plane.z = route.gates[1].z - 380; plane.x = route.gates[1].x - 24;
  plane.y = route.gates[1].y + 14; plane.roll = -0.18; plane.rollInput = -0.2;
  plane.speed = 102; plane.throttle = 0.74; plane.heading = -3;
  route.gates[0].hit = true;
  game.score = 390; game.time = 31; game.windNow = 2.4; game.messageT = 0;
  if (name === 'cockpit') game.camera = 'cockpit';
}
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  elapsed += dt;
  if (game.messageT > 0) game.messageT -= dt;
  handleKeys();
  if (game.state === 'fly' && !shot) updateFlight(dt);
  if (game.state === 'title') {
    // Slow harbour drift behind the menu.
    plane.z += dt * 14;
    plane.y = 150 + Math.sin(elapsed * 0.4) * 12;
    plane.heading = Math.sin(elapsed * 0.11) * 7;
    if (plane.z > route.length - 800) plane.z = 0;
  }
  updateParticles(dt);
  audio.update(plane, game.state === 'fly');
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
