// Heads-up display and screens: speed and altitude tapes, compass strip,
// artificial horizon, route minimap, warnings, and the title / briefing /
// pause / debrief panels. Everything is drawn in a warm lantern palette.

import { clamp } from './world.js';

const INK = '#f4ecd9', DIM = 'rgba(244,236,217,0.72)', GOLD = '#ffd166',
  PANEL = 'rgba(16,20,34,0.62)', EDGE = 'rgba(255,209,102,0.45)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function tape(ctx, x, y, h, value, step, label, unit, warnBelow = -Infinity) {
  const w = 74;
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pxPer = h / (step * 6);
  const first = Math.floor((value - step * 3) / step) * step;
  for (let v = first; v <= value + step * 3; v += step) {
    const yy = y + h / 2 - (v - value) * pxPer;
    ctx.strokeStyle = 'rgba(244,236,217,0.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + w - 16, yy); ctx.lineTo(x + w - 6, yy); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(String(Math.round(v)), x + w / 2 - 8, yy + 4.5);
  }
  ctx.restore();
  // Current value flag.
  ctx.fillStyle = value < warnBelow ? '#ff7a6b' : GOLD;
  ctx.beginPath();
  ctx.moveTo(x + w + 2, y + h / 2 - 13); ctx.lineTo(x + w + 12, y + h / 2);
  ctx.lineTo(x + w + 2, y + h / 2 + 13); ctx.closePath(); ctx.fill();
  panel(ctx, x - 6, y + h / 2 - 17, w + 6, 34, 8);
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`${Math.round(value)}`, x + w / 2 - 4, y + h / 2 + 7);
  ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText(unit, x + w - 12, y + h / 2 + 7);
  ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = GOLD;
  ctx.fillText(label, x + w / 2, y - 8);
}

function compass(ctx, view, plane) {
  const w = Math.min(460, view.w * 0.42), h = 40;
  const x = view.w / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  const hdg = ((plane.heading % 360) + 360) % 360;
  const pxPerDeg = w / 90;
  ctx.textAlign = 'center';
  for (let d = Math.floor((hdg - 50) / 5) * 5; d <= hdg + 50; d += 5) {
    const xx = view.w / 2 + (d - hdg) * pxPerDeg;
    const norm = ((d % 360) + 360) % 360;
    ctx.strokeStyle = 'rgba(244,236,217,0.6)'; ctx.lineWidth = norm % 45 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(xx, y + h - 10); ctx.lineTo(xx, y + h - (norm % 45 === 0 ? 20 : 14)); ctx.stroke();
    if (norm % 45 === 0) {
      const name = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][norm / 45];
      ctx.fillStyle = norm === 0 ? GOLD : INK;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(name, xx, y + 19);
    } else if (norm % 30 === 0) {
      ctx.fillStyle = DIM; ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(String(norm / 10), xx, y + 18);
    }
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(view.w / 2 - 7, y + h + 1); ctx.lineTo(view.w / 2 + 7, y + h + 1);
  ctx.lineTo(view.w / 2, y + h + 10); ctx.closePath(); ctx.fill();
  // Target bearing diamond.
  if (plane.targetBearing !== null && plane.targetBearing !== undefined) {
    let rel = ((plane.targetBearing - hdg + 540) % 360) - 180;
    rel = clamp(rel, -46, 46);
    const xx = view.w / 2 + rel * pxPerDeg;
    ctx.save();
    ctx.translate(xx, y + h - 6); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#7ee7a0'; ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }
}

function horizon(ctx, view, plane) {
  const r = Math.min(view.w, view.h) * 0.072;
  const cx = view.w / 2, cy = view.h * 0.885;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.284); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = 'rgba(90,140,200,0.85)';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = 'rgba(120,86,54,0.9)';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(244,236,217,0.7)';
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchPx - d * r * 0.045, ww = r * (Math.abs(d) === 10 ? 0.34 : 0.22);
    ctx.beginPath(); ctx.moveTo(-ww, yy); ctx.lineTo(ww, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.284); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.lineTo(cx - r * 0.18, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.18, cy + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 6.284); ctx.fill();
}

