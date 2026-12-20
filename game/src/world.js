// Lantern Coast world: the archipelago route, its scenery and the
// perspective projection every renderer shares. Distances are metres
// along the route (z), lateral metres from the route line (x) and
// altitude metres above the sea (y).

export const MISSIONS = [
  {
    id: 0, name: 'Lantern Run', tag: 'Six harbours before dark',
    brief: 'Carry lamp oil to six island lights, then put down on the water runway at Gull Rock. Gentle evening wind, full tanks.',
    rings: 6, spacing: 620, wind: 2.2, fuel: 100, dusk: 0.25, ringR: 46,
  },
  {
    id: 1, name: 'Storm Post', tag: 'Medicine through the squall',
    brief: 'A clinic on Far Skerry needs its medicine tonight. Eight gates, gusting crosswind, and the fuel gauge is not your friend.',
    rings: 8, spacing: 560, wind: 6.5, fuel: 78, dusk: 0.55, ringR: 40,
  },
  {
    id: 2, name: 'Night Ferry', tag: 'Ten lights, no moon',
    brief: 'The last ferry of the season, flown by lantern light alone. Ten tight gates in full dark; the runway lamps are all you get.',
    rings: 10, spacing: 520, wind: 4.0, fuel: 88, dusk: 1.0, ringR: 34,
  },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build one sortie: gates to thread, islands to miss, clouds to brush.
export function buildRoute(mission, seed) {
  const rnd = mulberry(seed * 7919 + mission.id * 104729 + 13);
  const gates = [];
  let gx = 0, gy = 190;
  for (let i = 0; i < mission.rings; i++) {
    gx = clamp(gx + (rnd() - 0.5) * 340, -260, 260);
    gy = clamp(gy + (rnd() - 0.5) * 170, 90, 330);
    gates.push({ x: gx, y: gy, z: 900 + i * mission.spacing, r: mission.ringR, hit: false, missed: false });
  }
  const runwayZ = 900 + mission.rings * mission.spacing + 700;
  const islands = [];
  for (let z = 500; z < runwayZ + 900; z += 380 + rnd() * 420) {
    const side = rnd() < 0.5 ? -1 : 1;
    islands.push({
      x: side * (330 + rnd() * 520), z, w: 260 + rnd() * 380,
      h: 55 + rnd() * 130, peak: 0.3 + rnd() * 0.4,
      light: rnd() < 0.45, hue: rnd(),
    });
  }
  // A couple of low skerries near the line keep the pilot honest.
  for (let i = 0; i < 4; i++) {
    islands.push({
      x: (rnd() - 0.5) * 700, z: 1400 + rnd() * (runwayZ - 1800),
      w: 150 + rnd() * 140, h: 26 + rnd() * 34, peak: 0.5, light: false, hue: rnd(),
    });
  }
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rnd() - 0.5) * 2400, y: 300 + rnd() * 260,
      z: rnd() * (runwayZ + 1600), s: 90 + rnd() * 190, a: 0.16 + rnd() * 0.3,
    });
  }
  const stars = [];
  for (let i = 0; i < 150; i++) stars.push({ x: rnd(), y: rnd() * 0.55, s: rnd() * 1.6 + 0.4, tw: rnd() * 6.28 });
  return { gates, islands, clouds, stars, runwayZ, length: runwayZ + 650 };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Project a world point into screen space for the chase/cockpit camera.
// Returns null behind the camera.
export function project(p, plane, view) {
  const dz = p.z - plane.z;
  if (dz < 6) return null;
  const f = view.h * 1.05;
  const s = f / dz;
  const headingShift = -plane.heading * view.w * 0.011;
  return {
    x: view.w / 2 + (p.x - plane.x) * s + headingShift,
    y: view.horizon - (p.y - plane.y) * s,
    s, dz,
  };
}

function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

