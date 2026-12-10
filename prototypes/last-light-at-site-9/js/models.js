// PROTOTYPE - NOT FOR PRODUCTION
// Every model is built in code from simple solids: zombies (jointed, for procedural animation),
// guns in the hands, machines, power-ups and set dressing. Add a model: a builder here, named
// by the data entry that uses it (enemy.model, weapon.model, perk.shape, power-up id, prop kind).
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const geo = {};
  const G = (key, make) => geo[key] || (geo[key] = make());
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); return o; };
  const box = (w, h, d, m) => mesh(G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m);
  const cyl = (rt, rb, h, m, s = 10) => mesh(G(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s)), m);
  const cap = (r, l, m) => mesh(G(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 3, 7)), m);
  const sph = (r, m, s = 10) => mesh(G(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, s - 2))), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const grp = (...kids) => { const g = new THREE.Group(); kids.forEach(k => g.add(k)); return g; };
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  S9.models = { box, cyl, cap, sph, at, grp };

  // ---- Shared materials ----------------------------------------------------------------
  const M = S9.mats = {
    skin: [lam({ color: 0x7d8a6e }), lam({ color: 0x8c8a80 }), lam({ color: 0x6e6478 }), lam({ color: 0x9a8f78 })],
    uniform: [lam({ color: 0x4a4b32 }), lam({ color: 0x5a5238 }), lam({ color: 0x3c4234 })],
    coat: [lam({ color: 0xb8b4a2 }), lam({ color: 0x9d9a8a })],
    trousers: [lam({ color: 0x3b3a30 }), lam({ color: 0x2c2c2a })],
    boot: lam({ color: 0x1d1712 }),
    blood: lam({ color: 0x4a0606 }),
    gore: lam({ color: 0x6a0d0d }),
    helmet: std({ color: 0x3f4430, roughness: 0.6, metalness: 0.3 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xffb030 }),
    eyeMutant: new THREE.MeshBasicMaterial({ color: 0xd070ff }),
    mutantSkin: lam({ color: 0x4a3a52 }),
    mutantVein: std({ color: 0x2a1030, emissive: 0x9030c0, emissiveIntensity: 1.2 }),
    steel: std({ color: 0x6b7078, roughness: 0.45, metalness: 0.3 }),
    steelLight: std({ color: 0x8d939a, roughness: 0.35, metalness: 0.35 }),
    wood: std({ map: null, color: 0x6b4426, roughness: 0.75 }),
    brass: std({ color: 0xa88a3c, roughness: 0.4, metalness: 0.5 }),
    copper: std({ color: 0xb06a3c, roughness: 0.4, metalness: 0.5 }),
    sleeve: lam({ color: 0x5d5c40 }), glove: lam({ color: 0x5a412a }),
    energy: std({ color: 0x103040, emissive: 0x40d8ff, emissiveIntensity: 2.2, transparent: true, opacity: 0.85 }),
    reforged: null, reforgedGlow: std({ color: 0x220a30, emissive: 0xb050ff, emissiveIntensity: 2.4 }),
    reforgedT: [], reforgedGlowT: [],
    paper: null, dark: lam({ color: 0x151515 }),
  };
  S9.initMaterials = function () { // after textures can be made
    M.wood.map = S9.texture('wood'); M.wood.needsUpdate = true;
    M.reforged = std({ map: S9.texture('reforged'), emissiveMap: S9.texture('reforged'), emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.6 });
    // Tier I violet, II amber, III crimson: the same reforged metal, its glow tinted per tier
    for (let t = 1; t <= 3; t++) {
      M.reforgedT[t] = std({ map: S9.texture('reforged'), emissiveMap: S9.texture('reforged'), color: t === 1 ? 0xffffff : S9.TIER_HEX[t], emissive: S9.TIER_HEX[t], emissiveIntensity: 0.6 + 0.25 * t, roughness: 0.4, metalness: 0.6 });
      M.reforgedGlowT[t] = std({ color: 0x220a30, emissive: S9.TIER_HEX[t], emissiveIntensity: 2.2 + 0.6 * t });
    }
    M.paper = std({ map: S9.texture('paper'), roughness: 1 });
  };

  // ---- Zombies ---------------------------------------------------------------------------
  // Jointed figure: root (feet, yaw) > pelvis > spine > neck/head, shoulders > elbows,
  // hips > knees. Parts are kept in o.userData.parts for js/zombies.js to animate.
  function humanoid(v, kind) {
    const skin = v.skin, shirt = v.shirt, legs = v.legs;
    const root = new THREE.Group();
    const pelvis = at(new THREE.Group(), 0, 0.95, 0); root.add(pelvis);
    pelvis.add(at(box(0.36, 0.2, 0.22, legs), 0, 0, 0));
    const spine = at(new THREE.Group(), 0, 0.08, 0); pelvis.add(spine);
    const torso = at(box(0.42, 0.56, 0.24, shirt), 0, 0.3, 0); spine.add(torso);
    if (v.wound) spine.add(at(box(0.16, 0.2, 0.02, M.blood), U.vr(-0.1, 0.1), 0.3, 0.125));
    if (kind === 'runner') { // lab coat tails
      const tail = at(box(0.46, 0.62, 0.04, v.coat), 0, -0.15, -0.13); tail.rotation.x = 0.12; spine.add(tail);
      spine.add(at(box(0.2, 0.62, 0.04, v.coat), 0.16, -0.15, 0.13)); spine.add(at(box(0.2, 0.62, 0.04, v.coat), -0.16, -0.15, 0.13));
    }
    const neck = at(new THREE.Group(), 0, 0.6, 0); spine.add(neck);
    const head = at(box(0.22, 0.27, 0.24, skin), 0, 0.15, 0.01); neck.add(head);
    const jaw = at(box(0.18, 0.07, 0.17, skin), 0, -0.14, 0.04); jaw.rotation.x = 0.35; head.add(jaw);
    head.add(at(box(0.05, 0.035, 0.02, M.eye), -0.055, 0.03, 0.121)); head.add(at(box(0.05, 0.035, 0.02, M.eye), 0.055, 0.03, 0.121));
    head.add(at(box(0.15, 0.04, 0.02, M.dark), 0, -0.07, 0.121)); // the gaping mouth
    if (v.helmet) { const hm = at(sph(0.17, M.helmet), 0, 0.07, 0); hm.scale.set(1, 0.6, 1.1); head.add(hm); head.add(at(cyl(0.2, 0.2, 0.02, M.helmet, 12), 0, 0.03, 0)); }
    const arms = [];
    for (const s of [-1, 1]) {
      const sh = at(new THREE.Group(), s * 0.27, 0.52, 0); spine.add(sh);
      const sleeve = kind === 'runner' ? v.coat : shirt;
      sh.add(at(cap(0.065, 0.2, sleeve), 0, -0.15, 0));
      const el = at(new THREE.Group(), 0, -0.31, 0); sh.add(el);
      el.add(at(cap(0.055, 0.2, skin), 0, -0.14, 0)); el.add(at(box(0.08, 0.12, 0.05, skin), 0, -0.32, 0));
      arms.push({ sh, el });
    }
    const legsArr = [];
    for (const s of [-1, 1]) {
      const hip = at(new THREE.Group(), s * 0.11, -0.05, 0); pelvis.add(hip);
      hip.add(at(cap(0.085, 0.28, legs), 0, -0.22, 0));
      const kn = at(new THREE.Group(), 0, -0.45, 0); hip.add(kn);
      kn.add(at(cap(0.07, 0.28, legs), 0, -0.22, 0)); kn.add(at(box(0.11, 0.08, 0.24, M.boot), 0, -0.44, 0.05));
      legsArr.push({ hip, kn });
    }
    if (v.missingArm) { arms[0].el.visible = false; arms[0].sh.add(at(sph(0.06, M.gore, 6), 0, -0.31, 0)); }
    root.userData.parts = { pelvis, spine, neck, head, jaw, arms, legs: legsArr, torso };
    root.userData.hit = [
      { obj: head, off: [0, 0, 0], r: 0.17, zone: 'head' },
      { obj: torso, off: [0, 0.05, 0], r: 0.3, zone: 'body' },
      { obj: pelvis, off: [0, -0.05, 0], r: 0.24, zone: 'body' },
      { obj: legsArr[0].kn, off: [0, 0.05, 0], r: 0.16, zone: 'legs' },
      { obj: legsArr[1].kn, off: [0, 0.05, 0], r: 0.16, zone: 'legs' },
    ];
    return root;
  }
  function skitter() {
    const root = new THREE.Group();
    const body = at(new THREE.Group(), 0, 0.55, 0); root.add(body);
    const abd = at(cap(0.22, 0.55, M.mutantSkin), 0, 0.05, -0.35); abd.rotation.x = Math.PI / 2 + 0.25; body.add(abd);
    const thorax = at(cap(0.2, 0.3, M.mutantSkin), 0, 0.05, 0.12); thorax.rotation.x = Math.PI / 2 - 0.2; body.add(thorax);
    for (let i = 0; i < 4; i++) body.add(at(box(0.03, 0.03, 0.5, M.mutantVein), U.vr(-0.15, 0.15), 0.18 + U.vr(0, 0.08), -0.2));
    const neck = at(new THREE.Group(), 0, 0.15, 0.42); body.add(neck);
    const head = at(box(0.3, 0.22, 0.34, M.mutantSkin), 0, 0, 0.12); neck.add(head);
    const jaw = at(box(0.28, 0.06, 0.3, M.mutantSkin), 0, -0.14, 0.1); head.add(jaw);
    for (let t = 0; t < 6; t++) head.add(at(box(0.02, 0.07, 0.02, M.coat[0]), -0.1 + t * 0.04, -0.1, 0.26));
    for (const [x, y] of [[-0.08, 0.05], [0.08, 0.05], [0, 0.09]]) head.add(at(sph(0.035, M.eyeMutant, 6), x, y, 0.17));
    const legs = [];
    for (const [s, z] of [[-1, 0.25], [1, 0.25], [-1, -0.25], [1, -0.25]]) {
      const hip = at(new THREE.Group(), s * 0.18, 0.05, z); body.add(hip);
      hip.rotation.z = -s * 1.0; // upper leg: up and out
      hip.add(at(cap(0.055, 0.45, M.mutantSkin), 0, 0.27, 0));
      const kn = at(new THREE.Group(), 0, 0.55, 0); hip.add(kn);
      kn.rotation.z = -s * 1.62; // lower leg: down and out, like a spider's
      kn.add(at(cap(0.04, 0.72, M.mutantSkin), 0, 0.42, 0)); kn.add(at(cyl(0.01, 0.04, 0.12, M.boot, 5), 0, 0.84, 0));
      legs.push({ hip, kn, s, z });
    }
    root.userData.parts = { body, neck, head, jaw, skLegs: legs };
    root.userData.hit = [
      { obj: head, off: [0, 0, 0], r: 0.22, zone: 'head' },
      { obj: thorax, off: [0, 0, 0], r: 0.28, zone: 'body' },
      { obj: abd, off: [0, 0, 0], r: 0.3, zone: 'body' },
    ];
    return root;
  }
  // A new zombie body. kind: shambler | runner | crawler | skitter. r: a gameplay rng value.
  S9.buildEnemy = function (kind, r) {
    if (kind === 'skitter') return skitter();
    const pick = (arr, k) => arr[Math.floor(((r * 997 * (k + 1)) % 1) * arr.length)];
    const v = {
      skin: pick(M.skin, 1), legs: pick(M.trousers, 2),
      shirt: kind === 'runner' ? pick(M.uniform, 3) : pick(M.uniform, 4), coat: pick(M.coat, 5),
      helmet: kind !== 'runner' && ((r * 31) % 1) < 0.45, wound: ((r * 53) % 1) < 0.6, missingArm: kind === 'shambler' && ((r * 71) % 1) < 0.12,
    };
    const z = humanoid(v, kind === 'crawler' ? 'shambler' : kind);
    const sc = 0.92 + ((r * 13) % 1) * 0.16; z.scale.setScalar(sc);
    if (kind === 'crawler') S9.makeCrawler(z);
    return z;
  };
  // Turn a walker into a crawler: legs gone below the knee, the body flat to the floor.
  S9.makeCrawler = function (z) {
    const p = z.userData.parts;
    p.legs.forEach(l => { if (l.kn.parent === l.hip) l.kn.visible = false; l.hip.add(at(sph(0.08, M.gore, 6), 0, -0.42, 0)); });
    p.crawl = true;
    z.userData.hit = z.userData.hit.filter(h => h.zone !== 'legs');
  };

  // ---- Guns in the hands -----------------------------------------------------------------
  // Returns a group in view space with userData { muzzle, mag, slide, sight, adsY, kind }.
  S9.buildViewGun = function (model, upgraded) {
    const tier = S9.tierOf(upgraded);
    const steel = tier ? M.reforgedT[tier] : M.steel, wood = tier ? M.reforgedT[tier] : M.wood, glow = tier ? M.reforgedGlowT[tier] : M.energy;
    const g = new THREE.Group(), u = g.userData;
    let mag, slide, muzzleZ, sightY = 0.045, len;
    const hands = (gripZ, foreZ, foreY = -0.03) => { // a gloved right hand on the grip, left on the fore-end
      const rh = grp(at(box(0.07, 0.09, 0.1, M.glove), 0, 0, 0), at(cap(0.045, 0.22, M.sleeve), 0.03, -0.1, 0.15));
      rh.children[1].rotation.set(-1.04, 0, -0.25); at(rh, 0.01, -0.08, gripZ); g.add(rh);
      if (foreZ !== null) {
        const lh = grp(at(box(0.08, 0.06, 0.11, M.glove), 0, 0, 0), at(cap(0.045, 0.3, M.sleeve), -0.09, -0.11, 0.16));
        lh.children[1].rotation.set(-1.04, 0, 0.5); at(lh, -0.01, foreY - 0.04, foreZ); g.add(lh); u.leftHand = lh;
      }
    };
    switch (model) {
      case 'pistol': {
        g.add(at(box(0.04, 0.05, 0.2, steel), 0, 0.01, -0.02));
        slide = at(box(0.045, 0.035, 0.21, steel), 0, 0.045, -0.02); g.add(slide);
        const grip = at(box(0.038, 0.12, 0.055, wood), 0, -0.06, 0.05); grip.rotation.x = 0.2; g.add(grip);
        mag = at(box(0.03, 0.1, 0.045, steel), 0, -0.06, 0.05); mag.rotation.x = 0.2; g.add(mag);
        g.add(at(box(0.01, 0.02, 0.01, steel), 0, 0.07, -0.11));
        muzzleZ = -0.13; sightY = 0.07; len = 0.22; hands(0.06, null); break;
      }
      case 'smg': {
        g.add(at(cyl(0.028, 0.028, 0.34, steel, 8), 0, 0.02, -0.05)); g.children[0].rotation.x = Math.PI / 2;
        g.add(at(cyl(0.012, 0.012, 0.12, steel, 6), 0, 0.02, -0.27)); g.children[1].rotation.x = Math.PI / 2;
        mag = at(box(0.035, 0.2, 0.035, steel), 0, -0.1, -0.08); g.add(mag);
        const grip = at(box(0.035, 0.1, 0.05, wood), 0, -0.05, 0.08); grip.rotation.x = 0.25; g.add(grip);
        g.add(at(box(0.01, 0.01, 0.28, steel), 0.02, -0.01, 0.25)); g.add(at(box(0.01, 0.01, 0.28, steel), -0.02, -0.01, 0.25)); // folding stock
        slide = at(box(0.012, 0.02, 0.03, steelLight()), 0.03, 0.03, 0.0); g.add(slide);
        g.add(at(box(0.008, 0.025, 0.008, steel), 0, 0.055, -0.18));
        muzzleZ = -0.34; sightY = 0.066; len = 0.4; hands(0.09, -0.08, -0.1); break;
      }
      case 'rifle': {
        g.add(at(box(0.045, 0.06, 0.3, steel), 0, 0.01, -0.02));
        const stock = at(box(0.045, 0.09, 0.28, wood), 0, -0.02, 0.27); stock.rotation.x = -0.1; g.add(stock);
        g.add(at(box(0.05, 0.05, 0.25, wood), 0, -0.005, -0.26));
        g.add(at(cyl(0.012, 0.012, 0.25, steel, 6), 0, 0.02, -0.48)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
        mag = at(box(0.035, 0.17, 0.06, steel), 0, -0.1, -0.06); mag.rotation.x = -0.25; g.add(mag);
        g.add(at(box(0.035, 0.1, 0.05, wood), 0, -0.07, 0.06));
        slide = at(box(0.02, 0.02, 0.05, steelLight()), 0.03, 0.03, 0.0); g.add(slide);
        g.add(at(box(0.01, 0.03, 0.01, steel), 0, 0.06, -0.52)); g.add(at(box(0.03, 0.015, 0.02, steel), 0, 0.05, 0.08));
        muzzleZ = -0.61; sightY = 0.066; len = 0.7; hands(0.07, -0.25, -0.03); break;
      }
      case 'shotgun': {
        g.add(at(box(0.05, 0.06, 0.22, steel), 0, 0.01, 0.0));
        const b1 = at(cyl(0.02, 0.02, 0.6, steel, 8), 0, 0.03, -0.38); b1.rotation.x = Math.PI / 2; g.add(b1);
        const tube = at(cyl(0.016, 0.016, 0.5, steel, 8), 0, -0.01, -0.33); tube.rotation.x = Math.PI / 2; g.add(tube);
        slide = at(box(0.055, 0.05, 0.16, wood), 0, -0.01, -0.28); g.add(slide); // the pump
        const stock = at(box(0.045, 0.1, 0.3, wood), 0, -0.04, 0.24); stock.rotation.x = -0.15; g.add(stock);
        mag = at(box(0.02, 0.02, 0.05, M.brass), 0.035, -0.02, 0.02); g.add(mag); // a shell going in
        g.add(at(sph(0.008, M.brass, 5), 0, 0.055, -0.66));
        muzzleZ = -0.68; sightY = 0.06; len = 0.75; hands(0.06, -0.28, -0.03); u.pump = true; break;
      }
      case 'sniper': {
        g.add(at(box(0.045, 0.06, 0.32, steel), 0, 0.01, 0.0));
        const b = at(cyl(0.015, 0.018, 0.6, steel, 8), 0, 0.02, -0.44); b.rotation.x = Math.PI / 2; g.add(b);
        const stock = at(box(0.05, 0.1, 0.5, wood), 0, -0.03, 0.1); g.add(stock);
        const scope = at(cyl(0.03, 0.03, 0.3, M.steel, 12), 0, 0.09, -0.04); scope.rotation.x = Math.PI / 2; g.add(scope);
        for (const z of [-0.18, 0.1]) { const lens = at(cyl(0.036, 0.036, 0.04, M.steel, 12), 0, 0.09, z); lens.rotation.x = Math.PI / 2; g.add(lens); }
        slide = at(grp(at(cyl(0.008, 0.008, 0.08, M.steelLight, 6), 0.04, 0, 0), at(sph(0.015, M.steelLight, 6), 0.08, 0, 0)), 0, 0.03, 0.1); slide.children[0].rotation.z = Math.PI / 2; g.add(slide);
        mag = at(box(0.035, 0.06, 0.06, steel), 0, -0.04, -0.02); g.add(mag);
        muzzleZ = -0.75; sightY = 0.09; len = 0.8; hands(0.13, -0.2, -0.03); u.scope = true; break;
      }
      case 'lmg': {
        g.add(at(box(0.07, 0.09, 0.4, steel), 0, 0.01, 0.0));
        const shroud = at(cyl(0.035, 0.035, 0.42, steel, 10), 0, 0.02, -0.4); shroud.rotation.x = Math.PI / 2; g.add(shroud);
        for (let i = 0; i < 6; i++) g.add(at(box(0.074, 0.01, 0.02, M.dark), 0, 0.055, -0.25 - i * 0.05));
        mag = at(cyl(0.09, 0.09, 0.06, steel, 14), -0.08, -0.07, -0.02); mag.rotation.z = Math.PI / 2; g.add(mag); // drum
        const stock = at(box(0.05, 0.1, 0.25, wood), 0, -0.02, 0.32); g.add(stock);
        g.add(at(box(0.03, 0.04, 0.12, steel), 0, 0.085, -0.08)); // carry handle
        for (const s of [-1, 1]) { const bp = at(cyl(0.007, 0.007, 0.25, steel, 5), s * 0.03, -0.08, -0.52); bp.rotation.x = 0.3; g.add(bp); }
        slide = at(box(0.075, 0.02, 0.12, M.steelLight), 0, 0.065, -0.02); g.add(slide); // feed cover
        muzzleZ = -0.63; sightY = 0.1; len = 0.8; hands(0.12, -0.3, -0.02); break;
      }
      case 'energy': {
        const body = at(box(0.07, 0.08, 0.32, M.copper), 0, 0.0, -0.02); g.add(body);
        const tubeG = at(cyl(0.03, 0.03, 0.3, glow, 10), 0, 0.06, -0.06); tubeG.rotation.x = Math.PI / 2; g.add(tubeG);
        for (let i = 0; i < 5; i++) { const ring = at(mesh(G('torusE', () => new THREE.TorusGeometry(0.05, 0.008, 6, 14)), M.brass), 0, 0.02, -0.22 - i * 0.05); g.add(ring); }
        const em = at(cyl(0.012, 0.03, 0.08, glow, 8), 0, 0.02, -0.46); em.rotation.x = -Math.PI / 2; g.add(em);
        const grip = at(box(0.04, 0.11, 0.05, M.wood), 0, -0.07, 0.07); grip.rotation.x = 0.2; g.add(grip);
        mag = at(cyl(0.025, 0.025, 0.1, glow, 8), 0, -0.07, -0.08); g.add(mag); // the cell
        slide = at(box(0.02, 0.03, 0.04, M.brass), 0.045, 0.03, 0.06); g.add(slide);
        muzzleZ = -0.5; sightY = 0.1; len = 0.55; hands(0.08, -0.12, -0.06); u.glow = tubeG; break;
      }
    }
    u.mag = mag; u.slide = slide; u.magHome = mag.position.clone(); u.slideHome = slide.position.clone();
    u.muzzle = at(new THREE.Object3D(), 0, 0.02, muzzleZ); g.add(u.muzzle);
    u.sightY = sightY; u.len = len; u.model = model;
    if (tier) { const aura = at(sph(0.014 + 0.008 * tier, M.reforgedGlowT[tier], 6), 0, 0.02, muzzleZ + 0.02); g.add(aura); }
    return g;
  };
  function steelLight() { return M.steelLight; }
  // The trench knife the player swings with V.
  S9.buildKnife = function () {
    const g = new THREE.Group();
    const blade = at(box(0.012, 0.035, 0.22, M.steelLight), 0, 0, -0.13); g.add(blade);
    g.add(at(box(0.05, 0.05, 0.02, M.brass), 0, 0, -0.01)); g.add(at(box(0.03, 0.04, 0.11, M.wood), 0, 0, 0.06));
    g.add(at(box(0.08, 0.09, 0.1, M.glove), 0, -0.01, 0.06)); const sl = at(cap(0.045, 0.25, M.sleeve), 0.02, -0.05, 0.22); sl.rotation.x = 1.3; g.add(sl);
    return g;
  };
  S9.buildGrenadeView = function () {
    const g = new THREE.Group();
    g.add(at(cyl(0.035, 0.035, 0.09, lam({ color: 0x3a4a2a }), 8), 0, 0, 0)); g.add(at(cyl(0.015, 0.015, 0.03, M.steel, 6), 0, 0.06, 0));
    g.add(at(box(0.08, 0.09, 0.1, M.glove), 0, -0.04, 0.03));
    return g;
  };
  S9.buildGrenadeWorld = function () {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.04, 0.1, lam({ color: 0x3a4a2a }), 8)); g.add(at(cyl(0.015, 0.015, 0.03, M.steel, 6), 0, 0.06, 0));
    return g;
  };
  // A gun lying on a wall-buy board or floating over the crate: the view model, re-posed.
  S9.buildDisplayGun = function (weaponId, upgraded) {
    const w = S9.WEAPONS[weaponId];
    const g = S9.buildViewGun(w.model, upgraded);
    g.children.filter(c => c.children.length === 2 && c.children[0].material === M.glove).forEach(c => { c.visible = false; });
    g.traverse(o => { if (o.material === M.glove || o.material === M.sleeve) o.visible = false; });
    return g;
  };

  // ---- Machines ----------------------------------------------------------------------------
  // Perk machines: each shape is its own silhouette; the lit panel takes the perk colour.
  S9.buildPerkMachine = function (perkId) {
    const p = S9.PERKS[perkId], c = new THREE.Color(p.colour);
    const glow = std({ color: 0x111111, emissive: c, emissiveIntensity: 0 });
    const body = std({ color: c.clone().multiplyScalar(0.35), roughness: 0.5, metalness: 0.4 });
    const trim = M.brass;
    const g = new THREE.Group(), u = g.userData; u.glow = glow;
    const sign = std({ map: S9.labelTexture([p.name.toUpperCase(), p.cost + ' pts'], { bg: '#161210', colour: p.colour, size: 30 }), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
    sign.emissiveMap = sign.map; u.sign = sign;
    const signPlate = (w, y, z) => { const m = at(box(w, 0.32, 0.03, sign), 0, y, z); g.add(m); };
    switch (p.shape) {
      case 'tall':
        g.add(at(box(0.9, 2.1, 0.7, body), 0, 1.05, 0)); g.add(at(cyl(0.45, 0.45, 0.7, body, 14), 0, 2.1, 0)); g.children[1].rotation.x = Math.PI / 2; g.children[1].scale.set(1, 1, 0.5);
        g.add(at(box(0.6, 0.9, 0.02, glow), 0, 1.3, 0.36)); signPlate(0.8, 2.1, 0.36);
        for (let i = 0; i < 4; i++) g.add(at(cyl(0.04, 0.05, 0.22, glow, 8), -0.21 + i * 0.14, 1.0, 0.38));
        break;
      case 'fridge':
        g.add(at(box(1.2, 1.8, 0.75, body), 0, 0.9, 0)); g.add(at(box(1.0, 1.3, 0.02, glow), 0, 0.9, 0.38)); signPlate(1.1, 1.65, 0.38);
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) g.add(at(cyl(0.035, 0.04, 0.18, M.dark, 6), -0.38 + i * 0.15, 0.45 + r * 0.38, 0.3));
        g.add(at(box(0.05, 0.4, 0.05, trim), 0.45, 0.9, 0.42));
        break;
      case 'kiosk':
        g.add(at(box(1.0, 1.2, 0.8, body), 0, 0.6, 0)); g.add(at(sph(0.42, glow, 14), 0, 1.45, 0)); signPlate(0.9, 1.05, 0.41);
        g.add(at(cyl(0.05, 0.05, 0.5, trim, 6), 0, 2.0, 0)); g.add(at(box(0.3, 0.2, 0.02, glow), 0, 0.6, 0.41));
        break;
      case 'barrel':
        g.add(at(cyl(0.55, 0.55, 1.6, body, 16), 0, 0.8, 0));
        for (const y of [0.2, 0.8, 1.4]) g.add(at(cyl(0.57, 0.57, 0.06, trim, 16), 0, y, 0));
        g.add(at(box(0.5, 0.5, 0.02, glow), 0, 1.0, 0.56)); signPlate(0.8, 1.75, 0.3);
        g.add(at(cyl(0.04, 0.04, 0.3, trim, 6), 0.25, 0.45, 0.6)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
        break;
      case 'cabinet':
        g.add(at(box(1.0, 1.35, 0.6, body), 0, 0.675, 0)); g.add(at(cyl(0.22, 0.22, 0.03, glow, 16), 0, 0.85, 0.31)); g.children[1].rotation.x = Math.PI / 2;
        signPlate(0.9, 1.5, 0.15); g.add(at(box(0.7, 0.25, 0.02, glow), 0, 0.35, 0.31));
        for (const s of [-1, 1]) g.add(at(sph(0.05, trim, 8), s * 0.35, 0.85, 0.32));
        break;
    }
    return g;
  };
  S9.buildCrate = function () {
    const g = new THREE.Group(), u = g.userData;
    const lidMat = std({ map: S9.texture('crate'), roughness: 0.85 });
    const sideMat = std({ map: S9.texture('wood'), roughness: 0.9, color: 0x8a6a4a });
    g.add(at(box(1.8, 0.75, 0.85, sideMat), 0, 0.375, 0));
    for (const x of [-0.85, 0.85]) g.add(at(box(0.08, 0.8, 0.9, M.steel), x, 0.4, 0));
    const lid = at(new THREE.Group(), 0, 0.75, -0.42); g.add(lid);
    const top = at(box(1.8, 0.1, 0.85, sideMat), 0, 0.05, 0.42); lid.add(top);
    const face = at(mesh(G('plane', () => new THREE.PlaneGeometry(1.7, 0.8)), lidMat), 0, 0.101, 0.42); face.rotation.x = -Math.PI / 2; lid.add(face);
    const glow = std({ color: 0x111111, emissive: 0x60ff90, emissiveIntensity: 1.5 });
    const lamp = at(sph(0.08, glow, 8), 0.75, 0.95, 0.3); g.add(lamp);
    u.lid = lid; u.lamp = lamp; u.glow = glow;
    return g;
  };
  S9.buildReforger = function () {
    const g = new THREE.Group(), u = g.userData;
    const frame = std({ color: 0x3b3530, roughness: 0.55, metalness: 0.7 });
    const glow = std({ color: 0x150520, emissive: 0xb050ff, emissiveIntensity: 0 });
    g.add(at(box(1.8, 0.5, 1.1, frame), 0, 0.25, 0));
    for (const x of [-0.75, 0.75]) g.add(at(box(0.22, 2.4, 0.22, frame), x, 1.45, 0));
    g.add(at(box(1.8, 0.4, 1.0, frame), 0, 2.6, 0));
    const press = at(box(1.1, 0.35, 0.75, M.steelLight), 0, 1.9, 0); g.add(press);
    for (const x of [-0.3, 0.3]) g.add(at(cyl(0.07, 0.07, 0.6, M.steelLight, 8), x, 2.3, 0));
    const bed = at(box(1.1, 0.12, 0.75, glow), 0, 0.56, 0); g.add(bed);
    const gauge = at(cyl(0.16, 0.16, 0.05, std({ color: 0xd8d0b0 }), 14), 0.6, 1.2, 0.58); gauge.rotation.x = Math.PI / 2; g.add(gauge);
    const needle = at(box(0.01, 0.12, 0.01, M.blood), 0.6, 1.25, 0.61); g.add(needle);
    const sign = std({ map: S9.labelTexture(['THE REFORGER', 'I ' + tune.reforge_cost + '  II ' + tune.reforge2_cost + '  III ' + tune.reforge3_cost], { bg: '#140c18', colour: '#c080ff' }), emissive: 0xffffff, emissiveIntensity: 0 });
    sign.emissiveMap = sign.map; g.add(at(box(1.4, 0.36, 0.03, sign), 0, 2.6, 0.52));
    u.press = press; u.glow = glow; u.needle = needle; u.sign = sign;
    return g;
  };
  S9.buildPowerSwitch = function () {
    const g = new THREE.Group(), u = g.userData;
    const panel = std({ color: 0x40453c, roughness: 0.6, metalness: 0.5 });
    g.add(at(box(1.2, 1.6, 0.35, panel), 0, 1.3, 0));
    g.add(at(box(1.0, 0.2, 0.02, std({ map: S9.labelTexture(['MAIN POWER'], { bg: '#7a1a10', colour: '#f0e0c0', size: 40 }) })), 0, 1.95, 0.18));
    const lever = at(new THREE.Group(), 0, 1.25, 0.2); g.add(lever);
    lever.add(at(box(0.06, 0.6, 0.06, M.steelLight), 0, 0.3, 0)); lever.add(at(box(0.25, 0.08, 0.08, M.dark), 0, 0.6, 0));
    lever.rotation.x = 0.7;
    const lamp = std({ color: 0x110000, emissive: 0xff2000, emissiveIntensity: 2 });
    g.add(at(sph(0.06, lamp, 8), 0.45, 1.85, 0.18));
    for (let i = 0; i < 4; i++) g.add(at(cyl(0.05, 0.05, 1.8, M.dark, 6), -0.45 + i * 0.3, 2.9, -0.05));
    u.lever = lever; u.lamp = lamp;
    return g;
  };
  S9.buildRadio = function () {
    const g = new THREE.Group(), u = g.userData;
    g.add(at(box(0.9, 1.1, 0.5, M.wood), 0, 0.55, 0));
    g.add(at(cyl(0.45, 0.45, 0.5, M.wood, 16, ), 0, 1.1, 0)); g.children[1].rotation.x = Math.PI / 2; g.children[1].scale.set(1, 1, 0.5);
    const cloth = lam({ color: 0x5a4a30 }); g.add(at(box(0.6, 0.5, 0.02, cloth), 0, 0.85, 0.26));
    const dial = std({ color: 0x221a10, emissive: 0xffa040, emissiveIntensity: 0.4 }); g.add(at(box(0.45, 0.1, 0.02, dial), 0, 0.45, 0.26));
    for (const x of [-0.25, 0.25]) { const k = at(cyl(0.05, 0.05, 0.05, M.brass, 8), x, 0.25, 0.27); k.rotation.x = Math.PI / 2; g.add(k); }
    u.dial = dial;
    return g;
  };
  S9.buildReel = function () {
    const g = new THREE.Group();
    const disc = std({ color: 0x8a7a5a, roughness: 0.4, metalness: 0.7 }), tape = lam({ color: 0x2a1a10 });
    for (const z of [-0.04, 0.04]) { const d = at(cyl(0.18, 0.18, 0.01, disc, 16), 0, 0, z); d.rotation.x = Math.PI / 2; g.add(d); }
    const t = at(cyl(0.13, 0.13, 0.07, tape, 16), 0, 0, 0); t.rotation.x = Math.PI / 2; g.add(t);
    const glowM = std({ color: 0x000000, emissive: 0xffe08a, emissiveIntensity: 1.2 });
    const hub = at(cyl(0.03, 0.03, 0.1, glowM, 8), 0, 0, 0); hub.rotation.x = Math.PI / 2; g.add(hub);
    return g;
  };
  S9.buildWallBuy = function (weaponId, price) {
    const g = new THREE.Group(), u = g.userData;
    const w = S9.WEAPONS[weaponId];
    const board = std({ map: S9.texture('chalk'), roughness: 0.9 });
    g.add(at(box(1.5, 0.8, 0.05, board), 0, 1.45, 0));
    const label = std({ map: S9.labelTexture([w.name, price + ' pts  ·  ammo ' + Math.round(price / 2)], { colour: '#e8dcc0', size: 26 }), transparent: true });
    const lp = at(mesh(G('plane1.4', () => new THREE.PlaneGeometry(1.4, 0.45)), label), 0, 1.1, 0.04); g.add(lp);
    const gun = S9.buildDisplayGun(weaponId, false); gun.rotation.y = Math.PI / 2; gun.position.set(0, 1.55, 0.09); gun.scale.setScalar(1.6); g.add(gun);
    return g;
  };
  S9.buildGrenadeShelf = function (price) {
    const g = new THREE.Group();
    g.add(at(box(1.0, 0.06, 0.35, M.wood), 0, 1.2, 0.15));
    for (let i = 0; i < 4; i++) { const n = S9.buildGrenadeWorld(); n.position.set(-0.35 + i * 0.23, 1.28, 0.15); g.add(n); }
    const label = std({ map: S9.labelTexture(['FRAG GRENADES', price + ' pts'], { colour: '#e8dcc0', size: 26 }), transparent: true });
    g.add(at(mesh(G('plane1.0', () => new THREE.PlaneGeometry(1.0, 0.35)), label), 0, 1.55, 0.02));
    return g;
  };
  S9.buildNote = function () {
    const g = new THREE.Group();
    const p = at(mesh(G('note', () => new THREE.PlaneGeometry(0.42, 0.55)), M.paper), 0, 1.55, 0.02); p.rotation.z = U.vr(-0.1, 0.1); g.add(p);
    g.add(at(sph(0.015, M.steelLight, 5), 0, 1.79, 0.03));
    return g;
  };

  // ---- Power-ups: floating, glowing, each its own shape ----------------------------------
  S9.buildPowerup = function (id) {
    const c = new THREE.Color(S9.POWERUPS[id].colour);
    const m = std({ color: c.clone().multiplyScalar(0.3), emissive: c, emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.4 });
    const g = new THREE.Group();
    switch (id) {
      case 'resupply': g.add(box(0.5, 0.32, 0.3, m)); for (let i = 0; i < 4; i++) g.add(at(cyl(0.03, 0.03, 0.18, m, 6), -0.15 + i * 0.1, 0.25, 0)); break;
      case 'deadeye': { const t = mesh(G('torusD', () => new THREE.TorusGeometry(0.28, 0.04, 8, 24)), m); t.scale.set(1, 0.55, 1); g.add(t); g.add(sph(0.11, m, 12)); break; }
      case 'doublepay': for (const x of [-0.13, 0.13]) { const coin = at(cyl(0.2, 0.2, 0.05, m, 18), x, 0, x * 0.3); coin.rotation.x = Math.PI / 2; g.add(coin); } break;
      case 'blackout': g.add(sph(0.24, m, 14)); g.add(at(cyl(0.02, 0.02, 0.2, m, 6), 0.1, 0.27, 0)); g.children[1].rotation.z = -0.5; break;
      case 'rebuild': g.add(at(box(0.08, 0.5, 0.08, m), 0, -0.05, 0)); g.add(at(box(0.32, 0.12, 0.12, m), 0, 0.22, 0)); break;
    }
    const light = new THREE.PointLight(c, 3, 5, 2); g.add(light);
    return g;
  };

  // ---- Set dressing ------------------------------------------------------------------------
  S9.buildProp = function (p) {
    const g = new THREE.Group();
    const metal = std({ color: 0x4a4e48, roughness: 0.6, metalness: 0.6 });
    const rust = std({ color: 0x5a3a22, roughness: 0.8, metalness: 0.4 });
    switch (p.kind) {
      case 'crates': g.add(at(box(1.2, 1.0, 1.2, M.wood), 0, 0.5, 0)); g.add(at(box(0.9, 0.8, 0.9, M.wood), 0.1, 1.4, 0.05)); g.children[1].rotation.y = 0.3; g.add(at(box(1.0, 0.7, 1.0, M.wood), -0.4, 0.35, 1.0)); break;
      case 'desk': {
        const d = grp(at(box(1.5, 0.06, 0.75, M.wood), 0, 0.75, 0), at(box(0.06, 0.72, 0.7, M.wood), -0.7, 0.36, 0), at(box(0.45, 0.72, 0.7, M.wood), 0.5, 0.36, 0));
        if (p.broken) { d.rotation.z = 0.25; d.position.y = 0.1; } g.add(d);
        g.add(at(box(0.3, 0.02, 0.22, M.paper), 0.2, 0.8, 0.1)); break;
      }
      case 'chair': { const c = grp(at(box(0.45, 0.05, 0.45, M.wood), 0, 0.45, 0), at(box(0.45, 0.5, 0.05, M.wood), 0, 0.72, -0.2)); for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) c.add(at(box(0.04, 0.45, 0.04, M.wood), x, 0.22, z)); if (p.toppled) { c.rotation.x = Math.PI / 2; c.position.y = 0.2; } g.add(c); break; }
      case 'barrel': g.add(at(cyl(0.32, 0.32, 0.95, rust, 14), 0, 0.475, 0)); g.add(at(cyl(0.33, 0.33, 0.04, metal, 14), 0, 0.3, 0)); g.add(at(cyl(0.33, 0.33, 0.04, metal, 14), 0, 0.7, 0)); break;
      case 'sandbags': { const bag = lam({ color: 0x6a5d40 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const b = at(cap(0.17, 0.35, bag), -0.6 + i * 0.42 + r * 0.2, 0.15 + r * 0.27, 0); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75); g.add(b); } break; }
      case 'shelf': g.add(at(box(1.6, 2.0, 0.05, metal), 0, 1.0, -0.25)); for (const y of [0.3, 0.9, 1.5]) { g.add(at(box(1.6, 0.04, 0.5, metal), 0, y, 0)); g.add(at(box(0.4, 0.3, 0.35, lam({ color: 0x8a7a5a })), U.vr(-0.5, 0.5), y + 0.17, 0)); } break;
      case 'cabinet': { const c = grp(at(box(0.5, 1.3, 0.6, metal), 0, 0.65, 0)); for (let i = 0; i < 4; i++) c.add(at(box(0.08, 0.03, 0.03, M.steelLight), 0, 0.25 + i * 0.3, 0.31)); if (p.toppled) { c.rotation.x = -Math.PI / 2; c.position.set(0, 0.3, 0.6); } g.add(c); break; }
      case 'plinth': { const stone = std({ color: 0x5a5a55, roughness: 0.95 }); g.add(at(box(1.4, 1.1, 1.4, stone), 0, 0.55, 0)); const fig = grp(at(cap(0.22, 0.8, stone), 0, 1.75, 0), at(sph(0.17, stone), 0, 2.45, 0), at(cap(0.08, 0.6, stone), 0.35, 2.0, 0.1)); fig.children[2].rotation.z = 0.9; fig.rotation.z = 0.1; g.add(fig); break; }
      case 'tree': { const bark = lam({ color: 0x2a221a }); g.add(at(cyl(0.12, 0.25, 4.5, bark, 7), 0, 2.25, 0)); for (let i = 0; i < 6; i++) { const b = at(cyl(0.03, 0.08, 1.6, bark, 5), 0, 2.4 + i * 0.35, 0); b.rotation.z = (i % 2 ? 1 : -1) * U.vr(0.6, 1.1); b.rotation.y = i * 1.1; b.translateY(0.7); g.add(b); } break; }
      case 'truck': { const olive = std({ color: 0x3b4128, roughness: 0.7, metalness: 0.3 }); g.add(at(box(2.2, 1.2, 4.6, olive), 0, 1.2, 0)); g.add(at(box(2.0, 1.0, 1.4, olive), 0, 2.2, -1.5)); g.add(at(box(1.8, 0.5, 0.05, lam({ color: 0x101410 })), 0, 2.3, -2.21)); for (const [x, z] of [[-1.1, -1.5], [1.1, -1.5], [-1.1, 1.3], [1.1, 1.3]]) { const w = at(cyl(0.45, 0.45, 0.3, M.dark, 12), x, 0.45, z); w.rotation.z = Math.PI / 2; g.add(w); } g.rotation.z = 0.06; break; }
      case 'lamppost': g.add(at(cyl(0.06, 0.09, 4.4, metal, 8), 0, 2.2, 0)); break;
      case 'bench': g.add(at(box(1.6, 0.06, 0.4, M.wood), 0, 0.45, 0)); g.add(at(box(1.6, 0.4, 0.05, M.wood), 0, 0.7, -0.2)); for (const x of [-0.7, 0.7]) g.add(at(box(0.06, 0.45, 0.4, metal), x, 0.22, 0)); break;
      case 'wire': for (let i = 0; i < 3; i++) { const t = at(mesh(G('torusW', () => new THREE.TorusGeometry(0.35, 0.015, 4, 18)), metal), -1.2 + i * 1.2, 0.35, 0); t.rotation.y = Math.PI / 2; g.add(t); } break;
      case 'tank': {
        const glass = std({ color: 0x9fd8c0, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.1 });
        const liquid = std({ color: 0x103a20, emissive: 0x30ff80, emissiveIntensity: p.broken ? 0.2 : 0.9, transparent: true, opacity: 0.7 });
        g.add(at(cyl(0.65, 0.7, 0.35, metal, 16), 0, 0.17, 0)); g.add(at(cyl(0.6, 0.65, 0.3, metal, 16), 0, 2.85, 0));
        g.add(at(cyl(0.56, 0.56, p.broken ? 0.5 : 2.1, liquid, 16), 0, p.broken ? 0.6 : 1.4, 0));
        if (!p.broken) { g.add(at(cyl(0.6, 0.6, 2.4, glass, 16), 0, 1.5, 0)); const fig = grp(at(cap(0.18, 0.6, M.skin[2]), 0, 1.5, 0), at(sph(0.14, M.skin[2]), 0, 2.1, 0)); fig.rotation.z = 0.15; g.add(fig); }
        else for (let i = 0; i < 5; i++) { const s = at(box(0.3, U.vr(0.4, 1.2), 0.02, glass), Math.cos(i * 1.3) * 0.6, 0.6, Math.sin(i * 1.3) * 0.6); s.rotation.y = i * 1.3; g.add(s); }
        g.add(at(new THREE.PointLight(0x40ff90, p.broken ? 1 : 4, 5, 2), 0, 1.5, 0)); break;
      }
      case 'gurney': { const c = grp(at(box(0.7, 0.06, 1.9, metal), 0, 0.85, 0), at(box(0.62, 0.08, 1.7, lam({ color: 0x8a8678 })), 0, 0.92, 0), at(box(0.5, 0.08, 0.6, M.blood), 0, 0.97, 0.3)); for (const [x, z] of [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]]) c.add(at(cyl(0.02, 0.02, 0.85, metal, 5), x, 0.42, z)); if (p.toppled) { c.rotation.z = Math.PI / 2 - 0.1; c.position.y = 0.4; } g.add(c); break; }
      case 'console': { g.add(at(box(1.8, 1.0, 0.6, metal), 0, 0.5, 0)); const top = at(box(1.8, 0.05, 0.5, metal), 0, 1.1, 0.05); top.rotation.x = -0.5; g.add(top); for (let i = 0; i < 6; i++) { const d = at(cyl(0.07, 0.07, 0.03, std({ color: 0xd8d0b0 }), 10), -0.7 + i * 0.28, 1.12, 0.12); d.rotation.x = -0.5 + Math.PI / 2; g.add(d); } break; }
      case 'generator': { g.add(at(box(1.6, 1.4, 2.4, std({ color: 0x3d4a3a, roughness: 0.6, metalness: 0.5 })), 0, 0.7, 0)); const c = at(cyl(0.5, 0.5, 2.2, metal, 14), 0, 1.6, 0); c.rotation.x = Math.PI / 2; g.add(c); for (let i = 0; i < 5; i++) g.add(at(box(1.65, 0.04, 0.06, M.dark), 0, 0.3 + i * 0.22, 1.21)); break; }
      case 'pipes': for (let i = 0; i < 3; i++) { const pp = at(cyl(0.09, 0.09, 6, rust, 8), -0.4 + i * 0.3, 3.0 - i * 0.15, 0); pp.rotation.z = Math.PI / 2; g.add(pp); } break;
    }
    return g;
  };
})();
