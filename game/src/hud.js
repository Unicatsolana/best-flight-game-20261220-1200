// hud.js — lit instruments over the chase view: altitude, speed and
// heading tapes, fuel and hull bars, a variometer, the valley minimap,
// and the courier drawn big enough to read its bank at a glance.
'use strict';

function drawCourier(ctx, cx, cy, plane, now) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.9);
  const bob = Math.sin(now * 0.004) * 3;
  ctx.translate(0, bob - plane.pitch * 60);
  // long glider wing with orange tips
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#e8641e');
  wingGrad.addColorStop(0.18, '#f4f1e6');
  wingGrad.addColorStop(0.82, '#f4f1e6');
  wingGrad.addColorStop(1, '#e8641e');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-262, 14); ctx.lineTo(-30, -6); ctx.lineTo(30, -6); ctx.lineTo(262, 14);
  ctx.lineTo(238, 30); ctx.lineTo(-238, 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,50,60,.55)'; ctx.lineWidth = 2; ctx.stroke();
  // fuselage, tapered to the tail
  const bodyGrad = ctx.createLinearGradient(0, -34, 0, 46);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.55, '#dfe6ea');
  bodyGrad.addColorStop(1, '#9fb2bd');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.quadraticCurveTo(26, -18, 20, 26);
  ctx.quadraticCurveTo(14, 58, 0, 78);
  ctx.quadraticCurveTo(-14, 58, -20, 26);
  ctx.quadraticCurveTo(-26, -18, 0, -40);
  ctx.fill(); ctx.stroke();
  // canopy with the pilot's helmet inside
  ctx.fillStyle = '#17384f';
  ctx.beginPath(); ctx.ellipse(0, -8, 15, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(150,210,240,.75)';
  ctx.beginPath(); ctx.ellipse(-5, -16, 6, 12, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(0, 2, 7, 0, Math.PI * 2); ctx.fill();
  // orange cheatline and cargo pod
  ctx.fillStyle = '#e8641e';
  ctx.fillRect(-19, 30, 38, 7);
  ctx.fillStyle = '#c75114';
  ctx.beginPath(); ctx.ellipse(0, 52, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  // T-tail
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.moveTo(-72, 84); ctx.lineTo(72, 84); ctx.lineTo(58, 98); ctx.lineTo(-58, 98);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8641e';
  ctx.beginPath();
  ctx.moveTo(-5, 62); ctx.lineTo(5, 62); ctx.lineTo(5, 92); ctx.lineTo(-5, 92);
  ctx.closePath(); ctx.fill();
  // propeller blur, faster with throttle
  if (plane.fuel > 0 && plane.throttle > 0.03) {
    ctx.save();
    ctx.translate(0, -42);
    ctx.fillStyle = 'rgba(30,40,50,' + (0.10 + plane.throttle * 0.16) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0, 58, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, min, max, unit, danger) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,22,34,.88)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8b13c'; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.strokeStyle = i >= 8 && danger ? '#e8452c' : '#cfe3ee';
    ctx.lineWidth = 2; ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * (r - 12), y + Math.sin(na) * (r - 12));
  ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px Verdana';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x, y + r * 0.52);
  ctx.font = 'bold 10px Verdana';
  ctx.fillStyle = '#9fc6da';
  ctx.fillText(label + ' ' + unit, x, y + r * 0.52 + 14);
  ctx.restore();
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = 'rgba(10,22,34,.82)';
  ctx.fillRect(x - 4, y - 16, w + 8, 40);
  ctx.fillStyle = '#cfe3ee';
  ctx.font = 'bold 11px Verdana';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(x, y + 2, w, 12);
  ctx.fillStyle = frac < 0.25 ? '#e8452c' : color;
  ctx.fillRect(x, y + 2, w * Math.max(0, Math.min(1, frac)), 12);
}