// Sky, sun, stars and the far ridge line. dusk runs 0 (golden) to 1 (night).
export function drawSky(ctx, view, plane, route, dusk, time) {
  const g = ctx.createLinearGradient(0, 0, 0, view.horizon + 40);
  g.addColorStop(0, mix([64, 92, 158], [8, 12, 34], dusk));
  g.addColorStop(0.55, mix([196, 130, 110], [30, 34, 72], dusk));
  g.addColorStop(1, mix([252, 183, 106], [84, 62, 92], dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.horizon + 2);

  if (dusk > 0.35) {
    ctx.save();
    for (const st of route.stars) {
      const a = (dusk - 0.35) * (0.55 + 0.45 * Math.sin(time * 2 + st.tw));
      ctx.fillStyle = `rgba(230,238,255,${a.toFixed(3)})`;
      ctx.fillRect(st.x * view.w, st.y * view.horizon, st.s, st.s);
    }
    ctx.restore();
  }

  // The sun sits low over the route, sliding sideways as you turn.
  const sunX = view.w / 2 - plane.heading * view.w * 0.011 - plane.x * 0.05;
  const sunY = view.horizon - view.h * 0.16 * (1 - dusk * 0.75);
  const sunR = view.h * 0.055;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 5.2);
  glow.addColorStop(0, `rgba(255,214,150,${0.75 - dusk * 0.45})`);
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 5.2, sunY - sunR * 5.2, sunR * 10.4, sunR * 10.4);
  ctx.fillStyle = mix([255, 226, 170], [238, 240, 248], dusk * dusk);
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR * (1 - dusk * 0.35), 0, 6.284); ctx.fill();
  if (dusk > 0.7) { // bite a crescent out of it for the night ferry
    ctx.fillStyle = mix([64, 92, 158], [10, 14, 38], dusk);
    ctx.beginPath(); ctx.arc(sunX + sunR * 0.42, sunY - sunR * 0.18, sunR * 0.58, 0, 6.284); ctx.fill();
  }

  // Two ridge layers, parallaxed by lateral position and heading.
  for (let layer = 0; layer < 2; layer++) {
    const base = view.horizon + 2;
    const amp = view.h * (layer === 0 ? 0.10 : 0.055);
    const off = plane.x * (layer === 0 ? 0.10 : 0.22) + plane.heading * view.w * 0.008;
    ctx.fillStyle = layer === 0
      ? mix([104, 92, 128], [24, 28, 56], dusk)
      : mix([74, 70, 102], [16, 20, 44], dusk);
    ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= view.w; x += 16) {
      const n = Math.sin((x + off) * 0.004 + layer * 7.3) * 0.6
        + Math.sin((x + off) * 0.011 + layer * 3.1) * 0.4;
      ctx.lineTo(x, base - amp * (0.55 + 0.45 * n));
    }
    ctx.lineTo(view.w, base); ctx.closePath(); ctx.fill();
  }
}

// The sea: a perspective sheet with a sun glitter path and moving swell lines.
export function drawSea(ctx, view, plane, dusk, time) {
  const top = view.horizon;
  const g = ctx.createLinearGradient(0, top, 0, view.h);
  g.addColorStop(0, mix([238, 158, 104], [52, 48, 84], dusk));
  g.addColorStop(0.18, mix([94, 110, 148], [22, 30, 62], dusk));
  g.addColorStop(1, mix([38, 64, 104], [8, 14, 34], dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, top, view.w, view.h - top);

  // Glitter path under the sun.
  const sunX = view.w / 2 - plane.heading * view.w * 0.011 - plane.x * 0.05;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const y = top + Math.pow(t, 1.7) * (view.h - top);
    const spread = 14 + t * view.w * 0.16;
    const wob = Math.sin(time * 2.4 + i * 1.7) * spread * 0.35;
    ctx.fillStyle = `rgba(255,196,128,${(0.20 * (1 - dusk * 0.7) * (1 - t * 0.6)).toFixed(3)})`;
    ctx.fillRect(sunX + wob - spread / 2, y, spread, 1.6 + t * 2.4);
  }
  ctx.restore();

  // Swell lines rushing underneath give the speed cue.
  ctx.strokeStyle = `rgba(210,228,248,${0.16 - dusk * 0.06})`;
  ctx.lineWidth = 1.4;
  const phase = (plane.z % 90) / 90;
  for (let i = 0; i < 16; i++) {
    const t = (i + phase) / 16;
    const y = top + Math.pow(t, 2.1) * (view.h - top);
    ctx.beginPath();
    for (let x = 0; x <= view.w; x += 42) {
      const yy = y + Math.sin(x * 0.012 + time * 1.6 + i) * (1 + t * 3);
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawIsland(ctx, isl, plane, view, dusk) {
  const p = project({ x: isl.x, y: 0, z: isl.z }, plane, view);
  if (!p || p.dz > 5200) return;
  const w = isl.w * p.s, h = isl.h * p.s;
  if (w < 3) return;
  const peakX = p.x + (isl.peak - 0.5) * w;
  const body = mix([52, 74, 78], [14, 20, 38], dusk);
  const lit = mix([128, 116, 92], [40, 42, 66], dusk);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y);
  ctx.quadraticCurveTo(p.x - w * 0.28, p.y - h * 0.72, peakX, p.y - h);
  ctx.quadraticCurveTo(p.x + w * 0.30, p.y - h * 0.66, p.x + w / 2, p.y);
  ctx.closePath(); ctx.fill();
  // Sunlit shoulder.
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.moveTo(peakX, p.y - h);
  ctx.quadraticCurveTo(p.x + w * 0.30, p.y - h * 0.66, p.x + w / 2, p.y);
  ctx.lineTo(p.x + w * 0.18, p.y);
  ctx.quadraticCurveTo(p.x + w * 0.12, p.y - h * 0.5, peakX, p.y - h);
  ctx.closePath(); ctx.fill();
  // Surf line.
  ctx.strokeStyle = `rgba(235,244,250,${0.5 - dusk * 0.25})`;
  ctx.lineWidth = Math.max(1, p.s * 1.6);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.54, Math.max(1.5, h * 0.07), 0, 0, 6.284); ctx.stroke();

  if (isl.light && p.dz < 3400) {
    // Lighthouse: striped tower, rotating beam, warm lamp.
    const tw = Math.max(2.5, 7 * p.s), th = Math.max(7, 34 * p.s);
    const tx = peakX, ty = p.y - h;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#e8e2d4' : '#b4443c';
      const segW = tw * (1 - i * 0.09);
      ctx.fillRect(tx - segW / 2, ty - th * (i + 1) / 4, segW, th / 4 + 0.5);
    }
    ctx.fillStyle = '#2c2c38';
    ctx.fillRect(tx - tw * 0.42, ty - th - th * 0.16, tw * 0.84, th * 0.16);
    const lampY = ty - th - th * 0.08;
    const flick = 0.75 + 0.25 * Math.sin(performance.now() / 380 + isl.z);
    const beam = ctx.createRadialGradient(tx, lampY, 1, tx, lampY, th * 2.6);
    beam.addColorStop(0, `rgba(255,222,150,${0.85 * flick})`);
    beam.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(tx, lampY, th * 2.6, 0, 6.284); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(tx, lampY, Math.max(1.6, tw * 0.30), 0, 6.284); ctx.fill();
  }
}

