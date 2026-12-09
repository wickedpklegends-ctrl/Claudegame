// PROTOTYPE - NOT FOR PRODUCTION
// Every texture is painted in code on a canvas: concrete, tile, brick, two-tone 1940s paint,
// dirt, metal, blood, paper notes. Nothing is loaded from disk.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const cache = {};
  let ts = 777;
  function r() { ts = (ts + 0x6D2B79F5) | 0; let t = Math.imul(ts ^ (ts >>> 15), ts | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function noise(g, w, h, n, a, dark) {
    for (let i = 0; i < n; i++) {
      const v = dark ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${r() * a})`;
      const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
    }
  }
  function blotches(g, w, h, n, col, rmax) {
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, rr = 8 + r() * rmax;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
  }
  function cracks(g, w, h, n, col) {
    g.strokeStyle = col; g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
  }
  function drips(g, w, top, len, n, col) {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { const x = r() * w, l = len * (0.3 + r()); g.fillRect(x, top, 1 + r() * 2, l); }
  }
  const painters = {
    concrete(g, w, h) {
      g.fillStyle = '#6c6a63'; g.fillRect(0, 0, w, h);
      noise(g, w, h, 4000, 0.25, true); noise(g, w, h, 2500, 0.12, false);
      blotches(g, w, h, 18, 'rgba(30,28,24,0.35)', 50); cracks(g, w, h, 5, 'rgba(20,20,20,0.6)');
    },
    ceiling(g, w, h) {
      g.fillStyle = '#4a4843'; g.fillRect(0, 0, w, h);
      noise(g, w, h, 3000, 0.3, true); blotches(g, w, h, 14, 'rgba(70,50,20,0.4)', 60);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
    },
    tile(g, w, h) { // cracked off-white floor tiles, grimy grout
      g.fillStyle = '#8f8c7c'; g.fillRect(0, 0, w, h);
      const n = 8, s = w / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = 150 + r() * 30; g.fillStyle = `rgb(${v},${v - 4},${v - 18})`;
        g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
      }
      noise(g, w, h, 3000, 0.25, true); blotches(g, w, h, 16, 'rgba(50,40,25,0.45)', 40); cracks(g, w, h, 6, 'rgba(30,30,30,0.7)');
    },
    labtile(g, w, h) { // pale green clinical tiles
      g.fillStyle = '#4f5f55'; g.fillRect(0, 0, w, h);
      const n = 8, s = w / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = r() * 18; g.fillStyle = `rgb(${120 + v},${148 + v},${132 + v})`;
        g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
      }
      noise(g, w, h, 3000, 0.3, true); blotches(g, w, h, 12, 'rgba(40,50,30,0.5)', 50); cracks(g, w, h, 6, 'rgba(20,30,20,0.7)');
    },
    dirt(g, w, h) {
      g.fillStyle = '#3d362b'; g.fillRect(0, 0, w, h);
      noise(g, w, h, 6000, 0.35, true); noise(g, w, h, 3000, 0.1, false);
      blotches(g, w, h, 20, 'rgba(70,60,40,0.4)', 40); blotches(g, w, h, 10, 'rgba(20,25,15,0.5)', 50);
      for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${90 + r() * 40},${85 + r() * 30},${70},0.6)`; g.fillRect(r() * w, r() * h, 2, 2); }
    },
    metal(g, w, h) { // diamond plate
      g.fillStyle = '#4c4f52'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(160,165,170,0.35)';
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) { g.save(); g.translate(x, y); g.rotate(0.7); g.fillRect(-5, -1.5, 10, 3); g.restore(); }
      noise(g, w, h, 2500, 0.3, true); blotches(g, w, h, 14, 'rgba(90,40,10,0.45)', 40);
    },
    paint(g, w, h) { // 1940s institutional two-tone: dark green below, pale above, grime drips
      g.fillStyle = '#9a9a82'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3d4a38'; g.fillRect(0, h * 0.62, w, h * 0.38);
      g.fillStyle = '#26301f'; g.fillRect(0, h * 0.6, w, h * 0.025);
      noise(g, w, h, 3500, 0.2, true); blotches(g, w, h, 14, 'rgba(60,50,30,0.35)', 50);
      drips(g, w, h * 0.1, h * 0.3, 40, 'rgba(50,40,25,0.25)');
      for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(110,105,90,0.8)'; const x = r() * w, y = r() * h * 0.55; g.fillRect(x, y, 10 + r() * 30, 6 + r() * 14); } // peeling
    },
    brick(g, w, h) {
      g.fillStyle = '#2e2622'; g.fillRect(0, 0, w, h);
      const bh = h / 16, bw = w / 4;
      for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) {
        const v = r() * 30; g.fillStyle = `rgb(${88 + v},${48 + v * 0.6},${38 + v * 0.4})`;
        g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 2, y * bh + 2, bw - 4, bh - 4);
      }
      noise(g, w, h, 4000, 0.3, true); blotches(g, w, h, 12, 'rgba(10,10,10,0.5)', 50);
    },
    walltile(g, w, h) { // lab walls: glazed tile to shoulder, concrete above
      painters.concrete(g, w, h);
      const n = 8, s = w / n, top = h * 0.45;
      for (let y = top; y < h; y += s / 1.5) for (let x = 0; x < n; x++) {
        const v = r() * 15; g.fillStyle = `rgb(${170 + v},${190 + v},${178 + v})`;
        g.fillRect(x * s + 1.5, y + 1.5, s - 3, s / 1.5 - 3);
      }
      noise(g, w, h, 2500, 0.25, true); drips(g, w, top, h * 0.3, 25, 'rgba(60,40,20,0.3)');
    },
    wood(g, w, h) {
      g.fillStyle = '#5a3f26'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${30 + r() * 30},${18 + r() * 15},8,0.5)`; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 8, w * 0.6, y - r() * 8, w, y + r() * 4); g.stroke(); }
      noise(g, w, h, 1500, 0.2, true);
    },
    crate(g, w, h) { // the Mystery Crate's stencilled lid
      painters.wood(g, w, h);
      g.strokeStyle = '#2a1a0c'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke();
      g.fillStyle = 'rgba(210,200,170,0.85)'; g.font = 'bold 44px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('SITE 9', w / 2, h * 0.3); g.font = 'bold 80px serif'; g.fillText('?', w / 2, h * 0.62);
      g.font = '22px serif'; g.fillText('DO NOT OPEN', w / 2, h * 0.88);
    },
    blood(g, w, h) {
      g.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, d = r() * w * 0.32, rr = 6 + r() * 26;
        g.fillStyle = `rgba(${70 + r() * 40},0,0,${0.5 + r() * 0.4})`;
        g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = w * (0.3 + r() * 0.2); g.fillStyle = 'rgba(90,0,0,0.8)'; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + r() * 3, 0, 7); g.fill(); }
    },
    crack(g, w, h) { // the hidden wall's cracked plaster
      painters.walltile(g, w, h);
      g.strokeStyle = 'rgba(10,10,10,0.9)'; g.lineWidth = 2;
      for (let k = 0; k < 9; k++) { let x = w / 2, y = h / 2; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 8; i++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(w / 2, h / 2, 14, 0, 7); g.fill();
    },
    paper(g, w, h) {
      g.fillStyle = '#c9bf9e'; g.fillRect(0, 0, w, h);
      noise(g, w, h, 1500, 0.15, true); blotches(g, w, h, 5, 'rgba(110,80,30,0.3)', 30);
      g.strokeStyle = 'rgba(40,40,60,0.7)'; g.lineWidth = 1.5;
      for (let y = 26; y < h - 14; y += 14) { g.beginPath(); g.moveTo(14, y); for (let x = 14; x < w - 14; x += 6) g.lineTo(x, y + (r() - 0.5) * 4); g.stroke(); }
    },
    chalk(g, w, h) { // wall-buy board
      painters.wood(g, w, h);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, h);
    },
    reforged(g, w, h) { // upgraded guns: dark metal with violet veins
      g.fillStyle = '#1b1622'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(190,90,255,0.9)'; g.lineWidth = 2;
      for (let k = 0; k < 14; k++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
      noise(g, w, h, 1500, 0.3, true);
    },
  };
  S9.texture = function (name, repeat) {
    const key = name + (repeat ? ':' + repeat : '');
    if (cache[key]) return cache[key];
    const [c, g] = canvas(256, 256);
    painters[name](g, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (repeat) t.repeat.set(repeat, repeat);
    cache[key] = t; return t;
  };
  // A label painted on a canvas texture, for wall-buy boards and machine signs.
  S9.labelTexture = function (lines, opts) {
    opts = opts || {};
    const [c, g] = canvas(opts.w || 256, opts.h || 128);
    if (opts.bg) { g.fillStyle = opts.bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = opts.colour || '#e8dcc0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = (i === 0 ? 'bold ' : '') + (opts.size || 30) / (i ? 1.4 : 1) + 'px serif'; g.fillText(l, c.width / 2, (c.height / (lines.length + 1)) * (i + 1)); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();