function drawHud(ctx, W, H, plane, sortie, now) {
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  // heading tape across the top
  ctx.fillStyle = 'rgba(10,22,34,.78)';
  ctx.fillRect(W / 2 - 260, 14, 520, 44);
  ctx.strokeStyle = '#e8b13c'; ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 260, 14, 520, 44);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (headingDeg % 15)) * 4.1;
    ctx.fillStyle = names[deg] ? '#ffb02e' : '#cfe3ee';
    ctx.font = names[deg] ? 'bold 19px Verdana' : 'bold 12px Verdana';
    ctx.fillText(names[deg] || String(deg), x, 44);
  }
  ctx.fillStyle = '#e8452c';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 58); ctx.lineTo(W / 2 + 8, 58); ctx.lineTo(W / 2, 70);
  ctx.closePath(); ctx.fill();

  // mission banner
  ctx.fillStyle = 'rgba(10,22,34,.82)';
  ctx.fillRect(22, 16, 470, 62);
  ctx.strokeStyle = '#e8641e'; ctx.lineWidth = 2;
  ctx.strokeRect(22, 16, 470, 62);
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 17px Verdana';
  ctx.textAlign = 'left';
  ctx.fillText('THERMAL COURIER', 38, 42);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Verdana';
  ctx.fillText(SORTIE[Math.min(2, sortie.stage)].label, 38, 64);

  // score and clock
  const secs = Math.floor((now - sortie.startedAt) / 1000);
  ctx.fillStyle = 'rgba(10,22,34,.82)';
  ctx.fillRect(W - 252, 16, 230, 62);
  ctx.strokeStyle = '#e8b13c';
  ctx.strokeRect(W - 252, 16, 230, 62);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px Verdana';
  ctx.textAlign = 'right';
  ctx.fillText(sortie.score + ' PTS', W - 38, 46);
  ctx.font = 'bold 13px Verdana';
  ctx.fillStyle = '#9fc6da';
  ctx.fillText('SORTIE ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), W - 38, 68);

  // big digital alt / speed / heading readouts, readable shrunk
  ctx.textAlign = 'left';
  const readout = (x, y, label, value) => {
    ctx.fillStyle = 'rgba(10,22,34,.85)';
    ctx.fillRect(x, y, 196, 58);
    ctx.strokeStyle = '#3f7d9e'; ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 196, 58);
    ctx.fillStyle = '#9fc6da';
    ctx.font = 'bold 12px Verdana';
    ctx.fillText(label, x + 14, y + 22);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 27px Verdana';
    ctx.fillText(value, x + 14, y + 50);
  };
  readout(22, 96, 'ALTITUDE', Math.round(plane.alt * 3.28) + ' FT');
  readout(22, 164, 'AIRSPEED', Math.round(plane.speed * 1.94) + ' KT');
  readout(22, 232, 'HEADING', String(Math.round(headingDeg)).padStart(3, '0') + '°');

  // variometer: the thermal tell
  const vx = W - 108, vy = 120;
  ctx.fillStyle = 'rgba(10,22,34,.85)';
  ctx.fillRect(vx - 62, vy - 12, 150, 196);
  ctx.strokeStyle = plane.lift > 1 ? '#57d977' : '#3f7d9e';
  ctx.lineWidth = 3;
  ctx.strokeRect(vx - 62, vy - 12, 150, 196);
  ctx.fillStyle = '#9fc6da';
  ctx.font = 'bold 12px Verdana';
  ctx.textAlign = 'center';
  ctx.fillText('VARIO M/S', vx + 13, vy + 10);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(vx - 8, vy + 24, 42, 128);
  const vFrac = Math.max(-1, Math.min(1, plane.vario / 10));
  ctx.fillStyle = plane.vario >= 0 ? '#57d977' : '#e8452c';
  const midY = vy + 88;
  ctx.fillRect(vx - 8, Math.min(midY, midY - vFrac * 62), 42, Math.abs(vFrac * 62));
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 25px Verdana';
  ctx.fillText((plane.vario >= 0 ? '+' : '') + plane.vario.toFixed(1), vx + 13, vy + 178);
  if (plane.lift > 1) {
    ctx.fillStyle = '#57d977';
    ctx.font = 'bold 14px Verdana';
    ctx.fillText('THERMAL LIFT — FREE', vx + 13, vy + 200);
  }

  // fuel and hull: the two budgets every decision spends
  bar(ctx, 26, H - 118, 240, 'FUEL — ENGINE ESCAPE ONLY', plane.fuel / 100, '#ffb02e');
  bar(ctx, 26, H - 66, 240, 'HULL', plane.hull / 100, '#57d977');
  bar(ctx, W - 276, H - 66, 240, 'THROTTLE', plane.throttle, '#e8641e');

  gauge(ctx, W - 330, H - 92, 58, 'ALT', plane.alt * 3.28, 0, 4600, 'FT', false);
  gauge(ctx, W - 460, H - 92, 58, 'SPEED', plane.speed * 1.94, 0, 175, 'KT', true);

  if (plane.stalled) {
    ctx.fillStyle = 'rgba(180,30,20,.9)';
    ctx.fillRect(W / 2 - 150, 128, 300, 42);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN', W / 2, 157);
  }
  if (sortie.message && now < sortie.messageUntil) {
    ctx.fillStyle = 'rgba(10,22,34,.88)';
    ctx.fillRect(W / 2 - 320, H - 196, 640, 48);
    ctx.strokeStyle = '#57d977'; ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 320, H - 196, 640, 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText(sortie.message, W / 2, H - 164);
  }
}

function drawMinimap(ctx, W, H, plane, sortie) {
  const mw = 190, mh = 250, mx = W - mw - 22, my = 330;
  ctx.fillStyle = 'rgba(10,30,24,.86)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#57d977'; ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  const px = (x) => mx + mw / 2 + x * 0.055;
  const pz = (z) => my + mh - 18 - (z + 1600) * 0.026;
  ctx.fillStyle = '#9fc6da';
  ctx.font = 'bold 11px Verdana';
  ctx.textAlign = 'left';
  ctx.fillText('VALLEY CHART', mx + 10, my + 18);
  for (const t of WORLD.thermals) {
    ctx.strokeStyle = 'rgba(87,217,119,.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px(t.x), pz(t.z), t.radius * 0.055, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const ring of RINGS) {
    ctx.fillStyle = ring.done ? '#57d977' : '#ffb02e';
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8641e';
  ctx.fillRect(px(DROP_ZONE.x) - 9, pz(DROP_ZONE.z) - 9, 18, 18);
  ctx.fillStyle = '#fff';
  ctx.fillRect(px(WORLD.runway.x) - 4, pz(450) - 16, 8, 32);
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
