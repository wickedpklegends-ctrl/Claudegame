// PROTOTYPE - NOT FOR PRODUCTION
// The 2D layer over the 3D view: the HUD in play, and every menu screen. Every icon is drawn
// with canvas paths, never an emoji or a font symbol.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const SERIF = 'Georgia, "Times New Roman", serif';
  const MONO = '"Courier New", monospace';
  let ctx, W, H;
  const H_ = S9.hud = {};
  H_.init = (c, w, h) => { ctx = c; W = w; H = h; };

  function txt(s, x, y, size, col, align, font, weight) {
    ctx.font = `${weight || ''} ${size}px ${font || SERIF}`; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
  }
  function shadowTxt(s, x, y, size, col, align, font, weight) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; txt(s, x, y, size, col, align, font, weight); ctx.restore();
  }
  function wrap(s, maxW, size, font) {
    ctx.font = `${size}px ${font || SERIF}`; const words = s.split(' '), lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); return lines;
  }
  H_.wrap = wrap;

  // ---- Drawn icons ---------------------------------------------------------------------------------
  function perkIcon(x, y, r, perk) {
    const p = S9.PERKS[perk];
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#16120e'; ctx.strokeStyle = p.colour; ctx.lineWidth = 3;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.colour; ctx.strokeStyle = p.colour; ctx.lineWidth = 2.5; const s = r * 0.55;
    ctx.beginPath();
    switch (p.glyph) {
      case 'shield': ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, -s * 0.6); ctx.lineTo(s * 0.7, s * 0.3); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, s * 0.3); ctx.lineTo(-s * 0.85, -s * 0.6); ctx.closePath(); ctx.fill(); break;
      case 'hand': ctx.fillRect(-s * 0.55, -s * 0.1, s * 1.1, s * 0.9); for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.55 + i * s * 0.29, -s, s * 0.22, s); ctx.fillRect(s * 0.5, -s * 0.2, s * 0.4, s * 0.22); break;
      case 'boot': ctx.moveTo(-s * 0.4, -s); ctx.lineTo(s * 0.15, -s); ctx.lineTo(s * 0.15, s * 0.2); ctx.lineTo(s, s * 0.45); ctx.lineTo(s, s * 0.85); ctx.lineTo(-s * 0.4, s * 0.85); ctx.closePath(); ctx.fill(); break;
      case 'bolt': ctx.moveTo(s * 0.2, -s); ctx.lineTo(-s * 0.6, s * 0.15); ctx.lineTo(-s * 0.05, s * 0.15); ctx.lineTo(-s * 0.25, s); ctx.lineTo(s * 0.6, -s * 0.2); ctx.lineTo(s * 0.05, -s * 0.2); ctx.closePath(); ctx.fill(); break;
      case 'heart': ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(-s * 1.3, 0, -s * 0.7, -s * 1.1, 0, -s * 0.4); ctx.bezierCurveTo(s * 0.7, -s * 1.1, s * 1.3, 0, 0, s * 0.9); ctx.fill(); break;
    }
    ctx.restore();
  }
  H_.perkIcon = perkIcon;
  function grenadeIcon(x, y, on) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = on ? '#6a7a4a' : 'rgba(80,80,70,0.35)'; ctx.strokeStyle = on ? '#c8c0a0' : 'rgba(120,120,100,0.4)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 3, 7, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(-3, -10, 6, 5); ctx.beginPath(); ctx.arc(5, -8, 4, 0, Math.PI * 1.5); ctx.stroke();
    ctx.restore();
  }
  function powerupIcon(x, y, id, alpha) {
    const c = S9.POWERUPS[id].colour; ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath();
    if (id === 'deadeye') { ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); }
    else if (id === 'doublepay') { ctx.arc(-5, 0, 9, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(5, 0, 9, 0, 7); ctx.stroke(); }
    ctx.restore();
  }

  // ---- The HUD in play --------------------------------------------------------------------------------
  H_.drawPlay = function (g, locked) {
    const P = g.player, s = P.stats(), w = P.weapon;
    // the dark at the edges, red when hurt
    const low = 1 - P.health / P.maxHealth;
    const hurt = Math.min(1, g.hurtFlash * 0.9 + Math.max(0, low - 0.35) * 1.3);
    let gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (hurt > 0.01) {
      gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.8);
      gr.addColorStop(0, 'rgba(120,0,0,0)'); gr.addColorStop(1, `rgba(150,0,0,${0.75 * hurt})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    // which way the hit came from
    const fwd = Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw));
    for (const h of g.hurtDirs) {
      const rel = U.wrapAngle(h.a - fwd), a = -rel - Math.PI / 2;
      ctx.strokeStyle = `rgba(220,20,10,${0.9 * (1 - h.t / 1.2)})`; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 150, a - 0.35, a + 0.35); ctx.stroke();
    }
    if (g.blackFlash > 0) { ctx.fillStyle = `rgba(255,240,220,${g.blackFlash * 0.8})`; ctx.fillRect(0, 0, W, H); }
    // the sniper's scope
    if (s.scope && P.ads > 0.92) {
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, H * 0.42, 0, Math.PI * 2, true); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - H * 0.42, H / 2); ctx.lineTo(W / 2 + H * 0.42, H / 2); ctx.moveTo(W / 2, H / 2 - H * 0.42); ctx.lineTo(W / 2, H / 2 + H * 0.42); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W / 2, H / 2 + 20); ctx.lineTo(W / 2, H / 2 + H * 0.42); ctx.stroke();
    } else if (P.ads < 0.6 && !P.sprinting) { // the crosshair opens with the spread
      const gap = 8 + Math.tan(P.spread(s) * Math.PI / 180) * 520 * (1 - P.ads);
      ctx.strokeStyle = 'rgba(235,230,215,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - gap - 9, H / 2); ctx.lineTo(W / 2 - gap, H / 2); ctx.moveTo(W / 2 + gap, H / 2); ctx.lineTo(W / 2 + gap + 9, H / 2);
      ctx.moveTo(W / 2, H / 2 - gap - 9); ctx.lineTo(W / 2, H / 2 - gap); ctx.moveTo(W / 2, H / 2 + gap); ctx.lineTo(W / 2, H / 2 + gap + 9); ctx.stroke();
    }
    if (g.hitmark > 0) {
      const a = Math.min(1, g.hitmark / 0.12), k = g.hitmarkKill;
      ctx.strokeStyle = k ? `rgba(230,40,30,${a})` : `rgba(255,255,255,${a})`; ctx.lineWidth = k ? 3 : 2;
      ctx.beginPath(); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(W / 2 + dx * 6, H / 2 + dy * 6); ctx.lineTo(W / 2 + dx * 14, H / 2 + dy * 14); } ctx.stroke();
    }
    // round, bottom left: hand-painted red numerals
    const R = g.director.round;
    const flash = g.roundFlash > 0 ? Math.abs(Math.sin(g.roundFlash * 4)) : 0;
    const rc = g.director.mutant ? '#a040d0' : `rgb(${150 + flash * 100},${20 + flash * 200},${15 + flash * 190})`;
    ctx.save(); ctx.shadowColor = 'rgba(100,0,0,0.9)'; ctx.shadowBlur = 18; txt(R > 0 ? String(R) : '', 44, H - 70, 104, rc, 'left', SERIF, 'bold'); ctx.restore();
    // points
    const px = 44, py = H - 160;
    ctx.fillStyle = 'rgba(10,8,6,0.65)'; ctx.fillRect(px - 10, py - 22, 170, 44);
    ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = 1.5; ctx.strokeRect(px - 10, py - 22, 170, 44);
    shadowTxt(String(g.points), px + 150, py + 1, 30, g.powerups.active.doublepay > 0 ? '#ffd060' : '#e8dcc0', 'right', SERIF, 'bold');
    (g.pointPops || []).forEach((p, i) => { ctx.globalAlpha = 1 - p.t / 0.9; shadowTxt('+' + p.n, px + 175 + (i % 3) * 8, py - 4 - p.t * 40, 20, '#f0d070', 'left', SERIF, 'bold'); ctx.globalAlpha = 1; });
    // perks, above the points
    P.perks.forEach((id, i) => perkIcon(px + 14 + i * 42, py - 52, 17, id));
    // ammo, bottom right
    const ax = W - 40, ay = H - 60;
    const magLow = w.mag <= Math.ceil(s.mag * 0.2);
    shadowTxt(String(w.mag), ax - 110, ay, 52, magLow ? '#e04030' : '#e8dcc0', 'right', SERIF, 'bold');
    shadowTxt('/ ' + w.reserve, ax - 100, ay + 6, 28, '#a89c80', 'left', SERIF);
    shadowTxt(s.name, ax, ay - 46, 22, s.upgraded ? S9.TIER_COLOUR[s.tier] : '#c8bfa0', 'right', SERIF, 'italic');
    for (let i = 0; i < tune.grenades_max; i++) grenadeIcon(ax - 8 - i * 22, ay - 82, i < P.grenades);
    if (P.weapons.length > 1) { const o = P.weapons[(P.cur + 1) % 2]; shadowTxt(S9.weaponStats(o.id, o.upgraded).name + '  ' + o.mag + '/' + o.reserve, ax, ay - 112, 15, '#7a7060', 'right'); }
    if (w.mag === 0 && w.reserve === 0) shadowTxt('NO AMMO', W / 2, H / 2 + 60, 20, '#e04030', 'center', SERIF, 'bold');
    else if (w.mag === 0 && !P.reload) shadowTxt('Press R to reload', W / 2, H / 2 + 60, 20, '#e8dcc0', 'center');
    // active power-ups
    const act = Object.keys(g.powerups.active).filter(k => g.powerups.active[k] > 0);
    act.forEach((k, i) => { const t = g.powerups.active[k]; const x = W / 2 - (act.length - 1) * 30 + i * 60; powerupIcon(x, H - 50, k, t < 5 ? (Math.sin(t * 12) > 0 ? 1 : 0.3) : 1); shadowTxt(Math.ceil(t) + '', x, H - 16, 14, '#e8dcc0', 'center'); });
    // what you can use, and what it costs
    if (g.prompt && !g.reading) {
      ctx.font = `20px ${SERIF}`; const tw = Math.min(W - 80, ctx.measureText(g.prompt).width + 40);
      ctx.fillStyle = 'rgba(8,6,4,0.7)'; ctx.fillRect(W / 2 - tw / 2, H / 2 + 92, tw, 36);
      shadowTxt(g.prompt, W / 2, H / 2 + 110, 20, '#efe4c8', 'center');
      if (g.repairing > 0 && g.focus && g.focus.kind === 'window') { ctx.fillStyle = '#6a5a3a'; ctx.fillRect(W / 2 - 80, H / 2 + 134, 160, 6); ctx.fillStyle = '#e8dcc0'; ctx.fillRect(W / 2 - 80, H / 2 + 134, 160 * Math.min(1, g.repairing), 6); }
    }
    // announcements
    g.messages.slice(-3).forEach((m, i) => {
      const a = Math.min(1, m.t * 4, (m.dur - m.t) * 2);
      ctx.globalAlpha = Math.max(0, a); shadowTxt(m.text, W / 2, 150 + i * 44, 34, m.colour, 'center', SERIF, 'bold'); ctx.globalAlpha = 1;
    });
    // the radio transmission's subtitles
    if (g.subtitle) { const s2 = g.subtitle, i = Math.min(s2.lines.length - 1, Math.floor(s2.t / (s2.dur / s2.lines.length))); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 420, H - 150, 840, 40); shadowTxt(s2.lines[i], W / 2, H - 130, 19, '#ffe08a', 'center', SERIF, 'italic'); }
    // a note being read
    if (g.reading) {
      const o = g.reading, bw = 520, lines = wrap(o.text, bw - 60, 20), bh = 110 + lines.length * 28;
      ctx.fillStyle = '#c9bf9e'; ctx.fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh); ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
      txt(o.title, W / 2, H / 2 - bh / 2 + 34, 22, '#2a1a10', 'center', SERIF, 'bold');
      lines.forEach((l, i) => txt(l, W / 2 - bw / 2 + 30, H / 2 - bh / 2 + 76 + i * 28, 20, '#2a2018', 'left', SERIF, 'italic'));
      txt('E to close', W / 2, H / 2 + bh / 2 - 18, 15, '#5a4a30', 'center');
    }
    if (P.downed) { ctx.fillStyle = 'rgba(20,40,90,0.35)'; ctx.fillRect(0, 0, W, H); shadowTxt('Getting back up...', W / 2, H / 2, 30, '#a0c8ff', 'center', SERIF, 'bold'); ctx.fillStyle = '#3a8fd9'; ctx.fillRect(W / 2 - 120, H / 2 + 30, 240 * Math.min(1, P.downT / 3.5), 8); }
    if (!locked) shadowTxt('Click to aim with the mouse', W / 2, 40, 18, '#c8bfa0', 'center');
    if (g.director.state === 'break' && g.director.round > 0) shadowTxt('Next round in ' + Math.ceil(g.director.breakT), 44, H - 210, 16, '#8a8070', 'left');
  };

  // ---- Game over: the scoreboard ----------------------------------------------------------------------------
  H_.drawOver = function (g, best, buttons) {
    const t = g.overT, a = Math.min(1, t / 2);
    ctx.fillStyle = `rgba(30,0,0,${0.75 * a})`; ctx.fillRect(0, 0, W, H);
    if (t < 1.5) { ctx.globalAlpha = Math.min(1, t * 2); shadowTxt('YOU DIED', W / 2, H / 2, 84, '#b01010', 'center', SERIF, 'bold'); ctx.globalAlpha = 1; return; }
    const b = Math.min(1, (t - 1.5) * 2); ctx.globalAlpha = b;
    shadowTxt('YOU DIED', W / 2, 110, 64, '#b01010', 'center', SERIF, 'bold');
    shadowTxt(`You survived ${g.stats.round} round${g.stats.round === 1 ? '' : 's'} at Site 9`, W / 2, 170, 24, '#c8bfa0', 'center', SERIF, 'italic');
    const bx = W / 2 - 300, by = 210, bw = 600, bh = 250;
    ctx.fillStyle = 'rgba(12,9,6,0.85)'; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
    const rows = [['Rounds survived', g.stats.round], ['Kills', g.stats.kills], ['Headshots', g.stats.headshots], ['Points earned', g.stats.earned]];
    rows.forEach(([k, v], i) => { txt(k, bx + 40, by + 48 + i * 50, 26, '#c8bfa0', 'left'); txt(String(v), bx + bw - 40, by + 48 + i * 50, 30, '#efe4c8', 'right', SERIF, 'bold'); });
    if (best) shadowTxt('A new best on this machine', W / 2, by + bh + 34, 22, '#ffd060', 'center', SERIF, 'bold');
    buttons.forEach(btn => drawButton(btn));
    ctx.globalAlpha = 1;
  };
  function drawButton(btn) {
    ctx.fillStyle = btn.hover ? 'rgba(120,20,10,0.85)' : 'rgba(20,14,10,0.85)'; ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = btn.hover ? '#e0a060' : '#6a5a3a'; ctx.lineWidth = 2; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
    txt(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 22, btn.disabled ? '#6a6050' : '#efe4c8', 'center', SERIF, btn.hover ? 'bold' : '');
  }
  H_.drawButton = drawButton;

  // ---- Menus ---------------------------------------------------------------------------------------------
  // items: [{ label, disabled, value?(text) }]; sel: selected index. Returns the hit boxes.
  H_.drawMenu = function (title, sub, items, sel, opts) {
    opts = opts || {};
    const gr = ctx.createLinearGradient(0, 0, W * 0.6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (opts.big) {
      ctx.save(); ctx.shadowColor = 'rgba(160,0,0,0.8)'; ctx.shadowBlur = 24;
      txt('LAST LIGHT', 80, 130, 78, '#d8cfb0', 'left', SERIF, 'bold'); txt('AT SITE 9', 84, 200, 44, '#a01810', 'left', SERIF, 'bold'); ctx.restore();
      txt('A round-based survival horror', 86, 240, 18, '#8a8070', 'left', SERIF, 'italic');
    } else { shadowTxt(title, 80, 120, 52, '#d8cfb0', 'left', SERIF, 'bold'); if (sub) txt(sub, 84, 165, 18, '#8a8070', 'left', SERIF, 'italic'); }
    const boxes = [], y0 = opts.big ? 310 : 220;
    items.forEach((it, i) => {
      const y = y0 + i * 52, on = i === sel;
      const label = it.label + (it.value ? '' : '');
      if (on) { ctx.fillStyle = 'rgba(140,20,10,0.55)'; ctx.fillRect(70, y - 22, 520, 44); ctx.fillStyle = '#c83020'; ctx.fillRect(70, y - 22, 5, 44); }
      txt(label, 90, y, 28, it.disabled ? '#5a544a' : on ? '#fff4dc' : '#c8bfa0', 'left', SERIF, on ? 'bold' : '');
      if (it.value) txt(it.value, 570, y, 24, on ? '#ffd090' : '#a89c80', 'right', SERIF);
      if (it.note) txt(it.note, 90, y + 22, 13, '#7a7060', 'left', SERIF, 'italic');
      boxes.push({ x: 70, y: y - 22, w: 520, h: 44, i });
    });
    if (opts.footer) txt(opts.footer, 80, H - 40, 15, '#7a7060', 'left', SERIF, 'italic');
    return boxes;
  };
  H_.drawLeaderboard = function (rows) {
    H_.drawMenu('LEADERBOARD', 'Your best runs on this machine', [], 0);
    const x = 80, y = 220, cols = [['#', 0], ['Round', 60], ['Kills', 190], ['Headshots', 310], ['Points', 470], ['Date', 620]];
    cols.forEach(([c, dx]) => txt(c, x + dx, y, 18, '#a01810', 'left', SERIF, 'bold'));
    if (!rows.length) txt('No runs yet. Survive a round or two.', x, y + 50, 22, '#8a8070', 'left', SERIF, 'italic');
    rows.slice(0, 10).forEach((r, i) => {
      const yy = y + 40 + i * 34, c = i === 0 ? '#ffd060' : '#c8bfa0';
      [String(i + 1), String(r.round), String(r.kills), String(r.headshots), String(r.earned), r.date].forEach((v, k) => txt(v, x + cols[k][1], yy, 20, c, 'left'));
    });
    txt('Esc or Enter to go back', 80, H - 40, 15, '#7a7060', 'left', SERIF, 'italic');
  };
  H_.drawHowTo = function () {
    H_.drawMenu('HOW TO PLAY', 'Hold out. Spend wisely. Last one more round.', [], 0);
    const lines = [
      ['WASD', 'Move'], ['Mouse', 'Aim (click the screen to grab the mouse)'], ['Left click', 'Shoot'], ['Right click', 'Aim down sights'],
      ['R', 'Reload'], ['E', 'Buy, open, use. Hold at a window to rebuild it'], ['Shift', 'Sprint'], ['Space', 'Jump'],
      ['Ctrl or C', 'Crouch (in a browser Ctrl+W closes the tab: C is safer)'], ['V', 'Knife'], ['G', 'Throw a grenade'], ['1, 2, Q, wheel', 'Switch guns'], ['Esc', 'Pause'], ['M', 'Mute'], ['Arrow keys', 'Look, without a mouse'],
    ];
    lines.forEach(([k, v], i) => { txt(k, 90, 215 + i * 27, 18, '#e0a060', 'left', SERIF, 'bold'); txt(v, 270, 215 + i * 27, 18, '#c8bfa0', 'left'); });
    const tips = ['You start with a pistol and 500 points. Every hit pays 10; a kill pays more; a headshot or a knife kill pays most.',
      'Doors open new rooms, wall guns and machines. The power switch is deep below: it wakes the perk machines and the Reforger.',
      'The Mystery Crate (950) gives a random gun. The Reforger remakes the gun in your hands, three times over: tier I (5000), II (12500), III (25000).',
      'Zombies tear the boards off windows. Hold E to nail them back for points. Every few rounds, something worse comes.',
      'Glowing drops: Resupply, Deadeye, Double Pay, Blackout, Rebuild. And three reels of film are hidden somewhere...'];
    let y = 230; tips.forEach(t => { wrap(t, 470, 17).forEach(l => { txt(l, 730, y, 17, '#a89c80', 'left', SERIF, 'italic'); y += 24; }); y += 12; });
    txt('Esc or Enter to go back', 80, H - 40, 15, '#7a7060', 'left', SERIF, 'italic');
  };
  H_.drawCentre = function (s, size, col) { shadowTxt(s, W / 2, H / 2, size, col, 'center', SERIF, 'bold'); };
  H_.drawFigureNames = function (names, xs, y) { names.forEach((n, i) => shadowTxt(n, xs[i], y, 26, '#e8dcc0', 'center', SERIF, 'bold')); };
})();
