// PROTOTYPE - NOT FOR PRODUCTION
// The world: turns a map (js/maps/*.js) into a grid the game can walk, shoot and path through,
// and into three.js meshes. Owns doors, windows, the hidden wall, lights and the flow field the
// zombies follow.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const SOLID = 0, FLOOR = 1, DOOR = 2, WINDOW = 3, ALCOVE = 4, HIDDEN = 5;
  const STEP_MAX = 0.7; // metres of floor jump a body can step; more is a railing or a drop
  const RAIL = 1.05;    // railing height on the high side of a drop
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  class World {
    constructor(map, scene) {
      this.map = map; this.scene = scene;
      this.cs = map.cell; this.W = map.size[0]; this.H = map.size[1];
      const n = this.W * this.H;
      this.type = new Uint8Array(n); this.roomOf = new Int8Array(n).fill(-1);
      this.base = new Float32Array(n); this.rampOf = new Int8Array(n).fill(-1);
      this.open = new Uint8Array(n); this.propSolid = new Uint8Array(n); this.pit = new Uint8Array(n); this.blockers = []; this.blockAt = [];
      this.doorAt = new Int8Array(n).fill(-1); this.windowAt = new Int8Array(n).fill(-1);
      this.navDist = new Float32Array(n).fill(Infinity);
      this.rooms = map.rooms.map((r, i) => Object.assign({ index: i, opened: false }, r));
      this.roomIndex = {}; this.rooms.forEach(r => { this.roomIndex[r.id] = r.index; });
      this.carve();
      this.group = new THREE.Group(); scene.add(this.group);
      this.buildGeometry();
      this.buildDoors(); this.buildWindows(); this.buildHidden();
      this.buildLights(); this.buildProps(); this.buildDecals();
      this.recomputeOpenRooms();
    }
    idx(i, j) { return j * this.W + i; }
    inside(i, j) { return i >= 0 && j >= 0 && i < this.W && j < this.H; }
    cellOf(x, z) { return [Math.floor(x / this.cs), Math.floor(z / this.cs)]; }
    center(i, j) { return [(i + 0.5) * this.cs, (j + 0.5) * this.cs]; }

    // ---- Carving the grid -------------------------------------------------------------
    carve() {
      const m = this.map;
      this.rooms.forEach(room => room.rects.forEach(([x, y, w, h]) => {
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
          const k = this.idx(i, j); this.type[k] = FLOOR; this.roomOf[k] = room.index; this.base[k] = room.floor; if (room.pit) this.pit[k] = 1;
        }
      }));
      this.ramps = m.ramps.map((r, ri) => {
        const [x, y, w, h] = r.rect;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.rampOf[this.idx(i, j)] = ri;
        return r;
      });
      this.doors = m.doors.map((d, di) => {
        const room = this.roomIndex[d.joins[0]];
        d.cells.forEach(([i, j]) => { const k = this.idx(i, j); this.type[k] = DOOR; this.roomOf[k] = room; this.base[k] = this.rooms[room].floor; this.doorAt[k] = di; });
        return { def: d, index: di, opened: false, mesh: null, anim: 0 };
      });
      this.windows = m.windows.map((w, wi) => {
        const room = this.roomIndex[w.room];
        const k = this.idx(w.cell[0], w.cell[1]);
        this.type[k] = WINDOW; this.roomOf[k] = room; this.base[k] = this.rooms[room].floor; this.windowAt[k] = wi;
        w.alcove.forEach(([i, j]) => { const a = this.idx(i, j); this.type[a] = ALCOVE; this.roomOf[a] = room; this.base[a] = this.rooms[room].floor; this.windowAt[a] = wi; });
        // the room side: the floor neighbour of the window cell
        let inDir = null;
        for (const [dx, dy] of DIRS) { const q = this.idx(w.cell[0] + dx, w.cell[1] + dy); if (this.type[q] === FLOOR) { inDir = [dx, dy]; break; } }
        return { def: w, index: wi, room, cell: w.cell, inDir, boards: 0, boardMeshes: [], tear: 0, fix: 0, k };
      });
      const h = m.hidden;
      if (h) {
        const room = this.roomIndex[h.joins[0]];
        h.cells.forEach(([i, j]) => { const k = this.idx(i, j); this.type[k] = HIDDEN; this.roomOf[k] = room; this.base[k] = this.rooms[room].floor; });
        this.hidden = { def: h, opened: false, mesh: null, anim: 0 };
      }
      this.doors.forEach(d => { if (d.def.open) this.setDoorOpen(d, true, true); });
    }
    // Floor height at a point, using that cell's ramp when it has one.
    heightIn(k, x, z) {
      const ri = this.rampOf[k];
      if (ri < 0) return this.base[k];
      const r = this.ramps[ri], [rx, ry, rw, rh] = r.rect, cs = this.cs;
      const t = r.axis === 'x' ? (x - rx * cs) / (rw * cs) : (z - ry * cs) / (rh * cs);
      return U.lerp(r.from, r.to, U.clamp(t, 0, 1));
    }
    floorAt(x, z) {
      const [i, j] = this.cellOf(x, z);
      if (!this.inside(i, j)) return 0;
      return this.heightIn(this.idx(i, j), x, z);
    }
    outdoor(k) { const r = this.roomOf[k]; return r >= 0 && !!this.rooms[r].outdoor; }

    // Can this cell be stood in? who: 'player' or 'zombie'. Bullets use shootable().
    passable(k, who) { return !this.propSolid[k] && this.passableCell(k, who); }
    // The cell alone, ignoring props (collide() pushes against each prop's own box instead).
    passableCell(k, who) {
      if (this.pit[k]) return false; // a drop: seen and shot across, never walked
      switch (this.type[k]) {
        case FLOOR: return true;
        case DOOR: case HIDDEN: return !!this.open[k];
        case WINDOW: case ALCOVE: return who === 'zombie';
        default: return false;
      }
    }
    /** Can a body step from cell k to the next cell nk? Not where the floor jumps (a railing or a drop). */
    stepOK(k, nk) {
      const W = this.W, cs = this.cs, mx = ((k % W) + (nk % W) + 1) * cs / 2, mz = (((k / W) | 0) + ((nk / W) | 0) + 1) * cs / 2;
      return Math.abs(this.heightIn(k, mx, mz) - this.heightIn(nk, mx, mz)) <= STEP_MAX;
    }
    passableAt(i, j, who) { return this.inside(i, j) && this.passable(this.idx(i, j), who); }
    shootable(k) { // does a bullet stop in this cell
      if (this.type[k] === SOLID) return true;
      if ((this.type[k] === DOOR || this.type[k] === HIDDEN) && !this.open[k]) return true;
      return false;
    }

    // ---- Geometry -----------------------------------------------------------------------
    buildGeometry() {
      const buckets = {};
      const bucket = key => buckets[key] || (buckets[key] = { pos: [], nrm: [], uv: [], idx: [] });
      const quad = (key, p, n, uv) => {
        const b = bucket(key), o = b.pos.length / 3;
        for (let q = 0; q < 4; q++) { b.pos.push(p[q][0], p[q][1], p[q][2]); b.nrm.push(n[0], n[1], n[2]); b.uv.push(uv[q][0], uv[q][1]); }
        b.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      const cs = this.cs, C = this.map.ceiling, OUT = 6.2;
      const wallKey = k => {
        const t = this.type[k];
        if (t === ALCOVE) return 'w:concrete';
        const r = this.rooms[this.roomOf[k]];
        return 'w:' + ({ paint: 'paint', brick: 'brick', concrete: 'concrete', tile: 'walltile' }[r.wall] || 'paint');
      };
      for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) {
        const k = this.idx(i, j); if (this.type[k] === SOLID) continue;
        const x0 = i * cs, x1 = x0 + cs, z0 = j * cs, z1 = z0 + cs;
        const h = (x, z) => this.heightIn(k, x, z);
        const out = this.outdoor(k);
        const room = this.rooms[this.roomOf[k]];
        const fkey = this.type[k] === ALCOVE ? 'f:concrete' : 'f:' + room.tex;
        // floor (wound so it faces up)
        quad(fkey, [[x0, h(x0, z0), z0], [x0, h(x0, z1), z1], [x1, h(x1, z1), z1], [x1, h(x1, z0), z0]], [0, 1, 0],
          [[x0 / 2, z0 / 2], [x0 / 2, z1 / 2], [x1 / 2, z1 / 2], [x1 / 2, z0 / 2]]);
        if (!out) quad('c:ceiling', [[x0, h(x0, z0) + C, z0], [x1, h(x1, z0) + C, z0], [x1, h(x1, z1) + C, z1], [x0, h(x0, z1) + C, z1]], [0, -1, 0],
          [[x0 / 3, z0 / 3], [x1 / 3, z0 / 3], [x1 / 3, z1 / 3], [x0 / 3, z1 / 3]]);
        const top = out ? (room.wallTop || OUT) : C;
        for (const [dx, dy] of DIRS) {
          const ni = i + dx, nj = j + dy;
          const nk = this.inside(ni, nj) ? this.idx(ni, nj) : -1;
          const solid = nk < 0 || this.type[nk] === SOLID;
          // the edge, ordered so the face looks into this cell
          let a, b, n;
          if (dx === 1) { a = [x1, z0]; b = [x1, z1]; n = [-1, 0, 0]; }
          else if (dx === -1) { a = [x0, z1]; b = [x0, z0]; n = [1, 0, 0]; }
          else if (dy === 1) { a = [x1, z1]; b = [x0, z1]; n = [0, 0, -1]; }
          else { a = [x0, z0]; b = [x1, z0]; n = [0, 0, 1]; }
          const ha = h(a[0], a[1]), hb = h(b[0], b[1]);
          const ua = (a[0] + a[1]) / 2, ub = (b[0] + b[1]) / 2;
          const key = wallKey(k);
          if (solid) {
            quad(key, [[a[0], ha, a[1]], [b[0], hb, b[1]], [b[0], hb + top, b[1]], [a[0], ha + top, a[1]]], n,
              [[ua, 0], [ub, 0], [ub, top / 4], [ua, top / 4]]);
          } else {
            // a floor jump between open cells: a railing on the high side, the face down to the low side
            const na = this.heightIn(nk, a[0], a[1]), nb2 = this.heightIn(nk, b[0], b[1]), diff = (ha + hb - na - nb2) / 2;
            if (diff > STEP_MAX) {
              quad('w:metal', [[a[0], ha, a[1]], [b[0], hb, b[1]], [b[0], hb + RAIL, b[1]], [a[0], ha + RAIL, a[1]]], n,
                [[ua, 0], [ub, 0], [ub, RAIL / 4], [ua, RAIL / 4]]);
            } else if (diff < -STEP_MAX) {
              quad(this.pit[k] ? key : wallKey(nk), [[a[0], ha, a[1]], [b[0], hb, b[1]], [b[0], nb2 + RAIL, b[1]], [a[0], na + RAIL, a[1]]], n,
                [[ua, ha / 4], [ub, hb / 4], [ub, (nb2 + RAIL) / 4], [ua, (na + RAIL) / 4]]);
            }
            if (out && !this.outdoor(nk)) {
              // an indoor neighbour under a roof: fill from its ceiling up to this yard's wall top
              const nb = this.heightIn(nk, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + C, tp = Math.min(ha, hb) + top;
              if (tp > nb) quad(key, [[a[0], nb, a[1]], [b[0], nb, b[1]], [b[0], tp, b[1]], [a[0], tp, a[1]]], n,
                [[ua, nb / 4], [ub, nb / 4], [ub, tp / 4], [ua, tp / 4]]);
            }
          }
        }
      }
      this.materials = {};
      for (const key in buckets) {
        const b = buckets[key], [kind, name] = key.split(':');
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
        g.setIndex(b.idx);
        const tex = S9.texture(name);
        const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.5, roughness: kind === 'f' && name === 'metal' ? 0.55 : 0.92, metalness: name === 'metal' ? 0.4 : 0 });
        this.materials[key] = mat;
        const mesh = new THREE.Mesh(g, mat); mesh.name = key;
        this.group.add(mesh);
      }
    }

    // ---- Doors --------------------------------------------------------------------------
    doorFrame(d) { // centre, span axis and width in world units
      const cells = d.def.cells, cs = this.cs;
      const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
      const x0 = Math.min(...xs) * cs, x1 = (Math.max(...xs) + 1) * cs, z0 = Math.min(...ys) * cs, z1 = (Math.max(...ys) + 1) * cs;
      const k = this.idx(cells[0][0], cells[0][1]);
      // a door spans the axis along which its neighbours are solid
      const spanX = ys.every(y => y === ys[0]); // a pair side by side in a row spans x
      return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, spanX, w: spanX ? x1 - x0 : z1 - z0, floor: this.base[k] };
    }
    buildDoors() {
      const C = this.map.ceiling;
      const wood = new THREE.MeshStandardMaterial({ map: S9.texture('wood'), roughness: 0.9 });
      const metal = new THREE.MeshStandardMaterial({ map: S9.texture('metal'), roughness: 0.6, metalness: 0.5, color: 0x8a8070 });
      this.doors.forEach(d => {
        if (d.def.open) return;
        const f = this.doorFrame(d), g = new THREE.Group();
        g.position.set(f.cx, f.floor, f.cz); if (!f.spanX) g.rotation.y = Math.PI / 2;
        const kind = d.def.id === 'd1' ? 'debris' : d.def.id === 'd2' ? 'gate' : d.def.id === 'd5' ? 'blast' : 'shutter';
        if (kind === 'debris') { // a barricade of planks, desks and rubble
          for (let p = 0; p < 9; p++) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(f.w * U.vr(0.6, 1.05), 0.22, 0.12), wood);
            m.position.set(U.vr(-0.4, 0.4), 0.3 + p * 0.36, U.vr(-0.3, 0.3)); m.rotation.z = U.vr(-0.4, 0.4); m.rotation.y = U.vr(-0.2, 0.2); g.add(m);
          }
          const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), wood); desk.position.set(-0.6, 0.4, 0.4); desk.rotation.z = 0.3; g.add(desk);
        } else if (kind === 'gate') { // iron bars
          const iron = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.8 });
          for (let b = 0; b < 14; b++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, C), iron); m.position.set(-f.w / 2 + 0.15 + b * (f.w - 0.3) / 13, C / 2, 0); g.add(m); }
          for (const y of [0.4, 1.8, 3.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(f.w, 0.08, 0.08), iron); m.position.y = y; g.add(m); }
        } else { // shutter or blast door: a slab
          const m = new THREE.Mesh(new THREE.BoxGeometry(f.w, C, kind === 'blast' ? 0.5 : 0.15), metal); m.position.y = C / 2; g.add(m);
          const stripe = new THREE.MeshStandardMaterial({ color: 0x9a7a10, roughness: 0.7 });
          for (let s = 0; s < 5; s++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.02), stripe); st.position.set(-f.w / 2 + 0.5 + s * (f.w - 1) / 4, 1.1, kind === 'blast' ? 0.26 : 0.09); st.rotation.z = 0.6; g.add(st); }
        }
        // a glowing price board on both faces, so the first thing to buy is plain from across the room
        const sign = new THREE.MeshStandardMaterial({ map: S9.labelTexture([d.def.label, d.def.cost + ' pts'], { bg: '#1a120c', colour: '#ffd890', size: 30 }), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.8 });
        sign.emissiveMap = sign.map;
        for (const side of [1, -1]) {
          const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), sign);
          plate.position.set(0, 2.2, side * (kind === 'blast' ? 0.27 : 0.45)); if (side < 0) plate.rotation.y = Math.PI; g.add(plate);
        }
        this.group.add(g); d.mesh = g; d.kind = kind;
      });
    }
    setDoorOpen(d, on, instant) {
      d.opened = on;
      d.def.cells.forEach(([i, j]) => { this.open[this.idx(i, j)] = on ? 1 : 0; });
      if (instant && d.mesh) d.mesh.visible = !on;
      this.recomputeOpenRooms(); this.navDirty = true;
    }
    openDoor(d) { if (!d.opened) { this.setDoorOpen(d, true); d.anim = 0.0001; } }

    // ---- Windows: boarded openings --------------------------------------------------------
    buildWindows() {
      const C = this.map.ceiling, cs = this.cs;
      const wood = new THREE.MeshStandardMaterial({ map: S9.texture('wood'), roughness: 0.9, color: 0xb09070 });
      this.windows.forEach(w => {
        const [ci, cj] = w.cell, k = w.k;
        const room = this.rooms[w.room], wallMat = this.materials['w:' + ({ paint: 'paint', brick: 'brick', concrete: 'concrete', tile: 'walltile' }[room.wall] || 'paint')];
        const [cx, cz] = this.center(ci, cj), y0 = this.base[k];
        const g = new THREE.Group(); g.position.set(cx, y0, cz);
        // turn so local +z points into the room
        g.rotation.y = Math.atan2(w.inDir[0], w.inDir[1]);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(cs, 0.6, cs), wallMat); sill.position.y = 0.3; g.add(sill);
        const top = room.outdoor ? 6.2 : C;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(cs, top - 2.6, cs), wallMat); lintel.position.y = 2.6 + (top - 2.6) / 2; g.add(lintel);
        const jambMat = wood;
        for (const s of [-1, 1]) { const jb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.2), jambMat); jb.position.set(s * 0.8, 1.65, cs / 2 - 0.1); g.add(jb); }
        const n = tune.boards_per_window;
        for (let b = 0; b < n; b++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 0.07), wood);
          const home = { y: 0.95 + b * (1.4 / n), rz: (b % 2 ? 1 : -1) * U.vr(0.08, 0.28), z: cs / 2 + 0.04 + (b % 2) * 0.03 };
          m.position.set(U.vr(-0.05, 0.05), home.y, home.z); m.rotation.z = home.rz;
          m.userData.home = home; m.userData.fly = null; g.add(m); w.boardMeshes.push(m);
        }
        w.boards = n; w.mesh = g;
        // points used by zombies and the player
        w.inX = cx + w.inDir[0] * cs * 0.5; w.inZ = cz + w.inDir[1] * cs * 0.5; // the room-side edge
        w.repairX = cx + w.inDir[0] * cs * 0.9; w.repairZ = cz + w.inDir[1] * cs * 0.9;
        const a = w.def.alcove[w.def.alcove.length - 1]; [w.spawnX, w.spawnZ] = this.center(a[0], a[1]);
        this.group.add(g);
      });
    }
    setBoards(w, n) { // shows n boards; a board taken flies off, a board given snaps back
      n = U.clamp(n, 0, w.boardMeshes.length);
      w.boardMeshes.forEach((m, b) => {
        const want = b < n;
        if (want && !m.visible) { const h = m.userData.home; m.visible = true; m.position.set(0, h.y, h.z); m.rotation.set(0, 0, h.rz); m.userData.fly = null; }
        if (!want && m.visible && !m.userData.fly) m.userData.fly = { vx: U.vr(-1.5, 1.5), vy: U.vr(1, 3), vz: U.vr(-3, -1.5), t: 0 };
      });
      w.boards = n;
    }

    // ---- The hidden wall ----------------------------------------------------------------
    buildHidden() {
      if (!this.hidden) return;
      const h = this.hidden, cells = h.def.cells, cs = this.cs, C = this.map.ceiling;
      const mat = new THREE.MeshStandardMaterial({ map: S9.texture('crack'), roughness: 0.9 });
      const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
      const x0 = Math.min(...xs) * cs, x1 = (Math.max(...xs) + 1) * cs, z0 = Math.min(...ys) * cs, z1 = (Math.max(...ys) + 1) * cs;
      const y0 = this.base[this.idx(cells[0][0], cells[0][1])];
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, C, z1 - z0), mat); m.position.set((x0 + x1) / 2, y0 + C / 2, (z0 + z1) / 2); g.add(m);
      this.group.add(g); h.mesh = g; h.cx = (x0 + x1) / 2; h.cz = (z0 + z1) / 2; h.y0 = y0;
    }
    openHidden() {
      const h = this.hidden; if (!h || h.opened) return;
      h.opened = true; h.def.cells.forEach(([i, j]) => { this.open[this.idx(i, j)] = 1; });
      h.anim = 0.0001; this.recomputeOpenRooms(); this.navDirty = true;
    }

    // ---- Which rooms the player can reach ------------------------------------------------
    recomputeOpenRooms() {
      const [si, sj] = this.map.playerStart;
      const start = this.idx(Math.floor(si), Math.floor(sj));
      const seen = new Uint8Array(this.W * this.H), q = [start]; seen[start] = 1;
      this.rooms.forEach(r => { r.reachable = false; });
      while (q.length) {
        const k = q.pop(), i = k % this.W, j = (k / this.W) | 0;
        if (this.roomOf[k] >= 0 && this.type[k] !== ALCOVE && this.type[k] !== WINDOW) this.rooms[this.roomOf[k]].reachable = true;
        for (const [dx, dy] of DIRS) {
          const ni = i + dx, nj = j + dy; if (!this.inside(ni, nj)) continue;
          const nk = this.idx(ni, nj); if (seen[nk]) continue;
          const t = this.type[nk];
          if ((t === FLOOR || ((t === DOOR || t === HIDDEN) && this.open[nk])) && !this.pit[nk] && this.stepOK(k, nk)) { seen[nk] = 1; q.push(nk); }
        }
      }
      this.rooms.forEach(r => { if (r.reachable && !r.opened) { r.opened = true; this.onRoomOpened && this.onRoomOpened(r); } });
    }

    // ---- Lights -------------------------------------------------------------------------
    buildLights() {
      const cs = this.cs;
      this.lights = this.map.lights.map(L => {
        const x = L.at[0] * cs, z = L.at[1] * cs, y = this.floorAt(x, z) + L.h;
        const light = new THREE.PointLight(L.colour, 0, L.range, 2);
        light.position.set(x, y, z); this.scene.add(light);
        // the fixture: a caged bulb under a tin shade
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(L.colour), emissiveIntensity: 0 });
        const g = new THREE.Group(); g.position.set(x, y, z);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulbMat); g.add(bulb);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c3328, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 }));
        shade.position.y = 0.12; g.add(shade);
        const outdoor = this.outdoor(this.idx(Math.floor(L.at[0]), Math.floor(L.at[1])));
        if (!outdoor) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, this.map.ceiling - L.h), new THREE.MeshBasicMaterial({ color: 0x111111 })); cord.position.y = (this.map.ceiling - L.h) / 2 + 0.2; g.add(cord); }
        this.group.add(g);
        return { def: L, light, bulbMat, on: 0, target: 0, flickerT: U.vrand() * 10, delay: 0 };
      });
    }
    // power: false before the switch; lights come up in order of distance from `from`
    setPower(on, from) {
      this.lights.forEach(l => {
        const d = from ? Math.hypot(l.light.position.x - from.x, l.light.position.z - from.z) : 0;
        l.delay = on ? d * 0.06 : 0;
        l.target = l.def.always ? 1 : l.def.emergency ? (on ? 0 : 1) : (on ? 1 : 0);
      });
      this.powered = on;
    }
    updateLights(dt, time) {
      for (const l of this.lights) {
        if (l.delay > 0) { l.delay -= dt; continue; }
        l.on = U.approach(l.on, l.target, dt * 3);
        let f = 1;
        if (l.def.flicker) {
          l.flickerT += dt;
          const s = Math.sin(l.flickerT * 13.1) * Math.sin(l.flickerT * 3.7 + 1) * Math.sin(l.flickerT * 0.71);
          if (s > 1 - l.def.flicker * 0.6) f = 0.1; // the stutter
          else f = 0.85 + 0.15 * Math.sin(l.flickerT * 31);
        }
        l.light.intensity = l.def.power * l.on * f;
        l.bulbMat.emissiveIntensity = 3 * l.on * f;
      }
    }

    // ---- Props and decals -----------------------------------------------------------------
    buildProps() {
      this.map.props.forEach(p => {
        const x = p.at[0] * this.cs, z = p.at[1] * this.cs;
        const obj = S9.buildProp(p);
        obj.position.set(x, this.floorAt(x, z), z);
        obj.rotation.y = (p.rot || 0) * Math.PI / 2 + (p.toppled ? 0.4 : 0);
        this.group.add(obj);
        this.addPropBlocker(p, obj, x, z);
      });
    }
    /**
     * Gives a prop a hit box: its footprint at build time (a tree or lamppost only its trunk;
     * wall pipes none), turned with the prop. Cells whose centre the box covers, widened by a
     * zombie's radius, are closed to the flow field so zombies path around big props.
     */
    addPropBlocker(p, obj, x, z) {
      if (p.kind === 'pipes') return;
      let hw, hd, cx = 0, cz = 0;
      if (p.kind === 'tree') { hw = hd = 0.3; }
      else if (p.kind === 'lamppost') { hw = hd = 0.15; }
      else {
        const rot = obj.rotation.y; obj.rotation.y = 0; obj.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(obj); obj.rotation.y = rot; obj.updateMatrixWorld(true);
        hw = (bb.max.x - bb.min.x) / 2; hd = (bb.max.z - bb.min.z) / 2;
        cx = (bb.max.x + bb.min.x) / 2 - x; cz = (bb.max.z + bb.min.z) / 2 - z;
      }
      const a = obj.rotation.y, c = Math.cos(a), s = Math.sin(a);
      // three.js turns +x toward -z for a positive y rotation
      this.addBlocker({ x: x + cx * c + cz * s, z: z - cx * s + cz * c, hw, hd, c, s });
      const b = this.blockers[this.blockers.length - 1], m = 0.3, cs = this.cs;
      const ext = Math.hypot(hw, hd) + m, i0 = Math.floor((b.x - ext) / cs), i1 = Math.floor((b.x + ext) / cs);
      const j0 = Math.floor((b.z - ext) / cs), j1 = Math.floor((b.z + ext) / cs);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (!this.inside(i, j)) continue;
        if (this.inBlocker(b, (i + 0.5) * cs, (j + 0.5) * cs, m)) this.propSolid[this.idx(i, j)] = 1;
      }
    }
    /**
     * Adds something solid to stand against: { x, z, hw, hd, c, s } a turned box (c, s: cos and sin
     * of its turn), or { x, z, r, active } a circle; active() false switches it off for now.
     */
    addBlocker(b) {
      if (b.r == null && b.c == null) { b.c = 1; b.s = 0; }
      this.blockers.push(b);
      const cs = this.cs, ext = b.r != null ? b.r : Math.hypot(b.hw, b.hd);
      for (let j = Math.floor((b.z - ext) / cs) - 1; j <= Math.floor((b.z + ext) / cs) + 1; j++)
        for (let i = Math.floor((b.x - ext) / cs) - 1; i <= Math.floor((b.x + ext) / cs) + 1; i++) {
          if (!this.inside(i, j)) continue;
          const k = this.idx(i, j); (this.blockAt[k] || (this.blockAt[k] = [])).push(b);
        }
    }
    /** Is the point (x, z) within `pad` metres of blocker b? */
    inBlocker(b, x, z, pad) {
      if (b.active && !b.active()) return false;
      const dx = x - b.x, dz = z - b.z;
      if (b.r != null) return dx * dx + dz * dz < (b.r + pad) * (b.r + pad);
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      return Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad;
    }
    /** Pushes a circle at pos of `radius` out of every blocker near it. */
    pushOutBlockers(pos, radius) {
      if (!this.inside(...this.cellOf(pos.x, pos.z))) return;
      const list = this.blockAt[this.idx(...this.cellOf(pos.x, pos.z))]; if (!list) return;
      for (const b of list) {
        if (b.active && !b.active()) continue;
        const dx = pos.x - b.x, dz = pos.z - b.z;
        if (b.r != null) {
          const d = Math.hypot(dx, dz), m = b.r + radius;
          if (d < m && d > 1e-6) { pos.x = b.x + (dx / d) * m; pos.z = b.z + (dz / d) * m; }
          continue;
        }
        // into the box's own frame, find the nearest point on it, push out along that
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const nx = U.clamp(lx, -b.hw, b.hw), nz = U.clamp(lz, -b.hd, b.hd);
        let ox = lx - nx, oz = lz - nz; const d2 = ox * ox + oz * oz;
        if (d2 >= radius * radius) continue;
        if (d2 < 1e-8) { // centre inside the box: out through the nearest face
          const ex = b.hw - Math.abs(lx), ez = b.hd - Math.abs(lz);
          if (ex < ez) { ox = Math.sign(lx) || 1; oz = 0; const px = (Math.sign(lx) || 1) * (b.hw + radius); ox = px - lx; }
          else { oz = (Math.sign(lz) || 1) * (b.hd + radius) - lz; ox = 0; }
        } else { const d = Math.sqrt(d2), push = radius - d; ox = ox / d * push; oz = oz / d * push; }
        pos.x += ox * b.c + oz * b.s; pos.z += -ox * b.s + oz * b.c;
      }
    }
    buildDecals() {
      const tex = S9.texture('blood');
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.3 });
      this.map.blood.forEach(([i, j, kind, size]) => {
        const x = (i + 0.5) * this.cs, z = (j + 0.5) * this.cs;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
        m.rotation.x = -Math.PI / 2; m.rotation.z = U.vrand() * 6;
        m.position.set(x, this.floorAt(x, z) + 0.02, z); this.group.add(m);
      });
    }

    // ---- Collision: push a circle out of blocked cells ----------------------------------
    collide(pos, radius, who, extra) {
      const cs = this.cs;
      for (let pass = 0; pass < 2; pass++) {
        const hb = this.floorAt(pos.x, pos.z); // where the body stands: a cell far above or below is a wall to it
        const i0 = Math.floor((pos.x - radius) / cs), i1 = Math.floor((pos.x + radius) / cs);
        const j0 = Math.floor((pos.z - radius) / cs), j1 = Math.floor((pos.z + radius) / cs);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          if (!this.inside(i, j)) continue;
          const k = this.idx(i, j);
          const nx = U.clamp(pos.x, i * cs, (i + 1) * cs), nz = U.clamp(pos.z, j * cs, (j + 1) * cs);
          if (this.passableCell(k, who) && !(extra && extra(k)) && Math.abs(this.heightIn(k, nx, nz) - hb) <= STEP_MAX) continue;
          let dx = pos.x - nx, dz = pos.z - nz; const d2 = dx * dx + dz * dz;
          if (d2 >= radius * radius) continue;
          if (d2 < 1e-8) { // centre inside the cell: push out the nearest side
            const l = pos.x - i * cs, r = (i + 1) * cs - pos.x, t = pos.z - j * cs, b = (j + 1) * cs - pos.z, m = Math.min(l, r, t, b);
            if (m === l) pos.x = i * cs - radius; else if (m === r) pos.x = (i + 1) * cs + radius; else if (m === t) pos.z = j * cs - radius; else pos.z = (j + 1) * cs + radius;
            continue;
          }
          const d = Math.sqrt(d2), push = radius - d; pos.x += (dx / d) * push; pos.z += (dz / d) * push;
        }
        if (pass === 0) this.pushOutBlockers(pos, radius);
      }
    }

    // ---- Ray against walls, floors and ceilings -------------------------------------------
    // origin and dir: THREE.Vector3 (dir normalised). Returns { dist, point, normal } or null.
    raycast(o, d, maxDist) {
      const cs = this.cs, C = this.map.ceiling;
      let i = Math.floor(o.x / cs), j = Math.floor(o.z / cs);
      const stepI = d.x > 0 ? 1 : -1, stepJ = d.z > 0 ? 1 : -1;
      const tdx = Math.abs(d.x) > 1e-9 ? cs / Math.abs(d.x) : Infinity, tdz = Math.abs(d.z) > 1e-9 ? cs / Math.abs(d.z) : Infinity;
      let tmx = Math.abs(d.x) > 1e-9 ? ((d.x > 0 ? (i + 1) * cs - o.x : o.x - i * cs) / Math.abs(d.x)) : Infinity;
      let tmz = Math.abs(d.z) > 1e-9 ? ((d.z > 0 ? (j + 1) * cs - o.z : o.z - j * cs) / Math.abs(d.z)) : Infinity;
      let t = 0, lastAxis = -1;
      for (let guard = 0; guard < 200 && t <= maxDist; guard++) {
        if (!this.inside(i, j)) return null;
        const k = this.idx(i, j);
        if (this.shootable(k) && t > 0) {
          const p = new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
          const n = lastAxis === 0 ? new THREE.Vector3(-stepI, 0, 0) : new THREE.Vector3(0, 0, -stepJ);
          return { dist: t, point: p, normal: n };
        }
        if (t > 0 && this.type[k] !== SOLID && lastAxis >= 0) { // the face of a raised floor or a drop's edge
          const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t, h = this.heightIn(k, x, z);
          if (y < h - 0.02 || (!this.outdoor(k) && y > h + C + 0.02)) {
            const n = lastAxis === 0 ? new THREE.Vector3(-stepI, 0, 0) : new THREE.Vector3(0, 0, -stepJ);
            return { dist: t, point: new THREE.Vector3(x, y, z), normal: n };
          }
        }
        const tExit = Math.min(tmx, tmz, maxDist);
        // floor and ceiling inside this cell: check entry and exit heights
        if (this.type[k] !== SOLID) {
          const hit = this.surfaceHit(k, o, d, t, tExit, this.outdoor(k) ? Infinity : C);
          if (hit) return hit;
        }
        if (tExit >= maxDist) return null;
        if (tmx < tmz) { t = tmx; tmx += tdx; i += stepI; lastAxis = 0; } else { t = tmz; tmz += tdz; j += stepJ; lastAxis = 1; }
      }
      return null;
    }
    surfaceHit(k, o, d, t0, t1, C) {
      const f = tt => { const x = o.x + d.x * tt, z = o.z + d.z * tt, y = o.y + d.y * tt, h = this.heightIn(k, x, z); return [y - h, h + C - y]; };
      const [a0, b0] = f(t0), [a1, b1] = f(t1);
      const solve = (g, lo, hi) => { for (let s = 0; s < 12; s++) { const mid = (lo + hi) / 2; if (g(mid) > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; };
      let tf = Infinity, tc = Infinity;
      if (a0 > 0 && a1 <= 0) tf = solve(tt => f(tt)[0], t0, t1);
      if (C !== Infinity && b0 > 0 && b1 <= 0) tc = solve(tt => f(tt)[1], t0, t1);
      const tt = Math.min(tf, tc);
      if (tt === Infinity) return null;
      return { dist: tt, point: new THREE.Vector3(o.x + d.x * tt, o.y + d.y * tt, o.z + d.z * tt), normal: new THREE.Vector3(0, tt === tf ? 1 : -1, 0) };
    }
    // a clear line between two points (eye heights), for zombies seeing the player
    lineOfSight(a, b) {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length(); if (len < 1e-6) return true;
      d.divideScalar(len); const hit = this.raycast(a, d, len); return !hit;
    }
    // a straight walk between two points at ground level: every cell on the way passable
    walkLine(x0, z0, x1, z1, who) {
      const dist = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(dist / (this.cs * 0.25));
      let prevH = this.floorAt(x0, z0);
      for (let s = 1; s <= n; s++) {
        const x = U.lerp(x0, x1, s / n), z = U.lerp(z0, z1, s / n), [i, j] = this.cellOf(x, z);
        if (!this.passableAt(i, j, who)) return false;
        const h = this.floorAt(x, z); if (Math.abs(h - prevH) > STEP_MAX) return false; prevH = h;
        const list = this.blockAt[this.idx(i, j)];
        if (list) for (const b of list) if (this.inBlocker(b, x, z, 0.3)) return false;
      }
      return true;
    }

    // ---- The flow field zombies follow ---------------------------------------------------
    computeNav(tx, tz) {
      const [ti, tj] = this.cellOf(tx, tz);
      if (!this.inside(ti, tj)) return;
      const D = this.navDist; D.fill(Infinity);
      const start = this.idx(ti, tj); D[start] = 0;
      // a small binary heap keyed by distance
      const heap = [start];
      const push = k => { heap.push(k); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (D[heap[p]] <= D[heap[c]]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && D[heap[l]] < D[heap[m]]) m = l; if (r < heap.length && D[heap[r]] < D[heap[m]]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
      const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
      const done = new Uint8Array(D.length);
      while (heap.length) {
        const k = pop(); if (done[k]) continue; done[k] = 1;
        const i = k % this.W, j = (k / this.W) | 0;
        for (const [dx, dy, c] of N8) {
          const ni = i + dx, nj = j + dy; if (!this.inside(ni, nj)) continue;
          const nk = this.idx(ni, nj); if (!this.passable(nk, 'zombie')) continue;
          if (dx && dy) {
            if (!this.passableAt(i + dx, j, 'zombie') || !this.passableAt(i, j + dy, 'zombie')) continue;
            const a = this.idx(i + dx, j), b = this.idx(i, j + dy);
            if (!this.stepOK(k, a) || !this.stepOK(a, nk) || !this.stepOK(k, b) || !this.stepOK(b, nk)) continue;
          } else if (!this.stepOK(k, nk)) continue;
          const extra = this.type[nk] === WINDOW ? 2 : 0;
          const nd = D[k] + c + extra;
          if (nd < D[nk]) { D[nk] = nd; push(nk); }
        }
      }
      this.navDirty = false;
    }
    // the next point to head for from (x, z): the cheapest neighbour cell's centre
    nextStep(x, z) {
      const [i, j] = this.cellOf(x, z); if (!this.inside(i, j)) return null;
      const D = this.navDist, k = this.idx(i, j);
      let best = -1, bd = D[k];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const ni = i + dx, nj = j + dy; if (!this.inside(ni, nj)) continue;
        const nk = this.idx(ni, nj);
        if (dx && dy && (!this.passableAt(i + dx, j, 'zombie') || !this.passableAt(i, j + dy, 'zombie'))) continue;
        if (D[nk] < bd) { bd = D[nk]; best = nk; }
      }
      if (best < 0) return null;
      // look one further: if the next-next cell can be walked to straight, head there (smoother)
      const bi = best % this.W, bj = (best / this.W) | 0;
      let best2 = -1, bd2 = bd;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ni = bi + dx, nj = bj + dy; if ((!dx && !dy) || !this.inside(ni, nj)) continue;
        const nk = this.idx(ni, nj);
        if (dx && dy && (!this.passableAt(bi + dx, bj, 'zombie') || !this.passableAt(bi, bj + dy, 'zombie'))) continue;
        if (D[nk] < bd2) { bd2 = D[nk]; best2 = nk; }
      }
      if (best2 >= 0 && this.type[best] === FLOOR && this.type[best2] === FLOOR) {
        const [x2, z2] = this.center(best2 % this.W, (best2 / this.W) | 0);
        if (this.walkLine(x, z, x2, z2, 'zombie')) return { x: x2, z: z2, k: best2 };
      }
      const [x1, z1] = this.center(bi, bj);
      return { x: x1, z: z1, k: best };
    }

    // ---- Per frame: door, board and wall animations ---------------------------------------
    update(dt, time) {
      this.updateLights(dt, time);
      for (const d of this.doors) {
        if (!d.mesh || !d.anim) continue;
        d.anim += dt;
        if (d.kind === 'debris') { d.mesh.children.forEach((c, i) => { c.position.y -= dt * (2 + i * 0.3) * d.anim * 2; c.rotation.x += dt * (i % 2 ? 2 : -2); }); }
        else d.mesh.position.y += dt * 2.2;
        if (d.anim > 1.4) { d.mesh.visible = false; d.anim = 0; }
      }
      for (const w of this.windows) for (const m of w.boardMeshes) {
        const f = m.userData.fly; if (!f) continue;
        f.t += dt; f.vy -= 9.8 * dt;
        m.position.x += f.vx * dt; m.position.y += f.vy * dt; m.position.z += f.vz * dt; m.rotation.x += dt * 5;
        if (f.t > 0.8) { m.visible = false; m.userData.fly = null; }
      }
      const h = this.hidden;
      if (h && h.anim) {
        h.anim += dt; h.mesh.position.y -= dt * 3 * h.anim; h.mesh.rotation.x += dt * 0.2;
        if (h.anim > 1.2) { h.mesh.visible = false; h.anim = 0; }
      }
    }
  }
  World.SOLID = SOLID; World.FLOOR = FLOOR; World.DOOR = DOOR; World.WINDOW = WINDOW; World.ALCOVE = ALCOVE; World.HIDDEN = HIDDEN;
  S9.World = World;
})();