function minimap(ctx, view, plane, route) {
  const w = 118, h = Math.min(300, view.h * 0.44);
  const x = view.w - w - 18, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 12);
  ctx.fillStyle = GOLD; ctx.textAlign = 'center';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('ROUTE', x + w / 2, y + 18);
  const top = y + 30, bot = y + h - 16;
  const mapZ = (z) => bot - clamp(z / route.length, 0, 1) * (bot - top);
  const mapX = (mx) => x + w / 2 + clamp(mx / 900, -1, 1) * (w / 2 - 12);
  // Route line through the gates to the runway.
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(mapX(0), mapZ(0));
  for (const g of route.gates) ctx.lineTo(mapX(g.x), mapZ(g.z));
  ctx.lineTo(mapX(0), mapZ(route.runwayZ + 300));
  ctx.stroke(); ctx.setLineDash([]);
  for (const isl of route.islands) {
    ctx.fillStyle = 'rgba(140,170,150,0.5)';
    ctx.beginPath();
    ctx.ellipse(mapX(isl.x), mapZ(isl.z), clamp(isl.w / 60, 3, 16), 4.5, 0, 0, 6.284);
    ctx.fill();
  }
  for (const g of route.gates) {
    ctx.strokeStyle = g.hit ? '#7ee7a0' : g.missed ? '#f06e64' : GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mapX(g.x), mapZ(g.z), 5, 0, 6.284); ctx.stroke();
  }
  // Runway bar.
  ctx.fillStyle = '#e8edf8';
  ctx.fillRect(mapX(0) - 3, mapZ(route.runwayZ + 620), 6, mapZ(route.runwayZ) - mapZ(route.runwayZ + 620));
  // The Moth herself.
  ctx.save();
  ctx.translate(mapX(plane.x), mapZ(plane.z));
  ctx.rotate(plane.heading * Math.PI / 180 * 0.6);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function bars(ctx, view, plane, mission) {
  const x = 18, y = view.h - 118, w = 190;
  panel(ctx, x - 6, y - 12, w + 12, 112, 12);
  const rows = [
    ['THROTTLE', plane.throttle, GOLD],
    ['FUEL', plane.fuel / 100, plane.fuel < 22 ? '#ff7a6b' : '#7ee7a0'],
    ['HULL', plane.hull / 100, plane.hull < 35 ? '#ff7a6b' : '#8fd0e8'],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, frac, col], i) => {
    const yy = y + i * 34;
    ctx.fillStyle = DIM; ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(label, x, yy);
    ctx.fillStyle = 'rgba(244,236,217,0.18)';
    ctx.beginPath(); ctx.roundRect(x, yy + 6, w, 9, 4.5); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x, yy + 6, w * clamp(frac, 0, 1), 9, 4.5); ctx.fill();
  });
  ctx.fillStyle = DIM; ctx.font = '600 12px system-ui, sans-serif';
  const gear = plane.gear ? 'GEAR DOWN' : 'GEAR UP';
  const flap = plane.flaps ? 'FLAPS' : 'CLEAN';
  ctx.fillText(`${gear} · ${flap}`, x, y + 3 * 34 - 4);
  void mission;
}

