// PROTOTYPE - NOT FOR PRODUCTION
// Weapon definitions. Add a weapon: add an entry here (and, for a wall buy, a line in the map).
// dmg: per bullet (per pellet for shotguns) · rpm: rounds a minute · auto: hold to fire
// mag/reserve: rounds · reload: seconds (perShell: shotgun loads one at a time)
// spreadHip/spreadAds: degrees of cone · recoil: degrees the view kicks up per shot
// headMul: headshot multiplier · pierce: zombies one bullet passes through · zoom: ADS fov divisor
// model: which viewmodel shape to build (js/models.js) · sound: gunshot voice (js/audio.js)
// crate: weight in the Mystery Crate (0 = never) · cost: wall-buy price
(function () {
  const S9 = window.S9 = window.S9 || {};
  S9.WEAPONS = {
    warden: {
      name: 'Warden P-9', cls: 'Pistol', model: 'pistol', sound: 'pistol',
      dmg: 34, rpm: 380, auto: false, mag: 8, reserve: 80, reload: 1.45,
      spreadHip: 2.4, spreadAds: 0.35, recoil: 1.6, headMul: 2.5, pierce: 1, zoom: 1.15, range: 60,
      crate: 0, cost: 0,
      up: { name: 'Warden "Widowmaker"', dmg: 110, mag: 14, reserve: 140, rpm: 460, recoil: 1.2, pierce: 2 },
    },
    kessler: {
      name: 'Kessler MP', cls: 'Submachine gun', model: 'smg', sound: 'smg',
      dmg: 30, rpm: 760, auto: true, mag: 32, reserve: 224, reload: 2.0,
      spreadHip: 3.4, spreadAds: 1.0, recoil: 0.75, headMul: 2.2, pierce: 1, zoom: 1.2, range: 45,
      crate: 10, cost: 1000,
      up: { name: 'Kessler "Swarm"', dmg: 85, mag: 48, reserve: 384, rpm: 900, recoil: 0.6 },
    },
    vanguard: {
      name: 'Vanguard Mk4', cls: 'Assault rifle', model: 'rifle', sound: 'rifle',
      dmg: 55, rpm: 600, auto: true, mag: 30, reserve: 210, reload: 2.4,
      spreadHip: 3.0, spreadAds: 0.45, recoil: 1.05, headMul: 2.5, pierce: 2, zoom: 1.35, range: 90,
      crate: 10, cost: 1400,
      up: { name: 'Vanguard "Lantern"', dmg: 150, mag: 45, reserve: 360, rpm: 680, recoil: 0.8 },
    },
    thresher: {
      name: 'Thresher 12', cls: 'Shotgun', model: 'shotgun', sound: 'shotgun',
      dmg: 38, pellets: 8, rpm: 70, auto: false, mag: 6, reserve: 54, reload: 0.42, perShell: true,
      spreadHip: 6.5, spreadAds: 4.2, recoil: 5.5, headMul: 1.6, pierce: 1, zoom: 1.1, range: 22,
      crate: 9, cost: 1200,
      up: { name: 'Thresher "Gravedigger"', dmg: 105, mag: 10, reserve: 100, rpm: 110, recoil: 4.5 },
    },
    longwatch: {
      name: 'Longwatch .50', cls: 'Sniper rifle', model: 'sniper', sound: 'sniper',
      dmg: 520, rpm: 48, auto: false, mag: 5, reserve: 45, reload: 3.0,
      spreadHip: 7.0, spreadAds: 0.0, recoil: 6.5, headMul: 4.0, pierce: 4, zoom: 4.0, range: 200,
      crate: 7, cost: 2000, scope: true,
      up: { name: 'Longwatch "Requiem"', dmg: 1600, mag: 8, reserve: 80, rpm: 64, recoil: 5 },
    },
    hammerline: {
      name: 'Hammerline M7', cls: 'Light machine gun', model: 'lmg', sound: 'lmg',
      dmg: 68, rpm: 640, auto: true, mag: 100, reserve: 400, reload: 4.6,
      spreadHip: 4.5, spreadAds: 1.1, recoil: 0.95, headMul: 2.2, pierce: 3, zoom: 1.3, range: 90,
      crate: 7, cost: 3000,
      up: { name: 'Hammerline "Avalanche"', dmg: 175, mag: 150, reserve: 750, rpm: 720, recoil: 0.75 },
    },
    aether: {
      name: 'Aether Projector', cls: 'Energy weapon', model: 'energy', sound: 'energy',
      dmg: 1500, rpm: 170, auto: false, mag: 12, reserve: 72, reload: 3.1,
      spreadHip: 1.5, spreadAds: 0.3, recoil: 3.2, headMul: 1.5, pierce: 1, zoom: 1.25, range: 70,
      crate: 3, cost: 0, chain: 4, chainRange: 7, // arcs to up to 4 more zombies within 7 m
      up: { name: 'Aether "Seraph"', dmg: 4000, mag: 24, reserve: 144, rpm: 220, chain: 8, chainRange: 10 },
    },
  };
  S9.TIER_MARK = ['', '', ' II', ' III'];
  S9.TIER_HEX = [0xffd090, 0xc070ff, 0xffa030, 0xff3040];        // glow of each Reforger tier
  S9.TIER_COLOUR = ['#c8bfa0', '#c890ff', '#ffb040', '#ff5060'];  // its HUD colour
  /** Reforger tier of a weapon slot's `upgraded` field: 0 none, 1-3 (true reads as 1). */
  S9.tierOf = function (upgraded) { return upgraded === true ? 1 : Math.max(0, Math.min(3, upgraded | 0)); };
  /**
   * Stats of a weapon in hand. Tier 1 merges the weapon's `up` block; tiers 2 and 3 scale tier 1's
   * damage, ammo, fire rate and reload by the tierN_* values in config.js and add one pierce each.
   */
  S9.weaponStats = function (id, upgraded) {
    const base = S9.WEAPONS[id], tier = S9.tierOf(upgraded);
    if (!tier) return Object.assign({}, base, { upgraded: 0, tier: 0 });
    const s = Object.assign({}, base, base.up, { upgraded: tier, tier });
    if (tier >= 2) {
      const dm = tier === 2 ? tune.tier2_dmg : tune.tier3_dmg, am = tier === 2 ? tune.tier2_ammo : tune.tier3_ammo;
      const fm = tier === 2 ? tune.tier2_fire : tune.tier3_fire;
      s.dmg = Math.round(s.dmg * dm); s.mag = Math.round(s.mag * am); s.reserve = Math.round(s.reserve * am);
      s.rpm = Math.round(s.rpm * fm); s.reload = s.reload * Math.pow(tune.tier_reload, tier - 1);
      s.pierce = (s.pierce || 1) + (tier - 1); s.recoil = s.recoil * 0.85;
      if (s.chain) s.chain += 2 * (tier - 1);
      s.name = s.name + S9.TIER_MARK[tier];
    }
    return s;
  };
})();
