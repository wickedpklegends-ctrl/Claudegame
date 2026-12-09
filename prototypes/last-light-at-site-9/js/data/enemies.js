// PROTOTYPE - NOT FOR PRODUCTION
// Enemy kinds. Add one: an entry here and a body in js/models.js (buildEnemy). The round
// director (js/zombies.js) picks kinds; speed and health come from config.js by round.
// radius: body size for collisions · height: to the top of the head · hp: x the round's health
// head/body/legs: hit boxes as [y from, y to, half width] in metres above the feet
(function () {
  const S9 = window.S9 = window.S9 || {};
  S9.ENEMIES = {
    shambler: { name: 'Shambler', model: 'shambler', radius: 0.36, hpMul: 1, reach: 1.25,
                head: [1.5, 1.82, 0.16], body: [0.85, 1.5, 0.3], legs: [0, 0.85, 0.28] },
    runner:   { name: 'Runner', model: 'runner', radius: 0.34, hpMul: 1, reach: 1.25,
                head: [1.42, 1.74, 0.16], body: [0.8, 1.42, 0.3], legs: [0, 0.8, 0.26] },
    crawler:  { name: 'Crawler', model: 'crawler', radius: 0.4, hpMul: 1, reach: 1.0,
                head: [0.25, 0.62, 0.2], body: [0, 0.4, 0.42], legs: [-1, -1, 0] },
    skitter:  { name: 'Skitter', model: 'skitter', radius: 0.42, hpMul: 0.45, reach: 1.5,
                head: [0.5, 0.95, 0.24], body: [0.15, 0.7, 0.45], legs: [-1, -1, 0] },
  };
})();
