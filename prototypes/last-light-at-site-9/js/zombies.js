// PROTOTYPE - NOT FOR PRODUCTION
// Zombies: a jointed body animated in code (walk, run, crawl, claw, tear boards, die), steering
// along the world's flow field, separating from each other, tearing boards and climbing in.
// The Director runs the rounds: how many, how tough, how fast, where they come from.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const V = () => new THREE.Vector3();
  const tmp = V(), tmp2 = V();

  class Zombie {
    constructor(game, kind, x, z, hp, opts) {
      this.game = game; this.kind = kind; this.def = S9.ENEMIES[kind];
      this.r = rng();
      this.obj = S9.buildEnemy(kind, this.r); game.scene.add(this.obj);
      this.parts = this.obj.userData.parts;
      this.pos = new THREE.Vector3(x, game.world.floorAt(x, z), z);
      this.vel = new THREE.Vector3(); this.yaw = rng() * Math.PI * 2;
      this.hp = this.maxHp = hp * this.def.hpMul; this.legDmg = 0;
      this.phase = rng() * 10; this.attackT = 0; this.attackCd = 0.5; this.flinch = 0; this.flinchDir = 1;
      this.growlT = 1 + rng() * 5; this.stepT = 0;
      this.state = opts.emerge ? 'emerge' : 'move'; this.emergeT = 0; this.yOff = opts.emerge ? -1.9 : 0;
      this.dead = false; this.deadT = 0; this.tearT = 0;
      this.stuckT = 0; this.lastProgress = this.pos.clone(); this.lifeT = 0;
      this.leap = null; this.leapCd = 2 + rng() * 2;
      this.speedMul = 0.9 + rng() * 0.2;
      this.sinkT = 0; this.headless = false;
      this.obj.position.copy(this.pos);
    }
    get speed() {
      const r = this.game.director.round;
      const late = 1 + Math.max(0, r - 10) * tune.speed_late_bonus;
      const base = this.kind === 'runner' ? tune.runner_speed : this.kind === 'crawler' ? tune.crawler_speed : this.kind === 'skitter' ? tune.skitter_speed : tune.shamble_speed;
      return Math.min(base * late * this.speedMul, this.kind === 'skitter' ? tune.skitter_speed_cap : tune.zombie_speed_cap);
    }
    // ---- Thinking and moving -----------------------------------------------------------------
    update(dt) {
      const g = this.game, w = g.world, p = g.player;
      if (this.dead) return this.updateDead(dt);
      this.lifeT += dt;
      if (this.state === 'emerge') {
        this.emergeT += dt; this.yOff = Math.min(0, -1.9 + this.emergeT * 1.4);
        if (this.emergeT > 1.4) { this.state = 'move'; this.yOff = 0; }
        if (U.vrand() < 0.3) g.fx.dustBurst(this.pos, 1, 0.6);
        this.face(p.pos.x - this.pos.x, p.pos.z - this.pos.z, dt, 3);
        this.animate(dt, 0.3); this.place(dt); return;
      }
      this.flinch = Math.max(0, this.flinch - dt * 4);
      this.attackCd -= dt; this.growlT -= dt;
      if (this.growlT <= 0) { g.sfx && g.sfx.growl(this.headPos(), this.kind, this.attackT > 0); this.growlT = 3 + rng() * 6; }
      const toP = tmp.set(p.pos.x - this.pos.x, 0, p.pos.z - this.pos.z), dist = toP.length();
      const dy = Math.abs(p.pos.y - this.pos.y);
      const reach = this.def.reach;
      const [ci, cj] = w.cellOf(this.pos.x, this.pos.z), k = w.idx(ci, cj);
      const cellType = w.type[k];
      const win = (cellType === S9.World.WINDOW || cellType === S9.World.ALCOVE) ? w.windows[w.windowAt[k]] : null;

      // skitters leap at you from a few metres
      if (this.leap) {
        this.leap.t += dt; this.leap.vy -= 18 * dt;
        this.pos.x += this.leap.vx * dt; this.pos.z += this.leap.vz * dt; this.yOff = Math.max(0, this.yOff + this.leap.vy * dt);
        if (!this.leap.hit && dist < 1.3 && dy < 1.6) { this.leap.hit = true; g.damagePlayer(tune.skitter_damage, this.pos); }
        if (this.leap.t > 0.2 && this.yOff <= 0) { this.leap = null; this.yOff = 0; this.leapCd = 2.5 + rng() * 2; }
        w.collide(this.pos, this.def.radius, 'zombie');
        this.animate(dt, 1); this.place(dt); return;
      }

      let want = null, speed = this.speed;
      // attack when close enough
      if (this.attackT > 0) {
        this.attackT += dt;
        if (!this.attackHit && this.attackT > 0.32) {
          this.attackHit = true;
          if (dist < reach * 1.35 && dy < 1.4 && !p.downed) g.damagePlayer(this.kind === 'skitter' ? tune.skitter_damage : tune.zombie_damage, this.pos);
        }
        if (this.attackT > 0.7) { this.attackT = 0; this.attackCd = tune.zombie_attack_gap; }
        speed *= 0.25;
      } else if (dist < reach && dy < 1.4 && this.attackCd <= 0 && !p.downed && (!win || win.boards === 0)) {
        this.attackT = 0.0001; this.attackHit = false; g.sfx && g.sfx.swipe(this.headPos());
      }
      if (this.kind === 'skitter' && !this.leap && this.attackT === 0) {
        this.leapCd -= dt;
        if (this.leapCd <= 0 && dist > 2.5 && dist < 6.5 && dy < 1 && w.lineOfSight(this.headPos(), p.eye)) {
          const sp = Math.min(10, dist * 2.2);
          this.leap = { t: 0, vx: (toP.x / dist) * sp, vz: (toP.z / dist) * sp, vy: 5, hit: false };
          g.sfx && g.sfx.growl(this.headPos(), 'skitter', true);
        }
      }

      // where to go: straight at the player when nothing is in the way, else the flow field
      const feet = this.pos.y - this.yOff;
      const sameArea = !win && dist < 14 && w.walkLine(this.pos.x, this.pos.z, p.pos.x, p.pos.z, 'zombie', feet, p.pos.y);
      if (sameArea) want = { x: p.pos.x, z: p.pos.z };
      else want = w.nextStep(this.pos.x, this.pos.z, feet);

      // at a boarded window: stop at the boards and tear them off
      let tearing = false;
      if (win && win.boards > 0) {
        const ex = win.inX - this.pos.x, ez = win.inZ - this.pos.z;
        const along = ex * win.inDir[0] + ez * win.inDir[1]; // metres to the boards
        if (along < 0.75 && cellType === S9.World.WINDOW) {
          tearing = true; this.tearT += dt;
          if (this.tearT > tune.board_tear_time) { this.tearT = 0; w.setBoards(win, win.boards - 1); g.sfx && g.sfx.tearBoard(new THREE.Vector3(win.inX, this.pos.y + 1.2, win.inZ)); }
          want = null; this.face(win.inDir[0], win.inDir[1], dt, 6);
          // you can swipe at a zombie through the boards, and it can claw you
          if (dist < reach + 0.4 && this.attackT === 0 && this.attackCd <= 0 && !p.downed) { this.attackT = 0.0001; this.attackHit = false; }
        }
      }
      if (!tearing) this.tearT = 0;
      this.tearing = tearing;

      // steering: toward the goal, away from neighbours
      const desire = tmp2.set(0, 0, 0);
      if (want) { desire.set(want.x - this.pos.x, 0, want.z - this.pos.z); const l = desire.length(); if (l > 0.01) desire.multiplyScalar(1 / l); }
      for (const o of g.director.zombies) {
        if (o === this || o.dead) continue;
        const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz, min = this.def.radius + o.def.radius + 0.15;
        if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2); desire.x += (dx / d) * (min - d) * 2.2; desire.z += (dz / d) * (min - d) * 2.2; }
      }
      const stopNear = sameArea && dist < reach * 0.8;
      const targetVel = stopNear ? new THREE.Vector3() : desire.normalize().multiplyScalar(speed);
      const acc = this.kind === 'runner' || this.kind === 'skitter' ? 10 : 6;
      this.vel.x = U.approach(this.vel.x, targetVel.x, acc * dt); this.vel.z = U.approach(this.vel.z, targetVel.z, acc * dt);
      if (tearing) this.vel.set(0, 0, 0);
      if (this.flinch > 0.5) this.vel.multiplyScalar(0.5);
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      w.collide(this.pos, this.def.radius, 'zombie');
      // the boards hold until they are all gone
      if (win && win.boards > 0) {
        const ex = win.inX - this.pos.x, ez = win.inZ - this.pos.z, along = ex * win.inDir[0] + ez * win.inDir[1];
        if (along < 0.45) { this.pos.x -= win.inDir[0] * (0.45 - along); this.pos.z -= win.inDir[1] * (0.45 - along); }
      }
      // turn to face where it walks, or the player when close
      if (dist < 3 && !win) this.face(toP.x, toP.z, dt, 8); else if (this.vel.lengthSq() > 0.05) this.face(this.vel.x, this.vel.z, dt, 6);

      // footsteps you can hear coming
      this.stepT -= dt * this.vel.length();
      if (this.stepT <= 0) { this.stepT = this.kind === 'runner' ? 1.4 : 1.0; if (dist < 22) g.sfx && g.sfx.footstep(this.pos, this.kind !== 'skitter'); }

      // unstick: a zombie that has made no progress is nudged, then quietly moved
      if (!tearing && this.attackT === 0) {
        this.stuckT += dt;
        if (this.stuckT > 2.5) {
          const moved = this.pos.distanceTo(this.lastProgress);
          if (moved < 0.6) { this.pos.x += U.vr(-0.4, 0.4); this.pos.z += U.vr(-0.4, 0.4); w.collide(this.pos, this.def.radius, 'zombie'); this.stuckCount = (this.stuckCount || 0) + 1; }
          else this.stuckCount = 0;
          if (this.stuckCount >= 4 && !g.canSee(this.headPos())) { g.director.respawn(this); this.stuckCount = 0; }
          this.stuckT = 0; this.lastProgress.copy(this.pos);
        }
      }
      // sill: climbing up into a window and down the other side
      const onSill = cellType === S9.World.WINDOW;
      this.yOff = U.approach(this.yOff, onSill ? 0.6 : 0, dt * 2.5);
      this.animate(dt, this.vel.length() / Math.max(0.5, speed));
      this.place(dt);
    }
    face(dx, dz, dt, rate) { const t = Math.atan2(dx, dz); this.yaw += U.wrapAngle(t - this.yaw) * Math.min(1, rate * dt); }
    place(dt) {
      const fl = this.game.world.floorAt(this.pos.x, this.pos.z, this.pos.y - (this.placedOff || 0));
      this.pos.y = fl + this.yOff; this.placedOff = this.yOff;
      this.obj.position.copy(this.pos); this.obj.rotation.set(0, this.yaw, 0);
    }
    headPos() { return new THREE.Vector3(this.pos.x, this.pos.y + (this.kind === 'crawler' ? 0.4 : this.kind === 'skitter' ? 0.7 : 1.6), this.pos.z); }

    // ---- Animation: every limb posed in code -------------------------------------------------------
    animate(dt, moveAmt) {
      const P = this.parts;
      if (this.kind === 'skitter') {
        this.phase += dt * (4 + moveAmt * 14);
        P.skLegs.forEach((l, i) => {
          const ph = this.phase + (i === 0 || i === 3 ? 0 : Math.PI);
          l.hip.rotation.x = Math.sin(ph) * 0.5 * moveAmt; l.kn.rotation.x = Math.max(0, Math.cos(ph)) * 0.4 * moveAmt;
        });
        P.body.position.y = 0.55 + Math.abs(Math.sin(this.phase)) * 0.06 * moveAmt;
        P.body.rotation.x = this.leap ? -0.4 : 0;
        const a = this.attackT > 0 ? Math.sin(Math.min(1, this.attackT / 0.5) * Math.PI) : 0;
        P.neck.rotation.x = -a * 0.6 - this.flinch * 0.5; P.jaw.rotation.x = 0.2 + a * 0.8 + Math.max(0, Math.sin(this.lifeT * 9)) * 0.15;
        return;
      }
      const crawl = !!P.crawl, run = this.kind === 'runner';
      this.phase += dt * (crawl ? 2 + moveAmt * 4 : run ? 3 + moveAmt * 9 : 1.5 + moveAmt * 4);
      const s = Math.sin(this.phase), c = Math.cos(this.phase);
      const [aL, aR] = P.arms, [lL, lR] = P.legs;
      const at = this.attackT > 0 ? Math.min(1, this.attackT / 0.7) : 0;
      if (crawl) {
        P.pelvis.position.y = 0.22; P.pelvis.rotation.x = Math.PI / 2 - 0.15;
        P.spine.rotation.x = 0.1; P.neck.rotation.x = -1.1 - this.flinch * 0.4;
        aL.sh.rotation.x = -2.5 + s * 0.6 * moveAmt; aR.sh.rotation.x = -2.5 - s * 0.6 * moveAmt;
        aL.el.rotation.x = -0.3 - Math.max(0, c) * 0.8; aR.el.rotation.x = -0.3 - Math.max(0, -c) * 0.8;
        aL.sh.rotation.z = 0.3; aR.sh.rotation.z = -0.3;
        lL.hip.rotation.x = 0.2 + s * 0.15; lR.hip.rotation.x = 0.2 - s * 0.15;
        if (at) { aL.sh.rotation.x = aR.sh.rotation.x = -2.9 + Math.sin(at * Math.PI) * 0.8; }
      } else {
        const ampH = run ? 0.85 : 0.4, ampK = run ? 1.3 : 0.6;
        P.pelvis.position.y = 0.95 - (run ? Math.abs(s) * 0.06 : Math.abs(s) * 0.03) * moveAmt;
        P.pelvis.rotation.x = 0; P.pelvis.rotation.y = s * 0.12 * moveAmt;
        lL.hip.rotation.x = -s * ampH * moveAmt; lR.hip.rotation.x = s * ampH * moveAmt;
        lL.kn.rotation.x = Math.max(0, c) * ampK * moveAmt + 0.05; lR.kn.rotation.x = Math.max(0, -c) * ampK * moveAmt + 0.05;
        P.spine.rotation.x = (run ? 0.45 : 0.22) - this.flinch * 0.7;
        P.spine.rotation.z = (this.r - 0.5) * 0.3 + (run ? 0 : Math.sin(this.phase * 0.5) * 0.06);
        P.neck.rotation.x = (run ? -0.25 : 0.1) - this.flinch * 0.6; P.neck.rotation.z = (this.r - 0.5) * 0.6;
        if (run) {
          aL.sh.rotation.x = s * 1.0 * moveAmt - 0.2; aR.sh.rotation.x = -s * 1.0 * moveAmt - 0.2;
          aL.el.rotation.x = aR.el.rotation.x = -1.3; aL.sh.rotation.z = 0.15; aR.sh.rotation.z = -0.15;
        } else {
          aL.sh.rotation.x = -1.3 + Math.sin(this.phase * 0.5) * 0.15; aR.sh.rotation.x = -1.35 - Math.sin(this.phase * 0.5 + 1) * 0.15;
          aL.el.rotation.x = aR.el.rotation.x = -0.25; aL.sh.rotation.z = 0.1; aR.sh.rotation.z = -0.1;
        }
        if (at || this.tearing) { // claw: both arms up, then down hard
          const k = this.tearing && !at ? (Math.sin(this.tearT / tune.board_tear_time * Math.PI * 2) * 0.5 + 0.5) : at;
          const up = k < 0.45 ? k / 0.45 : 1 - (k - 0.45) / 0.55;
          aL.sh.rotation.x = U.lerp(-1.3, -2.6, up) + (k > 0.45 ? 0.6 : 0); aR.sh.rotation.x = U.lerp(-1.3, -2.5, up) + (k > 0.45 ? 0.6 : 0);
          aL.el.rotation.x = aR.el.rotation.x = -0.6 * up;
          P.spine.rotation.x += up * -0.2 + (k > 0.45 ? 0.3 : 0);
        }
      }
      P.jaw.rotation.x = 0.3 + Math.max(0, Math.sin(this.lifeT * 7 + this.r * 9)) * 0.25 + at * 0.4;
    }

    // ---- Taking damage ------------------------------------------------------------------------
    // zone: head | body | legs. dir: the bullet's direction. Returns { killed, head }.
    hit(dmg, zone, dir, src) {
      if (this.dead) return { killed: false };
      const g = this.game;
      const head = zone === 'head';
      let d = dmg * (head ? (src.headMul || tune.headshot_mult) : zone === 'legs' ? 0.8 : 1);
      if (g.powerups.active.deadeye > 0) d = this.hp + 1;
      this.hp -= d; this.flinch = Math.min(1.2, this.flinch + (head ? 0.9 : 0.5));
      if (zone === 'legs') this.legDmg += d;
      if (this.hp <= 0) { this.die(dir, head, src); return { killed: true, head }; }
      // a zombie whose legs are wrecked may drop and keep crawling
      if (zone === 'legs' && !this.parts.crawl && this.kind !== 'skitter' && this.legDmg > this.maxHp * 0.45 && rng() < tune.crawler_chance) this.toCrawler();
      if (src.explosive && !this.parts.crawl && this.kind !== 'skitter' && rng() < tune.crawler_chance) this.toCrawler();
      return { killed: false, head };
    }
    toCrawler() {
      this.parts.legs.forEach(l => this.game.fx.gib(l.kn, new THREE.Vector3(U.vr(-2, 2), 2, U.vr(-2, 2)))); // the shins come off first
      S9.makeCrawler(this.obj); this.kind = 'crawler'; this.def = S9.ENEMIES.crawler;
      this.game.fx.bloodBurst(new THREE.Vector3(this.pos.x, this.pos.y + 0.5, this.pos.z), { x: 0, z: 0 }, 20, true);
    }
    die(dir, head, src) {
      const g = this.game; this.dead = true; this.deadT = 0;
      const P = this.parts;
      const hp = this.headPos();
      if (head && this.kind !== 'skitter') { // the head comes off
        g.fx.gib(P.head, new THREE.Vector3(dir.x * 3 + U.vr(-1, 1), U.vr(2, 4), dir.z * 3 + U.vr(-1, 1)));
        g.fx.bloodBurst(hp, dir, 30, true); g.sfx && g.sfx.headpop(hp); this.headless = true;
      } else g.fx.bloodBurst(hp.setY(hp.y - 0.3), dir, 14, src.explosive);
      if (src.explosive && this.kind !== 'skitter' && !P.crawl) { // limbs fly
        P.arms.forEach(a => { if (rng() < 0.5) g.fx.gib(a.el, new THREE.Vector3(U.vr(-4, 4), U.vr(3, 6), U.vr(-4, 4))); });
      }
      if (src.energy) { this.charred = true; this.obj.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.25); } }); }
      // the fall: tip over in the direction of the hit, limbs go slack
      const ad = new THREE.Vector3(dir.x, 0, dir.z); if (ad.lengthSq() < 1e-4) ad.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); ad.normalize();
      const force = src.explosive ? 5 : src.energy ? 3 : (src.force || 1.2);
      this.floorY = null;
      this.fall = { axis: new THREE.Vector3(ad.z, 0, -ad.x), angle: 0, vel: 1.5 + force * 0.6, dir: ad, slide: force * 0.9, bounced: 0 };
      this.slack = [];
      if (P.arms) [...P.arms.map(a => a.sh), ...P.arms.map(a => a.el), P.neck, ...(P.legs || []).map(l => l.hip), ...(P.legs || []).map(l => l.kn)].forEach(o => this.slack.push({ o, x: U.vr(-1.4, 1.0), z: U.vr(-0.8, 0.8) }));
      if (P.skLegs) P.skLegs.forEach(l => this.slack.push({ o: l.kn, x: 0, z: -l.s * 0.6 }));
      if (P.crawl || this.kind === 'skitter') this.fall.vel = 0;
      g.fx.splat(this.pos.x + ad.x * 0.8, this.pos.z + ad.z * 0.8, U.vr(0.8, 1.4), this.pos.y);
    }
    updateDead(dt) {
      this.deadT += dt;
      const f = this.fall, base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      if (f.vel > 0 || f.angle > 0) {
        f.vel += 9 * dt; f.angle += f.vel * dt;
        if (f.angle > Math.PI / 2) { f.angle = Math.PI / 2; if (f.bounced < 2 && f.vel > 2) { f.vel = -f.vel * 0.25; f.bounced++; } else f.vel = 0; }
      }
      if (f.slide > 0) { const s = f.slide * dt; this.pos.x += f.dir.x * s; this.pos.z += f.dir.z * s; f.slide = Math.max(0, f.slide - dt * 4); this.game.world.collide(this.pos, 0.3, 'zombie'); }
      const tip = new THREE.Quaternion().setFromAxisAngle(f.axis, -f.angle);
      this.obj.quaternion.copy(tip).multiply(base);
      for (const s of this.slack) { s.o.rotation.x = U.damp(s.o.rotation.x, s.x, 6, dt); s.o.rotation.z = U.damp(s.o.rotation.z, s.z, 6, dt); }
      if (this.kind === 'skitter') this.parts.body.position.y = U.damp(this.parts.body.position.y, 0.2, 6, dt);
      if (this.deadT < 0.6 && this.deadT > 0.2 && U.vrand() < 0.2) { const t = this.slack[Math.floor(U.vrand() * this.slack.length)]; if (t) t.o.rotation.x += U.vr(-0.4, 0.4); } // twitch
      const fl = this.game.world.floorAt(this.pos.x, this.pos.z, this.floorY != null ? this.floorY : this.pos.y);
      if (this.floorY == null) this.floorY = fl;
      const sink = this.deadT > 5 ? (this.deadT - 5) * 0.4 : 0;
      this.pos.y = fl + Math.max(0, this.yOff - this.deadT * 2) - sink;
      this.obj.position.copy(this.pos);
      if (this.deadT > 7) { this.remove(); return 'gone'; }
    }
    remove() { this.game.scene.remove(this.obj); this.gone = true; }
  }

  // ---- The round director --------------------------------------------------------------------
  class Director {
    constructor(game) {
      this.game = game; this.zombies = []; this.round = 0; this.state = 'break'; this.breakT = 3;
      this.toSpawn = 0; this.spawnT = 0; this.killed = 0; this.mutantNext = tune.mutant_first;
    }
    /**
     * Zombie health on round r. Rounds 1-9 grow by hp_per_round. From round 10 health follows the gun
     * a player can afford: the Vanguard's body damage at the tier expected that round (eased between
     * the tierN_round values) × hp_shots, never below round 9's; past tier3_round it grows by hp_mult_late.
     */
    hpFor(r) {
      const early = tune.hp_base + tune.hp_per_round * (Math.min(r, 9) - 1);
      if (r <= 9) return early;
      const pts = [[9, 0], [tune.tier1_round, 1], [tune.tier2_round, 2], [tune.tier3_round, 3]];
      const dmg = t => S9.weaponStats('vanguard', t).dmg;
      let ref = dmg(3);
      for (let i = 1; i < pts.length; i++) {
        const [r0, t0] = pts[i - 1], [r1, t1] = pts[i];
        if (r <= r1) { const k = (r - r0) / Math.max(1, r1 - r0); ref = dmg(t0) * Math.pow(dmg(t1) / dmg(t0), k); break; }
      }
      const late = Math.pow(tune.hp_mult_late, Math.max(0, r - tune.tier3_round));
      return Math.max(early, ref * tune.hp_shots) * late;
    }
    countFor(r) { const n = r - 1; return Math.floor(tune.zombies_base + tune.zombies_per_round * n + tune.zombies_sq * n * n); }
    get alive() { let n = 0; for (const z of this.zombies) if (!z.dead) n++; return n; }
    startRound() {
      const g = this.game;
      this.round++; this.mutant = this.round === this.mutantNext;
      if (this.mutant) this.mutantNext += tune.mutant_every + (rng() < 0.5 ? 1 : 0);
      this.toSpawn = this.mutant ? Math.min(30, tune.mutant_count_base + this.round * tune.mutant_count_per_round) | 0 : this.countFor(this.round);
      this.roundTotal = this.toSpawn; this.state = 'active'; this.spawnT = this.mutant ? 3.5 : 1.5;
      g.onRoundStart(this.round, this.mutant);
    }
    spawnGap() { return Math.max(tune.spawn_gap_min, tune.spawn_gap_start * Math.pow(0.88, this.round - 1)) * (this.mutant ? 0.8 : 1); }
    pickKind() {
      if (this.mutant) return 'skitter';
      const r = this.round; if (r < tune.runner_round) return 'shambler';
      const share = Math.min(tune.runner_share_max, tune.runner_share_start + (r - tune.runner_round) * tune.runner_ramp);
      return rng() < share ? 'runner' : 'shambler';
    }
    // spawn points the player can't see, in rooms they can reach, not too near and not too far
    spawnPoints(forMutant) {
      const g = this.game, w = g.world, p = g.player.pos, pts = [];
      w.windows.forEach(win => { if (w.rooms[win.room].reachable) pts.push({ x: win.spawnX, z: win.spawnZ, emerge: false, win }); });
      w.map.groundSpawns.forEach(s => { const room = w.rooms[w.roomIndex[s.room]]; if (room.reachable) { const [x, z] = w.center(s.cell[0], s.cell[1]); pts.push({ x, z, emerge: true }); } });
      const scored = pts.map(s => {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        const seen = g.canSee(new THREE.Vector3(s.x, w.floorAt(s.x, s.z) + 1, s.z));
        let score = d < 5 ? -50 : -Math.abs(d - 16);
        if (seen && s.emerge) score -= 40; if (seen) score -= 10;
        if (forMutant && s.win) score -= 4; // they prefer to come out of the floor
        return { s, score: score + rng() * 6 };
      }).sort((a, b) => b.score - a.score);
      return scored.map(x => x.s);
    }
    spawnOne() {
      const g = this.game, kind = this.pickKind(), pts = this.spawnPoints(kind === 'skitter');
      if (!pts.length) return;
      const s = pts[Math.min(pts.length - 1, Math.floor(rng() * Math.min(3, pts.length)))];
      const jit = s.emerge ? 0.5 : 0.2;
      const z = new Zombie(g, kind, s.x + U.vr(-jit, jit), s.z + U.vr(-jit, jit), this.hpFor(this.round), { emerge: s.emerge || kind === 'skitter' });
      this.zombies.push(z);
      if (kind === 'skitter') { g.fx.sparkBurst(new THREE.Vector3(s.x, z.pos.y + 1, s.z), 30, 0xc060ff); g.fx.arc(new THREE.Vector3(s.x, z.pos.y + 4, s.z), new THREE.Vector3(s.x, z.pos.y, s.z), 0xc060ff); g.sfx && g.sfx.zap(z.pos); }
      else if (s.emerge) g.sfx && g.sfx.emerge(z.pos);
    }
    respawn(z) { // a stuck zombie, out of sight, comes back in from a spawn point
      const pts = this.spawnPoints(); if (!pts.length) return;
      const s = pts[0]; z.pos.set(s.x, this.game.world.floorAt(s.x, s.z), s.z); z.vel.set(0, 0, 0); z.lastProgress.copy(z.pos);
    }
    update(dt) {
      const g = this.game;
      if (this.state === 'break') {
        this.breakT -= dt;
        if (this.breakT <= 0) this.startRound();
      } else {
        this.spawnT -= dt;
        if (this.toSpawn > 0 && this.spawnT <= 0 && this.alive < tune.max_alive) { this.spawnOne(); this.toSpawn--; this.spawnT = this.spawnGap(); }
        if (this.toSpawn <= 0 && this.alive === 0) {
          this.state = 'break'; this.breakT = tune.round_break;
          g.onRoundEnd(this.round, this.mutant);
        }
      }
      for (const z of this.zombies) z.update(dt);
      this.zombies = this.zombies.filter(z => !z.gone);
    }
    killAll(src) { for (const z of this.zombies) if (!z.dead) { z.hp = 0; z.die(new THREE.Vector3(U.vr(-1, 1), 0, U.vr(-1, 1)), false, src || {}); this.game.onKill(z, false, src || {}, true); } }
    clear() { for (const z of this.zombies) z.remove(); this.zombies = []; }
  }
  S9.Zombie = Zombie; S9.Director = Director;
})();
