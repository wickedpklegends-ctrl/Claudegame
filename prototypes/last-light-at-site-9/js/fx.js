// PROTOTYPE - NOT FOR PRODUCTION
// Visual effects: blood and spark particles, gibs that bounce, bullet holes, tracers,
// lightning arcs for the Aether Projector, explosions. Pools: nothing is made per shot.
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  class Particles {
    constructor(scene, n, size, blending) {
      this.n = n; this.i = 0;
      this.pos = new Float32Array(n * 3).fill(-999); this.col = new Float32Array(n * 3);
      this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.grav = new Float32Array(n);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
      this.mat = new THREE.PointsMaterial({ size, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false, blending: blending || THREE.NormalBlending });
      this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
    }
    emit(p, v, c, life, grav) {
      const k = this.i; this.i = (this.i + 1) % this.n;
      this.pos.set([p.x, p.y, p.z], k * 3); this.vel.set([v.x, v.y, v.z], k * 3); this.col.set([c.r, c.g, c.b], k * 3);
      this.life[k] = life; this.grav[k] = grav;
    }
    update(dt, world) {
      for (let k = 0; k < this.n; k++) {
        if (this.life[k] <= 0) continue;
        this.life[k] -= dt;
        const o = k * 3;
        this.vel[o + 1] -= this.grav[k] * dt;
        this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
        const fl = world.floorAt(this.pos[o], this.pos[o + 2], this.pos[o + 1] + 0.5);
        if (this.pos[o + 1] < fl + 0.02) { this.pos[o + 1] = fl + 0.02; this.vel[o] *= 0.3; this.vel[o + 1] = 0; this.vel[o + 2] *= 0.3; }
        if (this.life[k] <= 0) this.pos[o + 1] = -999;
      }
      this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
    }
  }
  class FX {
    constructor(scene, world) {
      this.scene = scene; this.world = world;
      this.blood = new Particles(scene, 700, 0.09);
      this.sparks = new Particles(scene, 300, 0.05, THREE.AdditiveBlending);
      this.dust = new Particles(scene, 300, 0.25);
      this.gibs = [];
      // bullet holes
      const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(10,8,6,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); return t; })();
      const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      const bloodMat = new THREE.MeshStandardMaterial({ map: S9.texture('blood'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.3 });
      this.holes = []; this.holeI = 0;
      for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), holeMat); m.visible = false; scene.add(m); this.holes.push(m); }
      this.splats = []; this.splatI = 0;
      for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bloodMat); m.visible = false; scene.add(m); this.splats.push(m); }
      // tracers and arcs
      this.lines = [];
      for (let i = 0; i < 24; i++) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
        const m = new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
        const l = new THREE.Line(g, m); l.visible = false; l.frustumCulled = false; l.userData.life = 0; scene.add(l); this.lines.push(l);
      }
      this.lineI = 0;
      // explosion flash
      this.flash = new THREE.PointLight(0xff9040, 0, 14, 2); scene.add(this.flash);
      this.fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(this.fireball); this.boomT = 0;
    }
    bloodBurst(p, dir, n, big) {
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        c.setRGB(U.vr(0.25, 0.45), 0, 0);
        const s = big ? 4 : 2.2;
        this.blood.emit(p, { x: dir.x * U.vr(0.5, 2) + U.vr(-1, 1) * s * 0.5, y: U.vr(0.2, 1.5) * s * 0.6, z: dir.z * U.vr(0.5, 2) + U.vr(-1, 1) * s * 0.5 }, c, U.vr(0.4, 1.2), 9.8);
      }
    }
    sparkBurst(p, n, colour) {
      const c = new THREE.Color(colour || 0xffc060);
      for (let i = 0; i < n; i++) this.sparks.emit(p, { x: U.vr(-2, 2), y: U.vr(0, 3), z: U.vr(-2, 2) }, c, U.vr(0.1, 0.35), 9.8);
    }
    dustBurst(p, n, spread) {
      const c = new THREE.Color(0x3a352c);
      for (let i = 0; i < n; i++) this.dust.emit({ x: p.x + U.vr(-0.3, 0.3), y: p.y + U.vr(0, 0.4), z: p.z + U.vr(-0.3, 0.3) }, { x: U.vr(-1, 1) * spread, y: U.vr(0.3, 1.5), z: U.vr(-1, 1) * spread }, c, U.vr(0.6, 1.6), 1.5);
    }
    hole(point, normal) {
      const m = this.holes[this.holeI]; this.holeI = (this.holeI + 1) % this.holes.length;
      m.visible = true; m.position.copy(point).addScaledVector(normal, 0.01);
      m.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
      this.sparkBurst(point, 4); this.dustBurst(point, 2, 0.4);
    }
    splat(x, z, size, y) {
      const m = this.splats[this.splatI]; this.splatI = (this.splatI + 1) % this.splats.length;
      m.visible = true; m.scale.setScalar(size); m.rotation.set(-Math.PI / 2, 0, U.vrand() * 6);
      m.position.set(x, this.world.floorAt(x, z, y) + 0.03, z);
    }
    line(points, colour, life, opacity) {
      const l = this.lines[this.lineI]; this.lineI = (this.lineI + 1) % this.lines.length;
      const arr = l.geometry.attributes.position.array;
      for (let i = 0; i < 16; i++) { const p = points[Math.min(i, points.length - 1)]; arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; }
      l.geometry.attributes.position.needsUpdate = true; l.geometry.setDrawRange(0, Math.min(16, points.length));
      l.material.color.set(colour); l.material.opacity = opacity || 0.8; l.visible = true; l.userData.life = life; l.userData.max = life;
    }
    tracer(a, b) { this.line([a, b], 0xffd890, 0.05, 0.6); }
    arc(a, b, colour) { // jagged lightning between two points
      const pts = [], n = 10;
      for (let i = 0; i <= n; i++) { const t = i / n, j = i === 0 || i === n ? 0 : 0.35; pts.push(new THREE.Vector3(U.lerp(a.x, b.x, t) + U.vr(-j, j), U.lerp(a.y, b.y, t) + U.vr(-j, j), U.lerp(a.z, b.z, t) + U.vr(-j, j))); }
      this.line(pts, colour || 0x80e8ff, 0.14, 1);
      this.sparkBurst(b, 8, colour || 0x80e8ff);
    }
    // a body part that flies off and bounces: mesh is reparented into the world
    gib(obj, vel, spin) {
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      obj.updateWorldMatrix(true, false); obj.matrixWorld.decompose(p, q, s);
      this.scene.add(obj); obj.position.copy(p); obj.quaternion.copy(q); obj.scale.copy(s);
      this.gibs.push({ obj, vel: vel.clone(), spin: spin || new THREE.Vector3(U.vr(-8, 8), U.vr(-8, 8), U.vr(-8, 8)), life: 7 });
    }
    explosion(p) {
      this.flash.position.copy(p); this.flash.position.y += 0.5; this.flash.intensity = 60; this.boomT = 0.5;
      this.fireball.position.copy(p); this.fireball.scale.setScalar(0.3); this.fireball.material.opacity = 1;
      this.sparkBurst(p, 40, 0xffa040); this.dustBurst(p, 30, 3);
    }
    update(dt) {
      this.blood.update(dt, this.world); this.sparks.update(dt, this.world); this.dust.update(dt, this.world);
      for (let i = this.gibs.length - 1; i >= 0; i--) {
        const g = this.gibs[i]; g.life -= dt; g.vel.y -= 9.8 * dt;
        g.obj.position.addScaledVector(g.vel, dt);
        g.obj.rotation.x += g.spin.x * dt; g.obj.rotation.y += g.spin.y * dt; g.obj.rotation.z += g.spin.z * dt;
        const fl = this.world.floorAt(g.obj.position.x, g.obj.position.z, g.obj.position.y + 0.5) + 0.08;
        if (g.obj.position.y < fl) { g.obj.position.y = fl; g.vel.y *= -0.3; g.vel.x *= 0.6; g.vel.z *= 0.6; g.spin.multiplyScalar(0.6); if (Math.abs(g.vel.y) > 1) this.bloodBurst(g.obj.position, { x: 0, z: 0 }, 3); }
        if (g.life < 1) g.obj.position.y -= dt * 0.3;
        if (g.life <= 0) { this.scene.remove(g.obj); this.gibs.splice(i, 1); }
      }
      if (this.gibs.length > 40) { const g = this.gibs.shift(); this.scene.remove(g.obj); }
      for (const l of this.lines) { if (!l.visible) continue; l.userData.life -= dt; l.material.opacity = Math.max(0, l.userData.life / l.userData.max); if (l.userData.life <= 0) l.visible = false; }
      if (this.boomT > 0) {
        this.boomT -= dt; const t = 1 - this.boomT / 0.5;
        this.flash.intensity = 60 * (1 - t); this.fireball.scale.setScalar(0.3 + t * 3); this.fireball.material.opacity = Math.max(0, 1 - t * 1.4);
        if (this.boomT <= 0) { this.flash.intensity = 0; this.fireball.material.opacity = 0; }
      }
    }
  }
  S9.FX = FX;
})();
