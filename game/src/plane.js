// The courier seaplane "Moth": drawn from behind in chase view, and as a
// lit instrument panel with a nose in cockpit view. All shapes are
// hand-plotted polygons so the aircraft reads as built, not as a sprite.

function poly(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}

// Chase view. cx, cy is the aircraft centre; u is the unit size in px;
// roll and pitch are radians, throttle 0..1 drives the prop blur.
export function drawPlane(ctx, cx, cy, u, plane, time) {
  const roll = plane.roll, pitch = plane.pitch;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * u * 0.02);
  ctx.rotate(roll);
  ctx.scale(1, 1 - Math.abs(pitch) * 0.16);

  const cream = '#f2e7d3', creamDark = '#d9c8a8', teal = '#1f6f6b',
    tealDark = '#155049', red = '#c0453a', glass = '#bfe0ea', dark = '#2b2f3a';

  // Wake of disturbed air under the floats when low and fast.
  if (plane.y < 60 && plane.speed > 55) {
    ctx.fillStyle = 'rgba(240,248,252,0.20)';
    ctx.beginPath();
    ctx.ellipse(0, u * 1.15, u * 1.5, u * 0.22, 0, 0, 6.284);
    ctx.fill();
  }

  // Tailplane and fin, behind the fuselage.
  poly(ctx, [[-u * 0.16, -u * 0.30], [-u * 1.05, -u * 0.52], [-u * 1.12, -u * 0.34], [-u * 0.18, -u * 0.12]], teal);
  poly(ctx, [[u * 0.16, -u * 0.30], [u * 1.05, -u * 0.52], [u * 1.12, -u * 0.34], [u * 0.18, -u * 0.12]], teal);
  poly(ctx, [[-u * 0.05, -u * 0.28], [0, -u * 1.02], [u * 0.30, -u * 0.96], [u * 0.16, -u * 0.28]], red);
  poly(ctx, [[-u * 0.05, -u * 0.28], [0, -u * 1.02], [u * 0.10, -u * 0.99], [u * 0.04, -u * 0.28]], '#d95f52');
  // Lantern emblem on the fin.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(u * 0.10, -u * 0.68, u * 0.085, 0, 6.284); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.8)'; ctx.lineWidth = u * 0.02;
  ctx.strokeRect(u * 0.10 - u * 0.075, -u * 0.68 - u * 0.11, u * 0.15, u * 0.22);

  // Main wing: high wing with dihedral, ailerons deflect with roll input.
  const ail = plane.rollInput * u * 0.10;
  poly(ctx, [[-u * 0.32, -u * 0.52], [-u * 2.45, -u * 0.86], [-u * 2.52, -u * 0.54], [-u * 0.36, -u * 0.06]], cream);
  poly(ctx, [[u * 0.32, -u * 0.52], [u * 2.45, -u * 0.86], [u * 2.52, -u * 0.54], [u * 0.36, -u * 0.06]], cream);
  poly(ctx, [[-u * 2.45, -u * 0.86], [-u * 1.95, -u * 0.78], [-u * 1.92, -u * 0.50 + ail], [-u * 2.52, -u * 0.54]], teal);
  poly(ctx, [[u * 2.45, -u * 0.86], [u * 1.95, -u * 0.78], [u * 1.92, -u * 0.50 - ail], [u * 2.52, -u * 0.54]], teal);
  // Wing struts down to the floats.
  ctx.strokeStyle = tealDark; ctx.lineWidth = u * 0.045; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * u * 1.25, -u * 0.58); ctx.lineTo(s * u * 0.52, u * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * u * 0.34, -u * 0.30); ctx.lineTo(s * u * 0.52, u * 0.52); ctx.stroke();
  }

  // Fuselage: rounded body tapering to the tail cone.
  const body = ctx.createLinearGradient(0, -u * 0.6, 0, u * 0.7);
  body.addColorStop(0, cream); body.addColorStop(0.65, creamDark); body.addColorStop(1, '#b49b74');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-u * 0.44, -u * 0.30);
  ctx.quadraticCurveTo(-u * 0.54, u * 0.30, -u * 0.32, u * 0.56);
  ctx.quadraticCurveTo(0, u * 0.74, u * 0.32, u * 0.56);
  ctx.quadraticCurveTo(u * 0.54, u * 0.30, u * 0.44, -u * 0.30);
  ctx.quadraticCurveTo(0, -u * 0.60, -u * 0.44, -u * 0.30);
  ctx.closePath(); ctx.fill();
  // Teal cheatline and cargo door.
  poly(ctx, [[-u * 0.52, u * 0.12], [u * 0.52, u * 0.12], [u * 0.46, u * 0.34], [-u * 0.46, u * 0.34]], teal);
  ctx.strokeStyle = 'rgba(90,70,45,0.55)'; ctx.lineWidth = u * 0.018;
  ctx.strokeRect(-u * 0.20, -u * 0.06, u * 0.40, u * 0.44);

  // Cabin glass with the pilot's silhouette and a lit lamp inside.
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-u * 0.38, -u * 0.36);
  ctx.quadraticCurveTo(0, -u * 0.82, u * 0.38, -u * 0.36);
  ctx.quadraticCurveTo(0, -u * 0.20, -u * 0.38, -u * 0.36);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,0.55)';
  ctx.beginPath(); ctx.ellipse(0, -u * 0.38, u * 0.24, u * 0.13, 0, 0, 6.284); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(-u * 0.09, -u * 0.44, u * 0.085, 0, 6.284); ctx.fill(); // head
  poly(ctx, [[-u * 0.20, -u * 0.30], [-u * 0.17, -u * 0.42], [u * 0.0, -u * 0.42], [u * 0.02, -u * 0.30]], dark); // shoulders
  ctx.strokeStyle = tealDark; ctx.lineWidth = u * 0.03;
  ctx.beginPath(); ctx.moveTo(0, -u * 0.64); ctx.lineTo(0, -u * 0.28); ctx.stroke();

  // Twin floats on their struts.
  for (const s of [-1, 1]) {
    const fx = s * u * 0.55;
    const grad = ctx.createLinearGradient(fx - u * 0.13, 0, fx + u * 0.13, 0);
    grad.addColorStop(0, tealDark); grad.addColorStop(0.5, teal); grad.addColorStop(1, tealDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - u * 0.13, u * 0.44);
    ctx.quadraticCurveTo(fx - u * 0.15, u * 0.86, fx, u * 0.94);
    ctx.quadraticCurveTo(fx + u * 0.15, u * 0.86, fx + u * 0.13, u * 0.44);
    ctx.quadraticCurveTo(fx, u * 0.36, fx - u * 0.13, u * 0.44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = red;
    ctx.fillRect(fx - u * 0.13, u * 0.52, u * 0.26, u * 0.07);
  }
  ctx.strokeStyle = dark; ctx.lineWidth = u * 0.04;
  ctx.beginPath(); ctx.moveTo(-u * 0.55, u * 0.55); ctx.lineTo(u * 0.55, u * 0.55); ctx.stroke();

  // Propeller blur disc peeking past the nose, plus exhaust shimmer.
  const blur = 0.10 + plane.throttle * 0.22;
  ctx.fillStyle = `rgba(40,42,52,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, -u * 0.70, u * 0.82, u * 0.22, 0, 0, 6.284); ctx.fill();
  const bladeA = time * (14 + plane.throttle * 46);
  ctx.strokeStyle = `rgba(30,30,40,${0.25 + plane.throttle * 0.4})`;
  ctx.lineWidth = u * 0.05;
  for (let i = 0; i < 2; i++) {
    const a = bladeA + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * u * 0.80, -u * 0.70 + Math.sin(a) * u * 0.20);
    ctx.lineTo(-Math.cos(a) * u * 0.80, -u * 0.70 - Math.sin(a) * u * 0.20);
    ctx.stroke();
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = (time % 1.4) < 0.08 ? 1 : 0.25;
  for (const [lx, ly, col] of [[-u * 2.48, -u * 0.70, '#ff5545'], [u * 2.48, -u * 0.70, '#4dff88'], [0, -u * 0.98, '#ffffff']]) {
    ctx.fillStyle = col;
    ctx.globalAlpha = col === '#ffffff' ? strobe : 0.9;
    ctx.beginPath(); ctx.arc(lx, ly, u * 0.055, 0, 6.284); ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(lx, ly, u * 0.16, 0, 6.284); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Cockpit view: glareshield, six lit gauges, yoke and the nose ahead.
export function drawCockpit(ctx, view, plane, time) {
  const { w, h } = view;
  // Nose and prop arc.
  ctx.save();
  ctx.translate(w / 2, h * 0.86);
  ctx.rotate(plane.roll * 0.35);
  const nose = ctx.createLinearGradient(0, -h * 0.30, 0, 0);
  nose.addColorStop(0, '#e9dcbf'); nose.addColorStop(1, '#a98f66');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(-w * 0.16, 0);
  ctx.quadraticCurveTo(-w * 0.10, -h * 0.24, 0, -h * 0.27);
  ctx.quadraticCurveTo(w * 0.10, -h * 0.24, w * 0.16, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(35,37,48,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.27, w * 0.17, h * 0.05, 0, 0, 6.284); ctx.fill();
  ctx.restore();

  // Panel.
  const panelY = h * 0.76;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#333a48'); panel.addColorStop(1, '#171b26');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, panelY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.045, w, panelY + h * 0.05);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.045, w, panelY + h * 0.05);
  ctx.stroke();

  const gauges = [
    ['KT', plane.speed / 160, Math.round(plane.speed)],
    ['ALT', (plane.y % 1000) / 1000, Math.round(plane.y)],
    ['VSI', 0.5 + plane.vspeed / 24, (plane.vspeed >= 0 ? '+' : '') + plane.vspeed.toFixed(1)],
    ['HDG', ((plane.heading % 360) + 360) % 360 / 360, String(Math.round(((plane.heading % 360) + 360) % 360)).padStart(3, '0')],
    ['FUEL', plane.fuel / 100, Math.round(plane.fuel) + '%'],
    ['RPM', plane.throttle, Math.round(plane.throttle * 24) + '00'],
  ];
  const gr = Math.min(w, h) * 0.062;
  gauges.forEach(([label, frac, value], i) => {
    const gx = w * (0.20 + i * 0.12), gy = h * 0.885;
    ctx.fillStyle = '#0d1018';
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 6.284); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 6.284); ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t / 10 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(230,236,248,0.8)'; ctx.lineWidth = t % 5 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gr * 0.82, gy + Math.sin(a) * gr * 0.82);
      ctx.lineTo(gx + Math.cos(a) * gr * 0.95, gy + Math.sin(a) * gr * 0.95);
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * gr * 0.78, gy + Math.sin(na) * gr * 0.78); ctx.stroke();
    ctx.fillStyle = '#e8edf8'; ctx.textAlign = 'center';
    ctx.font = `700 ${gr * 0.34}px system-ui, sans-serif`;
    ctx.fillText(String(value), gx, gy + gr * 0.52);
    ctx.fillStyle = 'rgba(200,210,230,0.75)';
    ctx.font = `600 ${gr * 0.26}px system-ui, sans-serif`;
    ctx.fillText(label, gx, gy - gr * 0.34);
  });

  // Yoke, turning with roll input.
  ctx.save();
  ctx.translate(w * 0.5, h * 1.02);
  ctx.rotate(plane.rollInput * 0.55);
  ctx.strokeStyle = '#0d1018'; ctx.lineWidth = h * 0.028; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.13); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.085, -h * 0.20);
  ctx.quadraticCurveTo(0, -h * 0.115, w * 0.085, -h * 0.20);
  ctx.stroke();
  ctx.restore();

  // Compass card on the glareshield.
  ctx.fillStyle = 'rgba(13,16,24,0.85)';
  const cw = w * 0.30, ch = h * 0.038;
  ctx.beginPath(); ctx.roundRect(w / 2 - cw / 2, h * 0.705, cw, ch, 8); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
  ctx.font = `700 ${ch * 0.62}px system-ui, sans-serif`;
  const hdg = ((plane.heading % 360) + 360) % 360;
  const card = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(hdg / 45) % 8];
  ctx.fillText(`${card}  ${String(Math.round(hdg)).padStart(3, '0')}°`, w / 2, h * 0.705 + ch * 0.72);
  void time;
}
