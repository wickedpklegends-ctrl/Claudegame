// PROTOTYPE - NOT FOR PRODUCTION
// Perk definitions. Add a perk: an entry here, a machine in the map, and its effect where
// player code reads S9.hasPerk('<id>'). colour: the machine's light and the HUD icon.
// glyph: the drawn icon shape in the HUD (js/hud.js drawPerkIcon). shape: the machine's build.
(function () {
  const S9 = window.S9 = window.S9 || {};
  S9.PERKS = {
    ironhide:   { name: 'Ironhide Tonic', cost: 2500, colour: '#c8322a', glyph: 'shield', shape: 'tall',
                  desc: 'Take two and a half times the punishment', health: 250 },
    quickhand:  { name: 'Quickhand Cola', cost: 3000, colour: '#3aa64a', glyph: 'hand', shape: 'fridge',
                  desc: 'Reload in half the time', reloadMult: 0.5 },
    fleetfoot:  { name: 'Fleetfoot Fizz', cost: 2000, colour: '#d9c23a', glyph: 'boot', shape: 'kiosk',
                  desc: 'Sprint faster and for longer', sprintMult: 1.22, sprintTimeMult: 2.5 },
    hairtrigger:{ name: 'Hairtrigger Brew', cost: 2000, colour: '#d9782a', glyph: 'bolt', shape: 'barrel',
                  desc: 'Every gun fires a third faster', rpmMult: 1.33 },
    secondwind: { name: 'Second Wind', cost: 500, colour: '#3a8fd9', glyph: 'heart', shape: 'cabinet',
                  desc: 'Get back up once when you fall. Spent on use', revive: true },
  };
})();