export function drawHud(ctx, view, plane, route, mission, game) {
  compass(ctx, view, plane);
  const tapeH = Math.min(330, view.h * 0.52);
  tape(ctx, 26, view.h / 2 - tapeH / 2, tapeH, plane.speed, 10, 'AIRSPEED', 'kt', 52);
  tape(ctx, view.w - 26 - 74 - 150, view.h / 2 - tapeH / 2, tapeH, plane.y, 50, 'ALTITUDE', 'm');
  if (game.camera !== 'cockpit') horizon(ctx, view, plane);
  minimap(ctx, view, plane, route);
  bars(ctx, view, plane, mission);

  // Mission strip, top-left.
  panel(ctx, 18, 16, 268, 74, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(mission.name.toUpperCase(), 34, 42);
  ctx.fillStyle = INK; ctx.font = '600 14px system-ui, sans-serif';
  const done = route.gates.filter((g) => g.hit).length;
  const objective = game.phase === 'land'
    ? 'Land on the water runway'
    : `Gate ${Math.min(done + 1, route.gates.length)} of ${route.gates.length}`;
  ctx.fillText(objective, 34, 64);
  ctx.fillStyle = DIM; ctx.font = '600 12.5px system-ui, sans-serif';
  const mm = String(Math.floor(game.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.time % 60)).padStart(2, '0');
  ctx.fillText(`Score ${game.score}   ·   ${mm}:${ss}   ·   Wind ${game.windNow.toFixed(1)} m/s`, 34, 82);

  // Warnings, centre-top under the compass.
  const warns = [];
  if (plane.stalled) warns.push(['STALL — nose down, add power', '#ff7a6b']);
  else if (plane.speed < 58 && plane.y > 12) warns.push(['LOW SPEED', '#ffb35c']);
  if (plane.fuel < 18) warns.push(['FUEL LOW', '#ffb35c']);
  if (plane.y < 45 && game.phase !== 'land' && plane.vspeed < -4) warns.push(['SINK RATE', '#ff7a6b']);
  if (game.phase === 'land' && plane.y < 90 && !plane.gear) warns.push(['GEAR — press G', '#ffd166']);
  warns.slice(0, 2).forEach(([text, col], i) => {
    ctx.font = '800 19px system-ui, sans-serif';
    const tw = ctx.measureText(text).width + 36;
    panel(ctx, view.w / 2 - tw / 2, 70 + i * 42, tw, 34, 9);
    ctx.fillStyle = col; ctx.textAlign = 'center';
    ctx.fillText(text, view.w / 2, 93 + i * 42);
  });

  // Transient centre message (gate cleared, etc).
  if (game.message && game.messageT > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(game.messageT, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,14,26,0.55)';
    ctx.fillText(game.message, view.w / 2 + 2, view.h * 0.30 + 2);
    ctx.fillStyle = GOLD;
    ctx.fillText(game.message, view.w / 2, view.h * 0.30);
    ctx.restore();
  }

  // Flight-path marker where the nose is actually going.
  const fx = view.w / 2 + plane.roll * -view.w * 0.03;
  const fy = view.horizon - plane.vspeed * 4.2;
  ctx.strokeStyle = 'rgba(126,231,160,0.9)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.284); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 20, fy); ctx.lineTo(fx - 11, fy);
  ctx.moveTo(fx + 11, fy); ctx.lineTo(fx + 20, fy);
  ctx.moveTo(fx, fy - 9); ctx.lineTo(fx, fy - 16);
  ctx.stroke();
}

export function vignette(ctx, view, strength = 0.32) {
  const g = ctx.createRadialGradient(
    view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42,
    view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.78);
  g.addColorStop(0, 'rgba(6,8,18,0)');
  g.addColorStop(1, `rgba(6,8,18,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

function titleBlock(ctx, view, lines) {
  ctx.textAlign = 'center';
  let y = view.h * 0.16;
  for (const [text, size, col, weight] of lines) {
    ctx.font = `${weight || 800} ${size}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = 'rgba(8,10,22,0.6)';
    ctx.fillText(text, view.w / 2 + 2, y + 2);
    ctx.fillStyle = col;
    ctx.fillText(text, view.w / 2, y);
    y += size * 1.28;
  }
  return y;
}

export function drawTitle(ctx, view, missions, selected, time) {
  titleBlock(ctx, view, [
    ['LANTERN COAST', Math.min(84, view.w * 0.072), '#ffe9b8'],
    ['a dusk courier flight', Math.min(30, view.w * 0.026), '#f4ecd9', 600],
  ]);
  const cardW = Math.min(330, view.w * 0.30), cardH = 168;
  const totalW = cardW * 3 + 36;
  missions.forEach((m, i) => {
    const x = view.w / 2 - totalW / 2 + i * (cardW + 18);
    const y = view.h * 0.44;
    const sel = i === selected;
    ctx.fillStyle = sel ? 'rgba(38,34,52,0.88)' : 'rgba(16,20,34,0.72)';
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = sel ? GOLD : 'rgba(244,236,217,0.35)';
    ctx.lineWidth = sel ? 2.6 : 1.2;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD; ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(`SORTIE ${i + 1}  ·  KEY ${i + 1}`, x + 20, y + 32);
    ctx.fillStyle = INK; ctx.font = '800 26px Georgia, serif';
    ctx.fillText(m.name, x + 20, y + 64);
    ctx.fillStyle = DIM; ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillText(m.tag, x + 20, y + 88);
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(`${m.rings} gates · wind ${m.wind} m/s · fuel ${m.fuel}%`, x + 20, y + 118);
    // Lantern dots for the gates.
    for (let k = 0; k < m.rings; k++) {
      const lx = x + 26 + k * 20, ly = y + cardH - 24;
      const glow = 0.6 + 0.4 * Math.sin(time * 3 + k * 0.9 + i);
      ctx.fillStyle = `rgba(255,209,102,${glow})`;
      ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 6.284); ctx.fill();
    }
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = INK; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly  ·  1 / 2 / 3 choose a sortie', view.w / 2, view.h * 0.44 + cardH + 48);
  ctx.fillStyle = DIM; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Arrows or A/D + W/S fly · Shift / Ctrl throttle · F flaps · G gear · C camera · P pause · M mute', view.w / 2, view.h * 0.44 + cardH + 78);
  ctx.fillText('Hold the mouse button to steer toward the pointer.', view.w / 2, view.h * 0.44 + cardH + 102);
}

export function drawBrief(ctx, view, mission) {
  const w = Math.min(680, view.w * 0.8), h = 330;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('TONIGHT\'S SORTIE', view.w / 2, y + 48);
  ctx.fillStyle = INK; ctx.font = '800 44px Georgia, serif';
  ctx.fillText(mission.name, view.w / 2, y + 100);
  ctx.fillStyle = DIM; ctx.font = '600 17px system-ui, sans-serif';
  wrapText(ctx, mission.brief, view.w / 2, y + 142, w - 90, 25);
  ctx.fillStyle = INK; ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillText('Thread each golden ring, mind the fuel and the hull,', view.w / 2, y + 232);
  ctx.fillText('then land slow and level between the runway lamps.', view.w / 2, y + 256);
  ctx.fillStyle = GOLD; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('ENTER — engine start', view.w / 2, y + h - 34);
}

export function drawPause(ctx, view) {
  ctx.fillStyle = 'rgba(8,10,22,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  titleBlock(ctx, view, [['Paused', 54, '#ffe9b8']]);
  ctx.textAlign = 'center'; ctx.fillStyle = INK;
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    'Arrows / WASD — pitch and roll (pull down to climb)',
    'Shift / Ctrl — throttle up / down',
    'F — flaps   ·   G — gear   ·   B — brake',
    'C — chase / cockpit camera   ·   M — mute',
    'R — restart sortie   ·   Esc — back to the harbour board',
    '',
    'P or ENTER — keep flying',
  ];
  lines.forEach((l, i) => ctx.fillText(l, view.w / 2, view.h * 0.40 + i * 32));
}

export function drawDebrief(ctx, view, game, mission) {
  const w = Math.min(640, view.w * 0.82), h = 420;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = 'center';
  const won = game.outcome === 'landed';
  ctx.fillStyle = GOLD; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(mission.name.toUpperCase() + ' — DEBRIEF', view.w / 2, y + 46);
  ctx.fillStyle = INK; ctx.font = '800 42px Georgia, serif';
  ctx.fillText(game.headline, view.w / 2, y + 98);
  ctx.fillStyle = DIM; ctx.font = '600 16.5px system-ui, sans-serif';
  wrapText(ctx, game.detail, view.w / 2, y + 132, w - 100, 24);

  const rows = game.breakdown;
  ctx.font = '600 16px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const yy = y + 196 + i * 30;
    ctx.textAlign = 'left'; ctx.fillStyle = DIM;
    ctx.fillText(label, x + 70, yy);
    ctx.textAlign = 'right'; ctx.fillStyle = INK;
    ctx.fillText(String(value), x + w - 70, yy);
  });
  const totalY = y + 196 + rows.length * 30 + 8;
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 70, totalY - 22); ctx.lineTo(x + w - 70, totalY - 22); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = GOLD;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(won ? `Grade ${game.grade}` : 'Sortie lost', x + 70, totalY + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`${game.score} pts`, x + w - 70, totalY + 6);
  ctx.textAlign = 'center'; ctx.fillStyle = INK;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('ENTER — fly again   ·   Esc — harbour board', view.w / 2, y + h - 30);
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