function drawGate(ctx, gate, plane, view, state, time) {
  const p = project(gate, plane, view);
  if (!p || p.dz > 4600) return;
  const r = gate.r * p.s;
  if (r < 2) return;
  const pulse = state === 'next' ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
  const colours = {
    next: ['#ffd166', 'rgba(255,209,102,0.95)'],
    later: ['rgba(190,214,240,0.55)', 'rgba(190,214,240,0.35)'],
    hit: ['rgba(126,231,160,0.8)', 'rgba(126,231,160,0.5)'],
    missed: ['rgba(240,110,100,0.55)', 'rgba(240,110,100,0.35)'],
  }[state];
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.075);
  ctx.strokeStyle = colours[0];
  ctx.shadowColor = colours[1];
  ctx.shadowBlur = state === 'next' ? 22 : 6;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 6.284); ctx.stroke();
  ctx.shadowBlur = 0;
  // Lanterns strung around the ring.
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.284 + time * (state === 'next' ? 0.35 : 0.05);
    const lx = p.x + Math.cos(a) * r * pulse, ly = p.y + Math.sin(a) * r * pulse;
    ctx.fillStyle = state === 'next' ? '#ffe3a1' : colours[0];
    ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.4, r * 0.055), 0, 6.284); ctx.fill();
  }
  if (state === 'next' && p.dz > 130) {
    ctx.fillStyle = 'rgba(255,240,205,0.95)';
    ctx.font = `600 ${Math.max(12, Math.min(24, r * 0.30))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(p.dz)} m`, p.x, p.y - r * pulse - 12);
  }
  ctx.restore();
}

