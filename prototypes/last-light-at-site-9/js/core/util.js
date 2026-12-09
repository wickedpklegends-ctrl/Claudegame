// PROTOTYPE - NOT FOR PRODUCTION
// Small shared helpers. vrand() is for looks only (sparks, debris): gameplay uses rng().
(function () {
  const S9 = window.S9 = window.S9 || {};
  let vseed = 12345;
  const U = S9.util = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    vrand() { // visual-only randomness, seeded so a replay looks the same
      vseed = (vseed + 0x6D2B79F5) | 0;
      let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    vr: (a, b) => a + (b - a) * U.vrand(),
    wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; },
    approach(v, target, rate) { return v < target ? Math.min(target, v + rate) : Math.max(target, v - rate); },
    damp: (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt),
    pick(arr, r) { return arr[Math.floor(r * arr.length) % arr.length]; },
    // weighted pick: items [{w, ...}], r in [0,1)
    weighted(items, r, weightOf) {
      let total = 0; for (const it of items) total += weightOf(it);
      let x = r * total;
      for (const it of items) { x -= weightOf(it); if (x <= 0) return it; }
      return items[items.length - 1];
    },
  };
})();
