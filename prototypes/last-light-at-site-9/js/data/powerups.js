// PROTOTYPE - NOT FOR PRODUCTION
// Power-up definitions. Add one: an entry here, a model shape in js/models.js (buildPowerup)
// and its effect in S9.applyPowerup (js/game.js). timed: lasts tune.powerup_time seconds.
(function () {
  const S9 = window.S9 = window.S9 || {};
  S9.POWERUPS = {
    resupply: { name: 'Resupply', desc: 'Full ammunition', colour: '#7fe08a', timed: false, weight: 3 },
    deadeye:  { name: 'Deadeye', desc: 'Every hit kills', colour: '#e8e0a0', timed: true, weight: 2 },
    doublepay:{ name: 'Double Pay', desc: 'Double points', colour: '#f0c040', timed: true, weight: 3 },
    blackout: { name: 'Blackout', desc: 'Every zombie drops dead', colour: '#ff6a3a', timed: false, weight: 1 },
    rebuild:  { name: 'Rebuild', desc: 'Every window boarded', colour: '#8ab4ff', timed: false, weight: 2 },
  };
})();
