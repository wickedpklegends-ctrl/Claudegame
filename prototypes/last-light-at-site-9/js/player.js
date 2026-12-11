// PROTOTYPE - NOT FOR PRODUCTION
// The player: first-person movement (walk, sprint, crouch, jump), the camera, the guns in the
// hands (fire, spread, recoil, aim down sights, reload, switch), the knife and grenades.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const DEG = Math.PI / 180;

  class Player {
    constructor(game) {
      this.game = game;
      const m = game.world.map, cs = m.cell;
      this.pos = new THREE.Vector3(m.playerStart[0] * cs, 0, m.playerStart[1] * cs);
      this.pos.y = game.world.floorAt(this.pos.x, this.pos.z);
      this.vel = new THREE.Vector3(); this.yaw = m.playerStart[2]; this.pitch = 0;
      this.eyeH = 1.65; this.onGround = true; this.crouch = 0; this.stamina = 1; this.winded = 0;
      this.maxHealth = tune.player_health; this.health = this.maxHealth; this.hurtT = 99; this.downed = false; this.downT = 0;
      this.perks = []; this.grenades = tune.grenades_start;
      this.weapons = []; this.cur = 0;
      this.eye = new THREE.Vector3();
      // hands state
      this.fireCd = 0; this.reload = null; this.switchT = 0; this.ads = 0; this.bloom = 0; this.sprinting = false; this.sprintOut = 0;
      this.kick = 0; this.kickYaw = 0; this.meleeT = 0; this.throwT = 0; this.bob = 0; this.bobAmt = 0; this.stepT = 0;
      this.flash = 0; this.triggerHeld = false;
      this.vm = new THREE.Group(); game.vmScene.add(this.vm);
      this.knife = S9.buildKnife(); this.knife.visible = false; game.vmScene.add(this.knife);
      this.nade = S9.buildGrenadeView(); this.nade.visible = false; game.vmScene.add(this.nade);
      this.flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: flashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      this.flashMesh.visible = false; game.vmScene.add(this.flashMesh);
      this.giveWeapon('warden', false);
    }
    has(perk) { return this.perks.includes(perk); }
    get weapon() { return this.weapons[this.cur]; }
    stats(w) { w = w || this.weapon; return S9.weaponStats(w.id, w.upgraded); }
    // ---- Weapons in hand ------------------------------------------------------------------
    giveWeapon(id, upgraded) {
      const s = S9.weaponStats(id, upgraded);
      const existing = this.weapons.findIndex(w => w.id === id);
      const slot = { id, upgraded, mag: s.mag, reserve: s.reserve };
      if (existing >= 0) { this.weapons[existing] = slot; this.cur = existing; }
      else if (this.weapons.length < 2) { this.weapons.push(slot); this.cur = this.weapons.length - 1; }
      else this.weapons[this.cur] = slot; // swaps out the gun in hand
      this.reload = null; this.switchT = 0.45; this.buildVM();
    }
    buildVM() {
      while (this.vm.children.length) this.vm.remove(this.vm.children[0]);
      const s = this.stats();
      this.gun = S9.buildViewGun(s.model, s.upgraded); this.vm.add(this.gun);
    }
    switchTo(i) {
      if (i === this.cur || !this.weapons[i] || this.switchT > 0) return;
      this.cur = i; this.reload = null; this.switchT = 0.5; this.buildVM(); this.game.sfx && this.game.sfx.rack();
    }
    refill(w) { const s = this.stats(w); w.mag = s.mag; w.reserve = s.reserve; }

    // ---- Every step ---------------------------------------------------------------------------
    update(dt, input) {
      const g = this.game;
      if (this.downed) return this.updateDowned(dt);
      // look
      this.yaw -= input.lookX; this.pitch = U.clamp(this.pitch - input.lookY, -1.45, 1.45);
      const turn = tune.key_turn_speed * dt;
      if (input.down.has('ArrowLeft')) this.yaw += turn; if (input.down.has('ArrowRight')) this.yaw -= turn;
      if (input.down.has('ArrowUp')) this.pitch = Math.min(1.45, this.pitch + turn * 0.6); if (input.down.has('ArrowDown')) this.pitch = Math.max(-1.45, this.pitch - turn * 0.6);
      // move
      const f = (input.down.has('KeyW') ? 1 : 0) - (input.down.has('KeyS') ? 1 : 0);
      const r = (input.down.has('KeyD') ? 1 : 0) - (input.down.has('KeyA') ? 1 : 0);
      const crouching = input.down.has('ControlLeft') || input.down.has('ControlRight') || input.down.has('KeyC');
      this.crouch = U.approach(this.crouch, crouching ? 1 : 0, dt * 6);
      const wantSprint = (input.down.has('ShiftLeft') || input.down.has('ShiftRight')) && f > 0 && !crouching && this.winded <= 0 && this.ads < 0.5 && this.meleeT <= 0;
      this.sprinting = wantSprint && this.stamina > 0;
      const sprintMult = this.has('fleetfoot') ? S9.PERKS.fleetfoot.sprintMult : 1, timeMult = this.has('fleetfoot') ? S9.PERKS.fleetfoot.sprintTimeMult : 1;
      if (this.sprinting) { this.stamina -= dt / (tune.sprint_time * timeMult); if (this.stamina <= 0) { this.winded = 1.2; this.stamina = 0; } this.sprintOut = 0.18; }
      else { this.stamina = Math.min(1, this.stamina + dt / 3); this.winded -= dt; this.sprintOut -= dt; }
      let speed = this.sprinting ? tune.sprint_speed * sprintMult : crouching ? tune.crouch_speed : tune.walk_speed;
      speed *= U.lerp(1, tune.ads_speed_mult, this.ads);
      const fw = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const wish = fw.multiplyScalar(f).add(rt.multiplyScalar(r)); if (wish.lengthSq() > 1) wish.normalize();
      const accel = this.onGround ? 60 : 12;
      this.vel.x = U.approach(this.vel.x, wish.x * speed, accel * dt); this.vel.z = U.approach(this.vel.z, wish.z * speed, accel * dt);
      if (input.hit.has('Space') && this.onGround) { this.vel.y = tune.jump_speed; this.onGround = false; }
      this.vel.y -= tune.gravity * dt;
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vel.y * dt;
      g.world.collide(this.pos, 0.34, 'player'); g.pushOutObstacles(this.pos, 0.34);
      const fl = g.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
      if (this.pos.y <= fl + (this.onGround ? 0.35 : 0)) { this.pos.y = fl; this.vel.y = Math.max(0, this.vel.y); this.onGround = true; }
      else this.onGround = false;
      const hs = Math.hypot(this.vel.x, this.vel.z);
      this.bobAmt = U.damp(this.bobAmt, this.onGround ? hs / tune.walk_speed : 0, 10, dt);
      this.bob += dt * hs * 2.2;
      this.stepT -= dt * hs; if (this.stepT <= 0 && this.onGround && hs > 1) { this.stepT = this.sprinting ? 2.4 : 2.0; g.sfx && g.sfx.footstep(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z), false); }
      // health comes back after a moment out of harm
      this.hurtT += dt;
      if (this.hurtT > tune.regen_delay && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + tune.regen_rate * dt);
      this.updateHands(dt, input);
    }
    updateDowned(dt) {
      this.downT += dt;
      if (this.downT > 3.5) { // Second Wind: back on your feet
        this.downed = false; this.health = this.maxHealth; this.hurtT = 99;
        this.game.events.push({ kind: 'revived' }); this.game.announce('SECOND WIND', '#3a8fd9');
      }
    }

    // ---- Hands: fire, reload, aim, knife, grenade --------------------------------------------
    updateHands(dt, input) {
      const g = this.game, w = this.weapon, s = this.stats();
      const rpmMult = this.has('hairtrigger') ? S9.PERKS.hairtrigger.rpmMult : 1;
      const relMult = this.has('quickhand') ? S9.PERKS.quickhand.reloadMult : 1;
      this.fireCd -= dt; this.switchT = Math.max(0, this.switchT - dt); this.flash = Math.max(0, this.flash - dt);
      this.bloom = Math.max(0, this.bloom - dt * 3); this.kick = U.damp(this.kick, 0, 10, dt); this.kickYaw = U.damp(this.kickYaw, 0, 10, dt);
      const busy = this.switchT > 0 || this.meleeT > 0 || this.throwT > 0;
      const wantAds = input.down.has('Mouse2') && !this.sprinting && !busy && !(this.reload && !s.perShell);
      this.ads = U.approach(this.ads, wantAds ? 1 : 0, dt * (s.scope ? 4 : 6));
      // switching guns
      if (input.hit.has('Digit1')) this.switchTo(0);
      if (input.hit.has('Digit2')) this.switchTo(1);
      if (input.hit.has('KeyQ') || input.hit.has('WheelDown') || input.hit.has('WheelUp')) this.switchTo((this.cur + 1) % this.weapons.length);
      // knife
      if (this.meleeT > 0) {
        this.meleeT -= dt;
        if (!this.meleeDone && this.meleeT < 0.3) { this.meleeDone = true; g.melee(); }
      } else if (input.hit.has('KeyV') && this.switchT <= 0 && this.throwT <= 0) {
        this.meleeT = 0.5; this.meleeDone = false; this.reload = null; g.sfx && g.sfx.knife();
      }
      // grenade
      if (this.throwT > 0) {
        this.throwT -= dt;
        if (!this.thrown && this.throwT < 0.25) { this.thrown = true; g.throwGrenade(); }
      } else if (input.hit.has('KeyG') && this.grenades > 0 && this.meleeT <= 0 && this.switchT <= 0) {
        this.grenades--; this.throwT = 0.55; this.thrown = false; this.reload = null; g.sfx && g.sfx.pin();
      }
      // reloading
      if (this.reload) {
        this.reload.t += dt;
        const R = this.reload;
        if (s.perShell) {
          if (R.t >= R.dur) {
            if (w.reserve > 0 && w.mag < s.mag) { w.mag++; w.reserve--; g.sfx && g.sfx.shell(); }
            R.t = 0; R.shells++;
            if (w.mag >= s.mag || w.reserve <= 0 || (input.down.has('Mouse0') && w.mag > 0)) { this.reload = null; g.sfx && g.sfx.rack(); this.fireCd = 0.2; }
          }
        } else {
          if (!R.out && R.t > R.dur * 0.25) { R.out = true; g.sfx && g.sfx.magOut(); }
          if (!R.inn && R.t > R.dur * 0.7) { R.inn = true; g.sfx && g.sfx.magIn(); }
          if (R.t >= R.dur) { const need = s.mag - w.mag, take = Math.min(need, w.reserve); w.mag += take; w.reserve -= take; this.reload = null; g.sfx && g.sfx.rack(); }
        }
      }
      const canStart = !this.reload && !busy && this.sprintOut <= 0;
      if (input.hit.has('KeyR') && canStart && w.mag < s.mag && w.reserve > 0) this.startReload(s, relMult);
      // firing
      const trig = input.down.has('Mouse0');
      const pull = input.hit.has('Mouse0') || (s.auto && trig);
      if (pull && this.reload && s.perShell && w.mag > 0) this.reload = null;
      if (pull && !this.reload && !busy && this.sprintOut <= 0 && this.fireCd <= 0) {
        if (w.mag > 0) {
          this.fireCd = 60 / (s.rpm * rpmMult); w.mag--;
          this.fire(s);
          if (w.mag > 0 && w.mag <= Math.ceil(s.mag * 0.2)) g.sfx && g.sfx.lowAmmo();
        } else if (input.hit.has('Mouse0')) {
          g.sfx && g.sfx.click(); this.fireCd = 0.25;
          if (w.reserve > 0) this.startReload(s, relMult);
        }
      }
      this.updateVM(dt, s);
    }
    startReload(s, relMult) {
      this.reload = { t: 0, dur: s.reload * relMult, out: false, inn: false, shells: 0 };
      if (s.perShell) this.reload.t = -0.2;
    }
    spread(s) { // degrees of cone right now
      const hs = Math.hypot(this.vel.x, this.vel.z);
      let hip = s.spreadHip * (1 + Math.min(1, hs / tune.walk_speed) * 0.35) * (this.crouch > 0.5 ? 0.8 : 1) * (this.onGround ? 1 : 2);
      hip += this.bloom;
      return U.lerp(hip, s.spreadAds + this.bloom * 0.3, this.ads);
    }
    fire(s) {
      const g = this.game, cam = g.camera;
      const n = s.pellets || 1, cone = this.spread(s) * DEG;
      const dirs = [];
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * Math.tan(cone);
        const d = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, -1).normalize().applyQuaternion(cam.quaternion);
        dirs.push(d);
      }
      g.shoot(cam.position.clone(), dirs, s, this.muzzleWorld());
      // recoil: the aim climbs (you pull it back down), the view kicks and settles
      const rec = s.recoil * DEG * (this.ads > 0.5 ? 0.65 : 1) * (this.crouch > 0.5 ? 0.8 : 1);
      this.pitch = Math.min(1.45, this.pitch + rec * 0.55); this.yaw += (rng() - 0.5) * rec * 0.5;
      this.kick += rec * 0.8; this.bloom = Math.min(s.spreadHip, this.bloom + s.spreadHip * 0.18);
      this.flash = 0.05; this.recoilAnim = 1;
      g.sfx && g.sfx.shot(s.sound, s.upgraded);
      g.events.push({ kind: 'shot', weapon: s.name });
    }
    muzzleWorld() {
      const cam = this.game.camera;
      return new THREE.Vector3(0.18, -0.15, -0.7).applyQuaternion(cam.quaternion).add(cam.position);
    }
    // ---- The view model: where the gun sits and how it moves ----------------------------------
    updateVM(dt, s) {
      const gun = this.gun, u = gun.userData;
      this.recoilAnim = Math.max(0, (this.recoilAnim || 0) - dt * 9);
      const hip = new THREE.Vector3(0.17, -0.17, -0.42), adsPos = new THREE.Vector3(0, -u.sightY, -0.3 - (u.len > 0.5 ? 0.05 : 0));
      const p = hip.clone().lerp(adsPos, this.ads);
      const bobA = this.bobAmt * (1 - this.ads * 0.85);
      p.x += Math.sin(this.bob) * 0.012 * bobA; p.y += Math.abs(Math.cos(this.bob)) * 0.012 * bobA;
      p.z += this.recoilAnim * 0.06 * (s.recoil > 3 ? 1.6 : 1);
      let rx = this.recoilAnim * 0.12 * Math.min(2, s.recoil / 2), ry = 0, rz = 0;
      if (this.sprinting) { p.x += 0.05; p.y -= 0.05; ry = 0.6; rx -= 0.25; rz = 0.2; }
      // reload: the gun dips and tilts; the magazine drops out and comes back
      if (this.reload) {
        const k = U.clamp(this.reload.t / this.reload.dur, 0, 1);
        if (s.perShell) { const b = Math.sin(Math.max(0, k) * Math.PI); p.y -= 0.03; rz += 0.35; rx += 0.15; u.mag.position.copy(u.magHome); u.mag.position.y -= b * 0.05; u.mag.position.x += 0.02; }
        else {
          const dip = Math.sin(k * Math.PI);
          p.y -= dip * 0.07; rx += dip * 0.35; rz += dip * 0.45;
          const off = k < 0.25 ? 0 : k < 0.7 ? Math.min(1, (k - 0.25) / 0.12) : Math.max(0, 1 - (k - 0.7) / 0.1);
          u.mag.position.copy(u.magHome); u.mag.position.y -= off * 0.25; u.mag.visible = !(k > 0.4 && k < 0.6);
          if (u.leftHand) u.leftHand.position.y = -0.07 - off * 0.12;
        }
      } else { u.mag.position.copy(u.magHome); u.mag.visible = true; }
      // the slide, bolt or pump cycles after a shot
      u.slide.position.copy(u.slideHome); u.slide.position.z += this.recoilAnim * (u.pump ? 0.08 : 0.04);
      if (this.switchT > 0) { const k = this.switchT / 0.5; p.y -= k * 0.3; rx -= k * 0.8; }
      gun.position.copy(p); gun.rotation.set(rx, ry, rz);
      gun.visible = !(s.scope && this.ads > 0.92) && this.meleeT <= 0.05 && this.throwT <= 0;
      if (u.glow) u.glow.material.emissiveIntensity = 1.6 + Math.sin(this.game.time * 6) * 0.6;
      // knife swing
      this.knife.visible = this.meleeT > 0.05;
      if (this.knife.visible) { const k = 1 - this.meleeT / 0.5; this.knife.position.set(U.lerp(0.35, -0.15, k), -0.2 + Math.sin(k * Math.PI) * 0.08, -0.4); this.knife.rotation.set(-0.3, U.lerp(0.9, -0.9, k), 0.6); }
      this.nade.visible = this.throwT > 0;
      if (this.nade.visible) { const k = 1 - this.throwT / 0.55; this.nade.position.set(0.2, -0.25 + Math.sin(k * Math.PI) * 0.15, -0.35 - k * 0.3); }
      // muzzle flash
      this.flashMesh.visible = this.flash > 0 && gun.visible;
      if (this.flashMesh.visible) {
        gun.updateMatrixWorld(true); const mp = new THREE.Vector3(); u.muzzle.getWorldPosition(mp);
        this.flashMesh.position.copy(mp); this.flashMesh.rotation.z = rng() * 6; this.flashMesh.scale.setScalar(s.model === 'shotgun' || s.model === 'sniper' ? 1.8 : 1);
        this.flashMesh.material.color.set(s.model === 'energy' ? 0x60e0ff : s.upgraded ? S9.TIER_HEX[s.tier] : 0xffd090);
      }
    }
    // ---- The camera ------------------------------------------------------------------------------
    applyCamera(cam, alpha) {
      const eye = U.lerp(1.65, 1.05, this.crouch) + Math.abs(Math.cos(this.bob)) * 0.04 * this.bobAmt * (1 - this.ads);
      let y = this.pos.y + eye;
      if (this.downed) y = this.pos.y + 0.5;
      cam.position.set(this.pos.x, y, this.pos.z); this.eye.copy(cam.position);
      cam.rotation.set(0, 0, 0, 'YXZ'); cam.rotation.order = 'YXZ';
      cam.rotation.y = this.yaw + this.kickYaw; cam.rotation.x = this.pitch + this.kick; cam.rotation.z = this.downed ? 0.4 : 0;
      const s = this.stats();
      const fov = tune.fov / U.lerp(1, s.zoom || 1.2, this.ads);
      if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    }
  }
  function flashTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.3, 'rgba(255,200,90,0.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = gr; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 12 : 32; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    g.fill();
    return new THREE.CanvasTexture(c);
  }
  S9.Player = Player;
})();