function drawRunway(ctx, route, plane, view, dusk, time) {
  const z0 = route.runwayZ, z1 = route.runwayZ + 620;
  const near = project({ x: 0, y: 0, z: z0 }, plane, view);
  const far = project({ x: 0, y: 0, z: z1 }, plane, view);
  if (!near || !far) return;
  const halfNear = 34 * near.s, halfFar = 34 * far.s;
  // Pontoon deck.
  ctx.fillStyle = mix([70, 76, 88], [26, 30, 48], dusk);
  ctx.beginPath();
  ctx.moveTo(near.x - halfNear, near.y); ctx.lineTo(near.x + halfNear, near.y);
  ctx.lineTo(far.x + halfFar, far.y); ctx.lineTo(far.x - halfFar, far.y);
  ctx.closePath(); ctx.fill();
  // Threshold stripes and centreline dashes.
  ctx.fillStyle = 'rgba(240,244,248,0.9)';
  for (let i = -2; i <= 2; i++) {
    const p = project({ x: i * 11, y: 0, z: z0 + 26 }, plane, view);
    if (p) ctx.fillRect(p.x - 2.2 * p.s, p.y - 1.2 * p.s, 4.4 * p.s, 16 * p.s);
  }
  for (let z = z0 + 90; z < z1 - 40; z += 78) {
    const a = project({ x: 0, y: 0, z }, plane, view);
    const b = project({ x: 0, y: 0, z: z + 36 }, plane, view);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x - 1.6 * a.s, a.y); ctx.lineTo(a.x + 1.6 * a.s, a.y);
      ctx.lineTo(b.x + 1.6 * b.s, b.y); ctx.lineTo(b.x - 1.6 * b.s, b.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Edge lamps, green at the threshold, amber down the deck.
  for (let z = z0; z <= z1; z += 62) {
    for (const side of [-1, 1]) {
      const p = project({ x: side * 36, y: 2, z }, plane, view);
      if (!p) continue;
      const on = 0.7 + 0.3 * Math.sin(time * 5 - z * 0.02);
      ctx.fillStyle = z === z0 ? `rgba(120,255,170,${on})` : `rgba(255,196,110,${on})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, 2.6 * p.s), 0, 6.284); ctx.fill();
    }
  }
  // Approach lights reaching out over the water toward the pilot.
  for (let i = 1; i <= 5; i++) {
    const p = project({ x: 0, y: 1, z: z0 - i * 85 }, plane, view);
    if (!p) continue;
    const on = (Math.floor(time * 2.2) % 5) === (5 - i) ? 1 : 0.35;
    ctx.fillStyle = `rgba(255,240,200,${on})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 2.8 * p.s), 0, 6.284); ctx.fill();
  }
}

function drawClouds(ctx, route, plane, view, dusk) {
  const sorted = route.clouds
    .filter((c) => c.z - plane.z > 40 && c.z - plane.z < 5200)
    .sort((a, b) => b.z - a.z);
  for (const c of sorted) {
    const p = project(c, plane, view);
    if (!p) continue;
    const w = Math.min(c.s * p.s, view.w * 0.42), h = w * 0.30;
    if (w < 8) continue;
    ctx.fillStyle = mix([252, 214, 190], [70, 76, 112], dusk);
    ctx.globalAlpha = c.a * clamp((c.z - plane.z - 250) / 650, 0, 1);
    for (const [ox, oy, ow] of [[-0.38, 0.16, 0.42], [-0.18, -0.05, 0.55], [0.05, -0.18, 0.62], [0.28, -0.02, 0.5], [0.44, 0.14, 0.36]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * h, ow * w * 0.5, h * 0.62, 0, 0, 6.284);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// Everything beyond the aircraft, far to near.
export function drawWorld(ctx, view, plane, route, mission, nextGate, time, hideGates = false) {
  drawSky(ctx, view, plane, route, mission.dusk, time);
  drawSea(ctx, view, plane, mission.dusk, time);
  const islands = [...route.islands].sort((a, b) => b.z - a.z);
  for (const isl of islands) if (isl.z > plane.z - 300) drawIsland(ctx, isl, plane, view, mission.dusk);
  drawRunway(ctx, route, plane, view, mission.dusk, time);
  const gates = hideGates ? [] : [...route.gates].sort((a, b) => b.z - a.z);
  for (const g of gates) {
    const state = g.hit ? 'hit' : g.missed ? 'missed' : g === nextGate ? 'next' : 'later';
    if (g.z > plane.z - 60) drawGate(ctx, g, plane, view, state, time);
  }
  drawClouds(ctx, route, plane, view, mission.dusk);
}

// Height of the highest island under a point, for collision checks.
export function groundHeightAt(route, x, z) {
  let h = 0;
  for (const isl of route.islands) {
    const dx = Math.abs(x - isl.x) / (isl.w / 2);
    const dz = Math.abs(z - isl.z) / 190;
    if (dx < 1 && dz < 1) {
      const bump = isl.h * Math.cos(dx * 1.35) * Math.cos(dz * 1.35);
      if (bump > h) h = bump;
    }
  }
  return Math.max(0, h);
}
