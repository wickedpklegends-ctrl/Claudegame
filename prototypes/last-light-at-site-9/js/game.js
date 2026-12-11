// PROTOTYPE - NOT FOR PRODUCTION
// One run of the game: the scene and lights, the world, the player, the zombies, everything
// you can buy or use, power-ups, grenades, points, and the run's statistics.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  class Game {
    constructor(renderer, opts) {
      this.renderer = renderer; this.cheap = !!opts.cheap; this.sfx = opts.sfx || null;
      this.time = 0; this.events = opts.events;
      const scene = this.scene = new THREE.Scene();
      scene.background = new THREE.Color(0x07090c);
      scene.fog = new THREE.FogExp2(0x0a0d12, 0.042);
      this.fogIn = new THREE.Color(0x0a0d12); this.fogOut = new THREE.Color(0x1a2738); this.fogMutant = new THREE.Color(0x1a0f22);
      this.camera = new THREE.PerspectiveCamera(tune.fov, 16 / 9, 0.05, 140); this.camera.rotation.order = 'YXZ';
      scene.add(this.camera);
      this.vmScene = new THREE.Scene(); this.vmCamera = new THREE.PerspectiveCamera(55, 16 / 9, 0.01, 5);
      // light: a dim sky, a faint moon over the yard, the helmet lamp
      scene.add(new THREE.HemisphereLight(0x3a4658, 0x0c0a08, 0.55));
      const moon = new THREE.DirectionalLight(0x8090c0, 0.35); moon.position.set(40, 60, 10); scene.add(moon);
      this.lamp = new THREE.SpotLight(0xffe2b0, 14, 20, 0.55, 0.65, 2); this.lamp.position.set(0.25, -0.1, 0); this.camera.add(this.lamp);
      this.lamp.target.position.set(0, -0.2, -5); this.camera.add(this.lamp.target);
      this.muzzleLight = new THREE.PointLight(0xffc070, 0, 9, 2); scene.add(this.muzzleLight);
      this.vmScene.add(new THREE.HemisphereLight(0xc8ccd8, 0x403428, 2.2));
      const vmKey = new THREE.DirectionalLight(0xffe0c0, 1.2); vmKey.position.set(1, 2, 1); this.vmScene.add(vmKey);
      this.vmFlash = new THREE.PointLight(0xffc070, 0, 2, 2); this.vmFlash.position.set(0.1, 0, -0.6); this.vmScene.add(this.vmFlash);
      this.vmKey = vmKey;

      S9.initMaterials();
      this.world = new S9.World(S9.MAP, scene);
      this.world.onRoomOpened = r => { if (this.started) this.announce(r.name.toUpperCase(), '#c8bfa0', 2.2); };
      this.world.setPower(false); this.world.lights.forEach(l => { l.on = l.target; });
      this.fx = new S9.FX(scene, this.world);
      this.obstacles = [];
      this.director = new S9.Director(this);
      this.player = new S9.Player(this);
      this.points = tune.start_points;
      this.stats = { kills: 0, headshots: 0, earned: 0, round: 0, downs: 0 };
      this.powerups = { list: [], active: { deadeye: 0, doublepay: 0 }, droppedThisRound: 0 };
      this.grenades = [];
      this.messages = []; this.hitmark = 0; this.hitmarkKill = false; this.hurtFlash = 0; this.hurtDirs = [];
      this.boardPtsThisRound = 0; this.reels = 0; this.secretDone = false; this.reading = null;
      this.power = false; this.focus = null; this.repairT = 0; this.subtitle = null;
      this.buildInteractables();
      this.updateNav(true);
      this.started = true; this.over = false;
      this.screamT = 20;
    }

    // ---- Things you can use --------------------------------------------------------------------
    buildInteractables() {
      const w = this.world, cs = w.cs, list = this.interactables = [];
      const faceVec = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
      const place = (obj, o, back) => { // stand an object in its cell, its back to the wall behind it
        const [fx, fz] = faceVec[o.face || 's'];
        const x = (o.at[0] + 0.5) * cs - fx * (cs / 2 - back), z = (o.at[1] + 0.5) * cs - fz * (cs / 2 - back);
        obj.position.set(x, w.floorAt(x, z), z); obj.rotation.y = Math.atan2(fx, fz);
        this.scene.add(obj); return obj;
      };
      const front = (obj, d) => V(obj.position.x + Math.sin(obj.rotation.y) * d, obj.position.y + 1.2, obj.position.z + Math.cos(obj.rotation.y) * d);
      // doors
      w.doors.forEach(d => {
        if (d.def.open) return;
        const f = w.doorFrame(d);
        list.push({ kind: 'door', door: d, pos: V(f.cx, f.floor + 1.2, f.cz), r: 2.4,
          prompt: () => d.opened ? null : `Press E to ${d.def.label.toLowerCase()}  [${d.def.cost}]`,
          use: () => { if (this.spend(d.def.cost)) { w.openDoor(d); this.updateNav(true); this.sfx && this.sfx.door(V(f.cx, f.floor + 1, f.cz)); this.events.push({ kind: 'door', id: d.def.id }); } } });
      });
      // windows: hold E to rebuild
      w.windows.forEach(win => {
        list.push({ kind: 'window', win, pos: V(win.repairX, w.base[win.k] + 1.2, win.repairZ), r: 2.0, hold: true,
          prompt: () => win.boards < win.boardMeshes.length ? 'Hold E to rebuild the window' : null });
      });
      if (w.hidden) list.push({ kind: 'hidden', pos: V(w.hidden.cx, w.hidden.y0 + 1.2, w.hidden.cz - 1.0), r: 2.6,
        prompt: () => w.hidden.opened ? null : 'The plaster here is cracked and hollow. Press E to break through',
        use: () => { w.openHidden(); this.updateNav(true); this.sfx && this.sfx.wallBreak(V(w.hidden.cx, w.hidden.y0 + 1, w.hidden.cz)); this.fx.dustBurst(V(w.hidden.cx, w.hidden.y0 + 0.5, w.hidden.cz - 1), 40, 2); this.announce('A HIDDEN ROOM', '#9fe0a0'); } });
      this.crates = []; this.perkMachines = [];
      w.map.objects.forEach(o => {
        switch (o.type) {
          case 'wallbuy': {
            const wd = S9.WEAPONS[o.weapon];
            const obj = place(S9.buildWallBuy(o.weapon, wd.cost), o, 0.05);
            list.push({ kind: 'wallbuy', pos: front(obj, 0.9), r: 2.0, prompt: () => {
              const own = this.player.weapons.find(x => x.id === o.weapon);
              if (!own) return `Press E to buy ${wd.name}  [${wd.cost}]`;
              return `Press E for ${wd.name} ammo  [${own.upgraded ? tune.reforged_ammo_cost * S9.tierOf(own.upgraded) : Math.round(wd.cost / 2)}]`;
            }, use: () => {
              const own = this.player.weapons.find(x => x.id === o.weapon);
              if (!own) { if (this.spend(wd.cost)) { this.player.giveWeapon(o.weapon, false); this.events.push({ kind: 'buy', weapon: o.weapon }); } }
              else if (this.spend(own.upgraded ? tune.reforged_ammo_cost * S9.tierOf(own.upgraded) : Math.round(wd.cost / 2))) this.player.refill(own);
            } });
            break;
          }
          case 'grenades': {
            const obj = place(S9.buildGrenadeShelf(o.cost), o, 0.05);
            list.push({ kind: 'grenades', pos: front(obj, 0.9), r: 2.0, prompt: () => this.player.grenades >= tune.grenades_max ? 'Your grenade pouch is full' : `Press E to buy grenades  [${o.cost}]`,
              use: () => { if (this.player.grenades < tune.grenades_max && this.spend(o.cost)) this.player.grenades = tune.grenades_max; } });
            break;
          }
          case 'crate': {
            const obj = place(S9.buildCrate(), o, 0.6);
            const pallet = place(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.95), S9.mats.wood), o, 0.6);
            const c = { obj, pallet, spot: o.spot, state: 'idle', t: 0, display: null, result: null, uses: 0 };
            this.crates.push(c); this.addObstacle({ x: obj.position.x, z: obj.position.z, r: 0.85, active: () => obj.visible });
            list.push({ kind: 'crate', crate: c, pos: front(obj, 1.0), r: 2.2, prompt: () => this.cratePrompt(c), use: () => this.useCrate(c) });
            break;
          }
          case 'reforger': {
            const obj = place(S9.buildReforger(), o, 0.7);
            this.reforger = { obj, state: 'idle', t: 0, weapon: null, display: null };
            this.addObstacle({ x: obj.position.x, z: obj.position.z, r: 1.0 });
            list.push({ kind: 'reforger', pos: front(obj, 1.1), r: 2.3, prompt: () => this.reforgerPrompt(), use: () => this.useReforger() });
            break;
          }
          case 'perk': {
            const p = S9.PERKS[o.perk], obj = place(S9.buildPerkMachine(o.perk), o, 0.5);
            this.perkMachines.push({ obj, id: o.perk });
            this.addObstacle({ x: obj.position.x, z: obj.position.z, r: 0.7 });
            list.push({ kind: 'perk', pos: front(obj, 1.0), r: 2.1, prompt: () => {
              if (!this.power) return `${p.name}: needs power`;
              if (this.player.has(o.perk)) return `You already have ${p.name}`;
              return `Press E to drink ${p.name}  [${p.cost}]  ${p.desc}`;
            }, use: () => this.buyPerk(o.perk) });
            break;
          }
          case 'power': {
            const obj = place(S9.buildPowerSwitch(), o, 0.25); this.powerSwitch = obj;
            this.addObstacle({ x: obj.position.x, z: obj.position.z, r: 0.6 });
            list.push({ kind: 'power', pos: front(obj, 1.0), r: 2.2, prompt: () => this.power ? null : 'Press E to throw the main power switch', use: () => this.powerOn() });
            break;
          }
          case 'radio': {
            const obj = place(S9.buildRadio(), o, 0.3); this.radio = obj;
            this.addObstacle({ x: obj.position.x, z: obj.position.z, r: 0.5 });
            list.push({ kind: 'radio', pos: front(obj, 0.9), r: 2.0, prompt: () => {
              if (this.secretDone) return null;
              if (this.reels < 3) return `An old field radio. The reel spindle is empty  (${this.reels}/3 reels)`;
              return 'Press E to play the transmission';
            }, use: () => { if (this.reels >= 3 && !this.secretDone) this.playTransmission(); } });
            break;
          }
          case 'reel': {
            const obj = S9.buildReel(); const x = (o.at[0] + 0.5) * cs, z = (o.at[1] + 0.5) * cs;
            obj.position.set(x, w.floorAt(x, z) + 0.9, z); this.scene.add(obj);
            const it = { kind: 'reel', pos: obj.position.clone(), r: 1.8, taken: false, prompt: () => it.taken ? null : 'Press E to pick up the reel of film',
              use: () => { if (it.taken) return; it.taken = true; obj.visible = false; this.reels++; this.sfx && this.sfx.reel(); this.announce(`REEL ${this.reels} OF 3`, '#ffe08a', 2.5); this.events.push({ kind: 'reel', n: this.reels }); } };
            it.obj = obj; list.push(it);
            break;
          }
          case 'note': {
            const obj = place(S9.buildNote(), o, 0.02);
            list.push({ kind: 'note', pos: front(obj, 0.8), r: 1.9, prompt: () => this.reading === o ? null : 'Press E to read', use: () => { this.reading = o; this.readT = 0; } });
            break;
          }
        }
      });
      // the crate starts in one of its spots, chosen by the seed
      this.crateAt = Math.floor(rng() * 2); // the yard or the lab
      this.crates.forEach((c, i) => { c.obj.visible = i === this.crateAt; c.pallet.visible = i !== this.crateAt; });
    }
    /** A machine or crate: solid to the player here and to everyone through the world's blockers. */
    addObstacle(o) { this.obstacles.push(o); this.world.addBlocker(o); }
    pushOutObstacles(pos, r) {
      for (const o of this.obstacles) {
        if (o.active && !o.active()) continue;
        const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
        if (d < m && d > 1e-6) { pos.x = o.x + (dx / d) * m; pos.z = o.z + (dz / d) * m; }
      }
    }
    spend(n) {
      if (this.points < n) { this.sfx && this.sfx.deny(); this.announce('NOT ENOUGH POINTS', '#d05040', 1.2); return false; }
      this.points -= n; this.sfx && this.sfx.buy(); return true;
    }
    addPoints(n) {
      const m = this.powerups.active.doublepay > 0 ? 2 : 1;
      this.points += n * m; this.stats.earned += n * m;
      this.pointPops = this.pointPops || []; this.pointPops.push({ n: n * m, t: 0 });
    }
    announce(text, colour, dur) { this.messages.push({ text, colour: colour || '#e8dcc0', t: 0, dur: dur || 2.5 }); }

    // ---- The Mystery Crate -------------------------------------------------------------------------
    cratePrompt(c) {
      if (!c.obj.visible) return null;
      if (c.state === 'idle') return `Press E for a random weapon  [${tune.crate_cost}]`;
      if (c.state === 'offer' && c.result !== 'move') return `Press E to take the ${S9.WEAPONS[c.result].name}`;
      return null;
    }
    useCrate(c) {
      if (!c.obj.visible) return;
      if (c.state === 'idle') {
        if (!this.spend(tune.crate_cost)) return;
        c.state = 'spin'; c.t = 0; c.uses++;
        // the result is decided now; once in a while the crate gives up and moves
        const willMove = c.uses >= 3 && rng() < 1 / Math.max(1, tune.crate_moves_after - c.uses + 2);
        if (willMove) c.result = 'move';
        else {
          const pool = Object.keys(S9.WEAPONS).filter(id => S9.WEAPONS[id].crate > 0 && !this.player.weapons.some(w => w.id === id));
          c.result = U.weighted(pool, rng(), id => S9.WEAPONS[id].crate).toString();
        }
        this.sfx && this.sfx.crateOpen(c.obj.position);
        this.events.push({ kind: 'crate', result: c.result });
      } else if (c.state === 'offer' && c.result !== 'move') {
        this.player.giveWeapon(c.result, false); this.sfx && this.sfx.rack();
        this.events.push({ kind: 'crateTake', weapon: c.result });
        c.state = 'close'; c.t = 0; this.clearCrateDisplay(c);
      }
    }
    clearCrateDisplay(c) { if (c.display) { this.scene.remove(c.display); c.display = null; } }
    showCrateGun(c, id) {
      this.clearCrateDisplay(c);
      if (!id) return;
      c.display = S9.buildDisplayGun(id, false); c.display.scale.setScalar(1.6);
      c.display.position.copy(c.obj.position); c.display.position.y += 1.0; c.display.rotation.y = c.obj.rotation.y + Math.PI / 2;
      this.scene.add(c.display);
    }
    updateCrates(dt) {
      for (const c of this.crates) {
        const lid = c.obj.userData.lid;
        c.obj.userData.glow.emissiveIntensity = 1.2 + Math.sin(this.time * 3) * 0.6;
        if (c.state === 'idle') { lid.rotation.x = U.damp(lid.rotation.x, 0, 8, dt); continue; }
        c.t += dt;
        if (c.state === 'spin') {
          lid.rotation.x = U.damp(lid.rotation.x, -1.6, 6, dt);
          const ids = Object.keys(S9.WEAPONS).filter(id => S9.WEAPONS[id].crate > 0);
          const gap = 0.07 + c.t * 0.05; c.tick = (c.tick || 0) - dt;
          if (c.tick <= 0) { c.tick = gap; c.cycle = ((c.cycle || 0) + 1) % ids.length; this.showCrateGun(c, ids[c.cycle]); this.sfx && this.sfx.crateTick(c.obj.position); }
          if (c.display) c.display.position.y = c.obj.position.y + 0.8 + Math.min(1, c.t / 3) * 0.5;
          if (c.t > 3.3) {
            c.state = 'offer'; c.t = 0;
            if (c.result === 'move') { this.clearCrateDisplay(c); this.announce('THE CRATE HAS MOVED', '#ff6a3a'); this.sfx && this.sfx.crateMove(c.obj.position); this.points += tune.crate_cost; c.state = 'moving'; }
            else this.showCrateGun(c, c.result);
          }
        } else if (c.state === 'offer') {
          if (c.display) { c.display.position.y = c.obj.position.y + 1.3 - Math.min(1, c.t / 9) * 0.5; c.display.rotation.y += dt * 0.5; }
          if (c.t > 9) { c.state = 'close'; c.t = 0; this.clearCrateDisplay(c); }
        } else if (c.state === 'close') {
          lid.rotation.x = U.damp(lid.rotation.x, 0, 8, dt); if (c.t > 0.5) c.state = 'idle';
        } else if (c.state === 'moving') {
          c.obj.position.y -= dt * 0.6; c.obj.rotation.z = Math.sin(this.time * 20) * 0.05;
          if (c.t > 2.5) {
            c.obj.visible = false; c.obj.position.y += 2.5 * 0.6; c.obj.rotation.z = 0; c.pallet.visible = true; c.state = 'idle'; c.uses = 0;
            let next = this.crateAt; while (next === this.crateAt) next = Math.floor(rng() * this.crates.length);
            this.crateAt = next; const n = this.crates[next]; n.obj.visible = true; n.pallet.visible = false; n.state = 'idle'; n.uses = 0;
            this.fx.sparkBurst(V(n.obj.position.x, n.obj.position.y + 1, n.obj.position.z), 30, 0x60ff90);
          }
        }
      }
    }

    // ---- The Reforger ------------------------------------------------------------------------------
    reforgerPrompt() {
      const R = this.reforger, w = this.player.weapon;
      if (!this.power) return 'The Reforger: needs power';
      if (R.state === 'working') return null;
      if (R.state === 'ready') return `Press E to take the ${S9.weaponStats(R.weapon.id, R.tier).name}`;
      const tier = S9.tierOf(w.upgraded);
      if (tier >= 3) return 'This weapon is fully reforged (tier III)';
      if (this.player.weapons.length < 2) return 'The Reforger takes your gun: carry a second one first';
      return `Press E to reforge the ${S9.weaponStats(w.id, tier).name} to tier ${['I', 'II', 'III'][tier]}  [${this.reforgeCost(tier + 1)}]`;
    }
    /** Price of reforging a gun up to `tier` (1-3), from config.js. */
    reforgeCost(tier) { return [0, tune.reforge_cost, tune.reforge2_cost, tune.reforge3_cost][tier]; }
    useReforger() {
      const R = this.reforger, P = this.player;
      if (!this.power) return;
      if (R.state === 'idle') {
        const tier = S9.tierOf(P.weapon.upgraded);
        if (tier >= 3 || P.weapons.length < 2) return;
        if (!this.spend(this.reforgeCost(tier + 1))) return;
        R.weapon = P.weapons.splice(P.cur, 1)[0]; R.tier = tier + 1; P.cur = 0; P.reload = null; P.switchT = 0.5; P.buildVM();
        R.state = 'working'; R.t = 0; this.sfx && this.sfx.forge(R.obj.position);
        R.display = S9.buildDisplayGun(R.weapon.id, S9.tierOf(R.weapon.upgraded)); R.display.scale.setScalar(1.5);
        R.display.position.set(R.obj.position.x, R.obj.position.y + 0.75, R.obj.position.z); R.display.rotation.y = R.obj.rotation.y + Math.PI / 2; this.scene.add(R.display);
        this.events.push({ kind: 'reforge', weapon: R.weapon.id });
      } else if (R.state === 'ready') {
        P.giveWeapon(R.weapon.id, R.tier); this.scene.remove(R.display); R.display = null; R.state = 'idle'; R.weapon = null;
        this.announce('REFORGED  ' + ['', 'I', 'II', 'III'][R.tier], S9.TIER_COLOUR[R.tier], 1.6);
      }
    }
    updateReforger(dt) {
      const R = this.reforger; if (!R) return;
      const u = R.obj.userData;
      u.glow.emissiveIntensity = U.damp(u.glow.emissiveIntensity, this.power ? (R.state === 'working' ? 3 + Math.sin(this.time * 20) : 1) : 0, 4, dt);
      u.needle.rotation.z = R.state === 'working' ? Math.sin(this.time * 9) * 1.2 : -0.6;
      if (R.state === 'working') {
        R.t += dt; u.press.position.y = 1.9 - Math.abs(Math.sin(R.t * Math.PI / 0.7)) * 1.1;
        if (R.t > 1.5 && R.display && !R.display.userData.done) { // the gun comes out changed
          this.scene.remove(R.display); R.display = S9.buildDisplayGun(R.weapon.id, R.tier); R.display.scale.setScalar(1.5); R.display.userData.done = true;
          R.display.position.set(R.obj.position.x, R.obj.position.y + 0.75, R.obj.position.z); R.display.rotation.y = R.obj.rotation.y + Math.PI / 2; this.scene.add(R.display);
        }
        if (R.t > 3.6) { R.state = 'ready'; R.t = 0; u.press.position.y = 1.9; this.fx.sparkBurst(V(R.obj.position.x, R.obj.position.y + 1, R.obj.position.z), 30 + 20 * R.tier, S9.TIER_HEX[R.tier]); }
      } else if (R.state === 'ready') {
        R.t += dt; if (R.display) R.display.position.y = R.obj.position.y + 0.75 + Math.sin(this.time * 3) * 0.05;
        if (R.t > 14) { this.announce('THE REFORGER KEPT YOUR GUN', '#d05040'); this.scene.remove(R.display); R.display = null; R.state = 'idle'; R.weapon = null; }
      }
    }

    // ---- Perks and power -----------------------------------------------------------------------------
    buyPerk(id) {
      const p = S9.PERKS[id], P = this.player;
      if (!this.power || P.has(id) || !this.spend(p.cost)) return;
      P.perks.push(id); P.switchT = 1.4;
      if (id === 'ironhide') { P.maxHealth = p.health; P.health = p.health; }
      this.sfx && this.sfx.drink(Object.keys(S9.PERKS).indexOf(id));
      this.announce(p.name.toUpperCase(), p.colour, 2); this.events.push({ kind: 'perk', id });
    }
    powerOn() {
      if (this.power) return;
      this.power = true; this.world.setPower(true, this.powerSwitch.position);
      this.sfx && this.sfx.powerOn(); this.announce('POWER RESTORED', '#ffd070', 3.5);
      this.events.push({ kind: 'power' });
      this.powerSwitch.userData.lamp.emissive.set(0x40ff40);
    }
    updateMachines(dt) {
      if (this.powerSwitch) this.powerSwitch.userData.lever.rotation.x = U.damp(this.powerSwitch.userData.lever.rotation.x, this.power ? -0.7 : 0.7, 6, dt);
      for (const m of this.perkMachines) {
        const u = m.obj.userData, on = this.power ? 1.6 + Math.sin(this.time * 2 + m.obj.position.x) * 0.3 : 0;
        u.glow.emissiveIntensity = U.damp(u.glow.emissiveIntensity, on, 3, dt); u.sign.emissiveIntensity = this.power ? 0.8 : 0;
      }
      if (this.reforger) this.reforger.obj.userData.sign.emissiveIntensity = this.power ? 0.8 : 0;
      if (this.radio) this.radio.userData.dial.emissiveIntensity = this.subtitle ? 2 + Math.sin(this.time * 12) : 0.4;
      for (const it of this.interactables) if (it.kind === 'reel' && !it.taken) { it.obj.rotation.y += dt; it.obj.position.y = it.pos.y + Math.sin(this.time * 2) * 0.05; }
    }
    // ---- The secret: three reels, one radio ------------------------------------------------------------
    playTransmission() {
      this.secretDone = true; this.sfx && this.sfx.transmission(12);
      const lines = ['...this is Doctor Hale, Site 9, recording on the fourteenth...', '...the aether field does not heal them. It keeps them...', '...if anyone hears this: the reforging press can be overloaded...', '...I have left the prototype in the radio cabinet. Use it. Burn this place...'];
      this.subtitle = { lines, t: 0, dur: 12 };
      this.events.push({ kind: 'secret' });
    }
    updateSubtitle(dt) {
      const s = this.subtitle; if (!s) return;
      s.t += dt;
      if (s.t > s.dur && !s.rewarded) {
        s.rewarded = true; this.subtitle = null;
        this.player.giveWeapon('aether', true); this.addPoints(2500);
        this.announce('SECRET COMPLETE: AETHER "SERAPH"', '#ffe08a', 4);
      }
    }

    // ---- Shooting -----------------------------------------------------------------------------------
    // every zombie a ray passes through before maxDist, nearest first: [{ z, t, zone, point }]
    rayZombies(o, d, maxDist) {
      const hits = [], c = V(0, 0, 0), oc = V(0, 0, 0);
      for (const z of this.director.zombies) {
        if (z.dead || z.yOff < -1.2) continue;
        // a quick sphere around the whole body first
        c.set(z.pos.x, z.pos.y + 0.9, z.pos.z); oc.subVectors(c, o);
        const tc = oc.dot(d); if (tc < 0 || tc > maxDist + 1.5) continue;
        if (oc.lengthSq() - tc * tc > 1.6 * 1.6) continue;
        let best = null;
        for (const h of z.obj.userData.hit) {
          if (!h.obj.visible || (h.zone === 'head' && z.headless)) continue;
          h.obj.localToWorld(c.set(h.off[0], h.off[1], h.off[2]));
          oc.subVectors(c, o); const t = oc.dot(d); if (t < 0) continue;
          const d2 = oc.lengthSq() - t * t, r = h.r * z.obj.scale.x * (z.kind === 'skitter' ? 1.1 : 1);
          if (d2 > r * r) continue;
          const th = t - Math.sqrt(r * r - d2);
          if (th < maxDist && (!best || th < best.t || (h.zone === 'head' && th < best.t + 0.1))) best = { z, t: th, zone: h.zone };
        }
        if (best) { best.point = o.clone().addScaledVector(d, best.t); hits.push(best); }
      }
      return hits.sort((a, b) => a.t - b.t);
    }
    shoot(origin, dirs, s, muzzle) {
      let anyHit = false, anyKill = false;
      for (const d of dirs) {
        const wall = this.world.raycast(origin, d, s.range);
        const maxD = wall ? wall.dist : s.range;
        const hits = this.rayZombies(origin, d, maxD);
        const end = hits.length ? hits[0].point : wall ? wall.point : origin.clone().addScaledVector(d, s.range);
        if (s.chain) { // the Aether Projector: a bolt that arcs from one to the next
          this.fx.arc(muzzle, end, s.upgraded ? S9.TIER_HEX[s.tier] : 0x80e8ff);
          if (hits.length) {
            const struck = [hits[0].z]; let last = hits[0];
            const r0 = this.damageZombie(hits[0].z, s.dmg, hits[0].zone, d, s); anyHit = true; anyKill = anyKill || r0.killed;
            for (let i = 0; i < s.chain; i++) {
              let next = null, nd = s.chainRange;
              for (const z of this.director.zombies) { if (z.dead || struck.includes(z)) continue; const dd = z.pos.distanceTo(last.z.pos); if (dd < nd) { nd = dd; next = z; } }
              if (!next) break;
              const a = last.z.headPos(), b = next.headPos(); this.fx.arc(a, b, s.upgraded ? S9.TIER_HEX[s.tier] : 0x80e8ff);
              const r = this.damageZombie(next, s.dmg, 'body', b.clone().sub(a).normalize(), s); anyKill = anyKill || r.killed;
              struck.push(next); last = { z: next };
            }
            this.sfx && this.sfx.zap(end);
          } else if (wall) this.fx.sparkBurst(wall.point, 12, 0x80e8ff);
          continue;
        }
        if ((s.model === 'rifle' || s.model === 'lmg' || s.model === 'smg') && rng() < 0.5) this.fx.tracer(muzzle, end);
        let pierced = 0;
        for (const h of hits) {
          if (pierced >= (s.pierce || 1)) break;
          const r = this.damageZombie(h.z, s.dmg * (pierced ? 0.7 : 1), h.zone, d, s);
          this.fx.bloodBurst(h.point, d, h.zone === 'head' ? 8 : 5, false);
          anyHit = true; anyKill = anyKill || r.killed; pierced++;
        }
        if (wall && pierced < (s.pierce || 1)) this.fx.hole(wall.point, wall.normal);
      }
      if (anyHit) { this.hitmark = 0.22; this.hitmarkKill = anyKill; this.sfx && this.sfx.hitmark(anyKill); }
      this.muzzleLight.position.copy(muzzle); this.muzzleLight.intensity = s.model === 'energy' ? 12 : 9; this.muzzleLight.color.set(s.model === 'energy' ? 0x60e0ff : 0xffc070);
      this.vmFlash.intensity = 4;
    }
    damageZombie(z, dmg, zone, dir, src) {
      const r = z.hit(dmg, zone, dir, src);
      if (r.killed) this.onKill(z, r.head, src);
      else this.addPoints(tune.pts_hit);
      return r;
    }
    onKill(z, head, src, silent) {
      this.stats.kills++; if (head) this.stats.headshots++;
      if (!silent) this.addPoints(src.melee ? tune.pts_melee_kill : head ? tune.pts_headshot_kill : tune.pts_kill);
      this.events.push({ kind: 'kill', head: !!head, by: src.name || 'blast' });
      // a chance at a power-up
      const P = this.powerups, d = this.director;
      const lastOfMutants = d.mutant && d.toSpawn <= 0 && d.alive === 0;
      if (lastOfMutants) this.dropPowerup('resupply', z.pos);
      else if (!silent && P.droppedThisRound < tune.powerups_per_round && rng() < tune.powerup_chance) this.dropPowerup(null, z.pos);
    }
    melee() {
      const P = this.player, cam = this.camera, f = V(0, 0, -1).applyQuaternion(cam.quaternion);
      let best = null, bd = 2.1;
      for (const z of this.director.zombies) {
        if (z.dead) continue;
        const to = V(z.pos.x - P.pos.x, 0, z.pos.z - P.pos.z), d = to.length();
        if (d > bd) continue;
        to.normalize(); if (to.dot(V(f.x, 0, f.z).normalize()) < 0.5) continue;
        best = z; bd = d;
      }
      if (best) {
        const r = this.damageZombie(best, tune.melee_damage, 'body', f, { melee: true, name: 'Knife', force: 2 });
        best.flinch = 1.2; this.sfx && this.sfx.stab(); this.fx.bloodBurst(best.headPos().setY(best.pos.y + 1.2), f, 10, false);
        this.hitmark = 0.22; this.hitmarkKill = r.killed;
        // a little lunge
        P.vel.x += f.x * 3; P.vel.z += f.z * 3;
      }
    }
    throwGrenade() {
      const cam = this.camera, f = V(0, 0, -1).applyQuaternion(cam.quaternion);
      const mesh = S9.buildGrenadeWorld(); this.scene.add(mesh);
      const pos = cam.position.clone().addScaledVector(f, 0.5);
      const vel = f.clone().multiplyScalar(13); vel.y += 3; vel.x += this.player.vel.x * 0.5; vel.z += this.player.vel.z * 0.5;
      this.grenades.push({ mesh, pos, vel, fuse: tune.grenade_fuse, bounceT: 0 });
    }
    updateGrenades(dt) {
      for (let i = this.grenades.length - 1; i >= 0; i--) {
        const g = this.grenades[i]; g.fuse -= dt; g.bounceT -= dt;
        g.vel.y -= 16 * dt;
        const nx = g.pos.x + g.vel.x * dt, nz = g.pos.z + g.vel.z * dt;
        const [ci, cj] = this.world.cellOf(nx, g.pos.z), [di, dj] = this.world.cellOf(g.pos.x, nz);
        if (!this.world.passableAt(ci, cj, 'zombie') || this.world.shootable(this.world.idx(ci, cj))) { g.vel.x *= -0.45; this.bounce(g); } else g.pos.x = nx;
        if (!this.world.passableAt(di, dj, 'zombie') || this.world.shootable(this.world.idx(di, dj))) { g.vel.z *= -0.45; this.bounce(g); } else g.pos.z = nz;
        g.pos.y += g.vel.y * dt;
        const fl = this.world.floorAt(g.pos.x, g.pos.z, g.pos.y + 0.3) + 0.05;
        if (g.pos.y < fl) { g.pos.y = fl; if (g.vel.y < -1.5) this.bounce(g); g.vel.y = -g.vel.y * 0.35; g.vel.x *= 0.7; g.vel.z *= 0.7; }
        const ceil = this.world.floorAt(g.pos.x, g.pos.z, g.pos.y + 0.3) + this.world.map.ceiling - 0.1;
        if (g.pos.y > ceil && !this.world.outdoor(this.world.idx(...this.world.cellOf(g.pos.x, g.pos.z)))) { g.pos.y = ceil; g.vel.y = -Math.abs(g.vel.y) * 0.3; }
        g.mesh.position.copy(g.pos); g.mesh.rotation.x += dt * 8;
        if (g.fuse <= 0) { this.explode(g.pos); this.scene.remove(g.mesh); this.grenades.splice(i, 1); }
      }
    }
    bounce(g) { if (g.bounceT <= 0) { this.sfx && this.sfx.bounce(g.pos); g.bounceT = 0.1; } }
    explode(p) {
      this.fx.explosion(p); this.sfx && this.sfx.boom(p);
      const R = tune.grenade_radius, dmg = tune.grenade_damage * (1 + this.director.round * 0.15);
      const eye = p.clone(); eye.y += 0.4;
      for (const z of this.director.zombies) {
        if (z.dead) continue;
        const d = z.pos.distanceTo(p); if (d > R) continue;
        const c = V(z.pos.x, z.pos.y + 0.8, z.pos.z);
        if (!this.world.lineOfSight(eye, c)) continue;
        const dir = V(z.pos.x - p.x, 0, z.pos.z - p.z).normalize();
        const r = this.damageZombie(z, dmg * (1 - d / R * 0.7), 'body', dir, { explosive: true, name: 'Grenade', force: 5 });
        if (r.killed) this.hitmarkKill = true;
      }
      const pd = this.player.pos.distanceTo(p);
      if (pd < R * 0.7) this.damagePlayer(Math.round(45 * (1 - pd / (R * 0.7))), p, true);
      this.shake = 0.6;
    }

    // ---- Getting hurt ---------------------------------------------------------------------------------
    damagePlayer(n, from, self) {
      const P = this.player; if (P.downed || this.over) return;
      P.health -= n; P.hurtT = 0; this.hurtFlash = Math.min(1, this.hurtFlash + 0.6);
      this.sfx && this.sfx.hurt();
      if (from) { // which way it came from, for the screen edge marker
        const a = Math.atan2(from.x - P.pos.x, from.z - P.pos.z);
        this.hurtDirs.push({ a, t: 0 });
      }
      this.events.push({ kind: 'hurt', n, health: Math.max(0, P.health) });
      if (P.health <= 0) {
        P.health = 0; this.stats.downs++;
        if (P.has('secondwind')) {
          P.perks = P.perks.filter(p => p !== 'secondwind'); P.downed = true; P.downT = 0;
          for (const z of this.director.zombies) { if (z.dead) continue; const d = z.pos.distanceTo(P.pos); if (d < 8) { const dx = (z.pos.x - P.pos.x) / (d || 1), dz = (z.pos.z - P.pos.z) / (d || 1); z.pos.x += dx * 3; z.pos.z += dz * 3; this.world.collide(z.pos, 0.4, 'zombie'); z.flinch = 1.2; z.attackCd = 3; } }
          this.announce('YOU ARE DOWN', '#3a8fd9', 2);
        } else this.gameOver();
      }
    }
    gameOver() {
      this.over = true; this.overT = 0; this.sfx && this.sfx.gameOver();
      this.stats.round = this.director.round;
      this.events.push({ kind: 'gameover', round: this.director.round });
    }

    // ---- Power-ups ---------------------------------------------------------------------------------------
    dropPowerup(id, pos) {
      const P = this.powerups;
      if (!id) { const ids = Object.keys(S9.POWERUPS); id = U.weighted(ids, rng(), k => S9.POWERUPS[k].weight); }
      const mesh = S9.buildPowerup(id); const y = this.world.floorAt(pos.x, pos.z, pos.y) + 1.0;
      mesh.position.set(pos.x, y, pos.z); this.scene.add(mesh);
      P.list.push({ id, mesh, t: 0, y }); P.droppedThisRound++;
      this.sfx && this.sfx.powerupSpawn(mesh.position);
    }
    applyPowerup(id) {
      const P = this.player, def = S9.POWERUPS[id];
      this.sfx && this.sfx.powerupGrab(); this.announce(def.name.toUpperCase(), def.colour, 2.5);
      this.events.push({ kind: 'powerup', id });
      switch (id) {
        case 'resupply': P.weapons.forEach(w => P.refill(w)); P.grenades = tune.grenades_max; break;
        case 'deadeye': this.powerups.active.deadeye = tune.powerup_time; break;
        case 'doublepay': this.powerups.active.doublepay = tune.powerup_time; break;
        case 'blackout': this.director.killAll({ name: 'Blackout' }); this.addPoints(400); this.blackFlash = 1; break;
        case 'rebuild': this.world.windows.forEach(w => this.world.setBoards(w, w.boardMeshes.length)); this.addPoints(200); this.sfx && this.sfx.nail(P.pos); break;
      }
    }
    updatePowerups(dt) {
      const P = this.powerups;
      for (const k in P.active) P.active[k] = Math.max(0, P.active[k] - dt);
      for (let i = P.list.length - 1; i >= 0; i--) {
        const p = P.list[i]; p.t += dt;
        p.mesh.rotation.y += dt * 2; p.mesh.position.y = p.y + Math.sin(p.t * 3) * 0.12;
        const left = tune.powerup_linger - p.t; p.mesh.visible = left > 6 || Math.sin(p.t * (left > 3 ? 12 : 24)) > 0;
        const d = Math.hypot(p.mesh.position.x - this.player.pos.x, p.mesh.position.z - this.player.pos.z);
        if (d < 1.4 && Math.abs(p.y - 1 - this.player.pos.y) < 1.5) { this.applyPowerup(p.id); this.scene.remove(p.mesh); P.list.splice(i, 1); continue; }
        if (left <= 0) { this.scene.remove(p.mesh); P.list.splice(i, 1); }
      }
    }

    // ---- Rounds -------------------------------------------------------------------------------------------
    onRoundStart(n, mutant) {
      this.stats.round = n; this.boardPtsThisRound = 0; this.powerups.droppedThisRound = 0;
      if (n > 1) this.player.grenades = Math.min(tune.grenades_max, this.player.grenades + 2);
      this.roundFlash = 3;
      if (mutant) { this.sfx && this.sfx.mutantRound(); this.announce('THEY HAVE CHANGED', '#c060ff', 3.5); this.fogPulse = 1; }
      else this.sfx && this.sfx.roundStart(n);
      this.events.push({ kind: 'roundStart', round: n, mutant });
    }
    onRoundEnd(n, mutant) {
      this.sfx && this.sfx.roundEnd(); this.roundFlash = 3; this.roundEnded = n;
      this.events.push({ kind: 'roundEnd', round: n });
    }

    // ---- Seeing ------------------------------------------------------------------------------------------
    canSee(point) {
      const cam = this.camera;
      if (!this.frustum) { this.frustum = new THREE.Frustum(); this.pv = new THREE.Matrix4(); }
      this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pv);
      if (!this.frustum.containsPoint(point)) return false;
      return this.world.lineOfSight(cam.position, point);
    }
    updateNav(force) {
      const P = this.player, key = this.world.nodeOf(P.pos.x, P.pos.z, P.pos.y);
      if (force || this.world.navDirty || key !== this.navKey) { this.world.computeNav(P.pos.x, P.pos.z, P.pos.y); this.navKey = key; }
    }

    // ---- Interacting -----------------------------------------------------------------------------------------
    updateInteract(dt, input) {
      const P = this.player, cam = this.camera, f = V(0, 0, -1).applyQuaternion(cam.quaternion);
      let best = null, bs = Infinity;
      for (const it of this.interactables) {
        const dx = it.pos.x - P.pos.x, dz = it.pos.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d > it.r || Math.abs(it.pos.y - 1.2 - P.pos.y) > 2) continue;
        const p = it.prompt(); if (!p) continue;
        const facing = d < 0.6 ? 1 : (dx * f.x + dz * f.z) / d;
        if (facing < 0.2) continue;
        const score = d - facing * 1.5; if (score < bs) { bs = score; best = it; }
      }
      this.focus = best; this.prompt = best ? best.prompt() : null;
      if (this.reading) { this.readT += dt; const o = this.reading; const x = (o.at[0] + 0.5) * this.world.cs, z = (o.at[1] + 0.5) * this.world.cs; if (Math.hypot(x - P.pos.x, z - P.pos.z) > 3 || this.readT > 14 || (input.hit.has('KeyE') && this.readT > 0.2)) { this.reading = null; input.hit.delete('KeyE'); } }
      if (!best || P.downed) { this.repairT = 0; return; }
      if (best.hold) {
        if (input.down.has('KeyE') && best.kind === 'window') {
          const win = best.win;
          if (win.boards < win.boardMeshes.length) {
            this.repairT += dt; this.repairing = this.repairT / tune.board_fix_time;
            if (this.repairT >= tune.board_fix_time) {
              this.repairT = 0; this.world.setBoards(win, win.boards + 1); this.sfx && this.sfx.nail(V(win.inX, P.pos.y + 1.2, win.inZ));
              if (this.boardPtsThisRound < tune.board_pts_cap) { this.addPoints(tune.pts_board); this.boardPtsThisRound += tune.pts_board; }
              this.events.push({ kind: 'repair' });
            }
          }
        } else { this.repairT = 0; this.repairing = 0; }
      } else if (input.hit.has('KeyE')) best.use();
    }

    // ---- Every step ---------------------------------------------------------------------------------------
    update(dt, input) {
      this.time += dt;
      if (this.over) { this.overT += dt; this.director.update(dt * 0.4); this.fx.update(dt); this.world.update(dt, this.time); return; }
      this.player.update(dt, input);
      this.player.applyCamera(this.camera);
      this.camera.updateMatrixWorld();
      this.updateNav(false);
      this.director.update(dt);
      this.updateInteract(dt, input);
      this.updateCrates(dt); this.updateReforger(dt); this.updateMachines(dt); this.updateSubtitle(dt);
      this.updatePowerups(dt); this.updateGrenades(dt);
      this.world.update(dt, this.time); this.fx.update(dt);
      // the fog: cold blue under the open sky, near-black indoors, violet in a mutant round
      const [fi, fj] = this.world.cellOf(this.player.pos.x, this.player.pos.z);
      const out = this.world.inside(fi, fj) && this.world.outdoor(this.world.idx(fi, fj));
      const want = this.director.mutant && this.director.state === 'active' ? this.fogMutant : out ? this.fogOut : this.fogIn;
      this.scene.fog.color.lerp(want, Math.min(1, dt * 1.5)); this.scene.background.copy(this.scene.fog.color);
      // fading HUD timers
      this.hitmark = Math.max(0, this.hitmark - dt); this.hurtFlash = Math.max(0, this.hurtFlash - dt * 0.8);
      this.hurtDirs.forEach(h => { h.t += dt; }); this.hurtDirs = this.hurtDirs.filter(h => h.t < 1.2);
      this.messages.forEach(m => { m.t += dt; }); this.messages = this.messages.filter(m => m.t < m.dur);
      if (this.pointPops) { this.pointPops.forEach(p => { p.t += dt; }); this.pointPops = this.pointPops.filter(p => p.t < 0.9); }
      this.roundFlash = Math.max(0, (this.roundFlash || 0) - dt); this.blackFlash = Math.max(0, (this.blackFlash || 0) - dt * 1.5);
      this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 120); this.vmFlash.intensity = Math.max(0, this.vmFlash.intensity - dt * 60);
      this.shake = Math.max(0, (this.shake || 0) - dt * 1.5);
      // a distant scream, now and then
      this.screamT -= dt; if (this.screamT <= 0) { this.sfx && this.sfx.scream(); this.screamT = 25 + rng() * 30; }
      // low health heartbeat
      this.beatT = (this.beatT || 0) - dt;
      if (this.player.health < this.player.maxHealth * 0.4 && this.beatT <= 0) { this.sfx && this.sfx.heartbeat(); this.beatT = 0.9; }
    }
    render(alpha) {
      const r = this.renderer, cam = this.camera;
      if (!this.over) this.player.applyCamera(cam, alpha);
      else { cam.position.y = U.damp(cam.position.y, this.player.pos.y + 0.3, 2, 1 / 60); cam.rotation.z = U.damp(cam.rotation.z, 0.6, 2, 1 / 60); }
      if (this.shake > 0) { cam.rotation.x += (U.vrand() - 0.5) * this.shake * 0.05; cam.rotation.y += (U.vrand() - 0.5) * this.shake * 0.05; }
      cam.updateMatrixWorld();
      this.sfx && this.sfx.setListener(cam);
      // the gun is lit roughly like the room it is in
      this.vmLightT = (this.vmLightT || 0) - 1;
      if (this.vmLightT <= 0) {
        this.vmLightT = 10; let lvl = 0.25;
        for (const l of this.world.lights) { const d = l.light.position.distanceTo(cam.position); lvl += l.light.intensity / (1 + d * d) * 0.6; }
        this.vmLevel = U.clamp(lvl, 0.25, 1.6);
      }
      this.vmKey.intensity = this.vmLevel * 1.8;
      r.autoClear = false; r.clear();
      r.render(this.scene, cam);
      r.clearDepth();
      this.vmCamera.aspect = cam.aspect; this.vmCamera.updateProjectionMatrix();
      if (!this.over && !this.player.downed) r.render(this.vmScene, this.vmCamera);
    }
    dispose() {
      this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
  }
  S9.Game = Game;
})();
