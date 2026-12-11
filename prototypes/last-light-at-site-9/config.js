// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the earn, spend, get-overwhelmed-a-little-later loop pull you into one more round?
// Date: 2026-12-09
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// Per-weapon, per-perk and per-enemy stats live in js/data/*.js: each is one entry to add or edit.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  music_volume: { value: 0.35, min: 0, max: 1, step: 0.05 },

  // ---- Player (metres, seconds) ----
  start_points: { value: 500, min: 0, max: 50000, step: 50 },        // points at round 1
  player_health: { value: 125, min: 10, max: 500, step: 10 },        // without Ironhide: 3 zombie hits
  regen_delay: { value: 3.25, min: 0.5, max: 10, step: 0.25 },         // s out of harm before health returns
  regen_rate: { value: 60, min: 5, max: 300, step: 5 },              // health per s once regenerating
  walk_speed: { value: 4.4, min: 1, max: 10, step: 0.1 },            // m/s
  sprint_speed: { value: 6.8, min: 2, max: 14, step: 0.1 },          // m/s
  crouch_speed: { value: 2.2, min: 0.5, max: 6, step: 0.1 },         // m/s
  ads_speed_mult: { value: 0.6, min: 0.2, max: 1, step: 0.05 },      // move speed while aiming
  sprint_time: { value: 4.5, min: 1, max: 20, step: 0.5 },           // s of sprint before winded
  jump_speed: { value: 5.2, min: 2, max: 10, step: 0.1 },            // m/s upward
  gravity: { value: 16, min: 5, max: 40, step: 0.5 },                // m/s^2
  mouse_sens: { value: 1.0, min: 0.1, max: 4, step: 0.05 },          // settings menu changes this
  fov: { value: 75, min: 60, max: 100, step: 1 },                    // degrees
  key_turn_speed: { value: 2.2, min: 0.5, max: 6, step: 0.1 },       // rad/s with arrow keys

  // ---- Points ----
  pts_hit: { value: 10, min: 0, max: 100, step: 5 },                 // per damaging bullet
  pts_kill: { value: 60, min: 0, max: 500, step: 10 },               // body kill
  pts_headshot_kill: { value: 100, min: 0, max: 500, step: 10 },
  pts_melee_kill: { value: 130, min: 0, max: 500, step: 10 },
  pts_board: { value: 10, min: 0, max: 100, step: 5 },               // per board repaired
  board_pts_cap: { value: 500, min: 0, max: 5000, step: 50 },        // repair points per round, cap

  // ---- Rounds ----
  round_break: { value: 9, min: 2, max: 30, step: 1 },               // s between rounds
  zombies_base: { value: 6, min: 1, max: 50, step: 1 },              // round 1 count
  zombies_per_round: { value: 3, min: 0, max: 20, step: 0.5 },       // linear growth
  zombies_sq: { value: 0.06, min: 0, max: 2, step: 0.01 },           // quadratic growth
  max_alive: { value: 24, min: 4, max: 60, step: 1 },                // concurrent cap
  hp_base: { value: 150, min: 10, max: 2000, step: 10 },             // round 1 zombie health
  hp_per_round: { value: 90, min: 0, max: 1000, step: 10 },         // added each round to 9
  hp_mult_late: { value: 1.03, min: 1, max: 1.5, step: 0.005 },       // multiplied each round after tier3_round
  // From round 10, zombie health follows the Reforger tier a player can afford by then: health =
  // the reference gun's (Vanguard) body damage at that tier × hp_shots. Tiers are reached gradually.
  hp_shots: { value: 7, min: 2, max: 30, step: 0.5 },                 // body shots of the expected gun
  tier1_round: { value: 13, min: 10, max: 60, step: 1 },              // round a tier I gun is affordable
  tier2_round: { value: 19, min: 11, max: 70, step: 1 },              // round a tier II gun is affordable
  tier3_round: { value: 26, min: 12, max: 80, step: 1 },              // round a tier III gun is affordable
  spawn_gap_start: { value: 2.2, min: 0.2, max: 6, step: 0.1 },      // s between spawns, round 1
  spawn_gap_min: { value: 0.35, min: 0.1, max: 3, step: 0.05 },
  runner_round: { value: 5, min: 1, max: 30, step: 1 },              // first round with runners
  runner_ramp: { value: 0.06, min: 0, max: 1, step: 0.01 },         // runner share added per round
  runner_share_start: { value: 0.08, min: 0, max: 1, step: 0.01 },  // runner share on the first runner round
  runner_share_max: { value: 0.3, min: 0, max: 1, step: 0.01 },     // never more runners than this share
  shamble_speed: { value: 1.25, min: 0.3, max: 4, step: 0.05 },      // m/s
  runner_speed: { value: 4.4, min: 1, max: 9, step: 0.1 },           // m/s (player sprint outruns)
  speed_late_bonus: { value: 0.02, min: 0, max: 0.3, step: 0.01 },   // speed x per round after 10
  zombie_speed_cap: { value: 6.2, min: 2, max: 12, step: 0.1 },      // m/s: late zombies stay below sprint
  skitter_speed_cap: { value: 9, min: 2, max: 14, step: 0.1 },      // m/s: late skitters' top speed
  crawler_speed: { value: 0.9, min: 0.2, max: 4, step: 0.05 },
  zombie_damage: { value: 50, min: 5, max: 200, step: 5 },           // per swipe
  zombie_attack_gap: { value: 1.25, min: 0.3, max: 3, step: 0.05 },    // s between swipes
  board_tear_time: { value: 1.4, min: 0.2, max: 5, step: 0.1 },      // s per board torn off
  board_fix_time: { value: 0.55, min: 0.1, max: 3, step: 0.05 },     // s per board nailed back
  boards_per_window: { value: 6, min: 1, max: 10, step: 1 },
  crawler_chance: { value: 0.35, min: 0, max: 1, step: 0.05 },       // leg-wrecked zombie keeps crawling
  mutant_first: { value: 5, min: 2, max: 30, step: 1 },              // first mutant round
  mutant_every: { value: 4, min: 2, max: 10, step: 1 },              // rounds between them (+0..1)
  mutant_count_base: { value: 3, min: 1, max: 30, step: 1 },          // skitters in a mutant round: base
  mutant_count_per_round: { value: 1.2, min: 0, max: 5, step: 0.1 },  // + this × round (max 30)
  skitter_speed: { value: 6.0, min: 2, max: 12, step: 0.1 },
  skitter_damage: { value: 20, min: 5, max: 100, step: 5 },

  // ---- Shop ----
  crate_cost: { value: 950, min: 0, max: 5000, step: 50 },
  reforge_cost: { value: 5000, min: 0, max: 20000, step: 250 },     // Reforger tier I
  reforge2_cost: { value: 12500, min: 0, max: 50000, step: 250 },   // tier II
  reforge3_cost: { value: 25000, min: 0, max: 100000, step: 500 },  // tier III
  tier2_dmg: { value: 2.5, min: 1, max: 10, step: 0.1 },            // tier II damage × tier I
  tier3_dmg: { value: 6, min: 1, max: 20, step: 0.1 },              // tier III damage × tier I
  tier2_ammo: { value: 1.5, min: 1, max: 4, step: 0.1 },            // tier II mag and reserve × tier I
  tier3_ammo: { value: 2, min: 1, max: 4, step: 0.1 },              // tier III mag and reserve × tier I
  tier2_fire: { value: 1.15, min: 1, max: 2, step: 0.05 },          // tier II fire rate × tier I
  tier3_fire: { value: 1.3, min: 1, max: 2, step: 0.05 },           // tier III fire rate × tier I
  tier_reload: { value: 0.85, min: 0.3, max: 1, step: 0.05 },       // reload time × this per tier past I
  reforged_ammo_cost: { value: 2500, min: 0, max: 10000, step: 250 },
  crate_moves_after: { value: 6, min: 2, max: 30, step: 1 },         // average uses before it moves
  grenades_start: { value: 2, min: 0, max: 8, step: 1 },
  grenades_max: { value: 4, min: 1, max: 10, step: 1 },
  grenade_damage: { value: 320, min: 10, max: 5000, step: 10 },
  grenade_radius: { value: 6, min: 1, max: 15, step: 0.5 },
  grenade_fuse: { value: 2.4, min: 0.5, max: 6, step: 0.1 },
  melee_damage: { value: 150, min: 10, max: 2000, step: 10 },

  // ---- Power-ups ----
  powerup_chance: { value: 0.03, min: 0, max: 0.5, step: 0.005 },    // per kill
  powerups_per_round: { value: 4, min: 0, max: 20, step: 1 },
  powerup_time: { value: 20, min: 3, max: 60, step: 1 },             // s Deadeye and Double Pay last
  powerup_linger: { value: 25, min: 5, max: 60, step: 1 },           // s a dropped one waits

  headshot_mult: { value: 2.5, min: 1, max: 10, step: 0.1 },         // default; weapons may override
};
