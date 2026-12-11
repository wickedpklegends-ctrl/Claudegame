// PROTOTYPE - NOT FOR PRODUCTION
// Map: Site 9, an abandoned 1940s military research facility.
// Add a map: copy this file, change the layout, and point S9.MAP at it in index.html.
// Grid: cells of `cell` metres; x is the column (east), y the row (south). Everything not
// carved by a room, door, window or ramp is solid wall.
(function () {
  const S9 = window.S9 = window.S9 || {};
  S9.MAPS = S9.MAPS || {};
  S9.MAPS.site9 = {
    name: 'Site 9',
    cell: 2,            // metres a cell
    size: [56, 54],     // columns, rows
    ceiling: 3.8,       // metres above each room's floor
    labDepth: -3.2,     // floor height underground
    playerStart: [6.5, 26.5, 0], // cell x, cell y, facing (radians; 0 faces north)
    // rooms: [x, y, w, h] in cells. floor: height in metres. outdoor: no ceiling, open sky.
    // tex: floor and wall textures (js/world.js makeTextures). firstOpen: open at the start.
    rooms: [
      { id: 'start', name: 'Receiving Bay', rects: [[3, 22, 8, 8]], floor: 0, tex: 'tile', wall: 'paint', firstOpen: true },
      { id: 'west', name: 'West Corridor', rects: [[5, 12, 2, 9], [7, 12, 6, 2]], floor: 0, tex: 'concrete', wall: 'paint' },
      { id: 'yard', name: 'Courtyard', rects: [[14, 3, 18, 11]], floor: 0, tex: 'dirt', wall: 'brick', outdoor: true },
      { id: 'stair', name: 'Stairwell', rects: [[12, 25, 4, 2]], floor: 0, tex: 'concrete', wall: 'concrete' },
      { id: 'lab', name: 'Underground Laboratory', rects: [[16, 19, 12, 12]], floor: -3.2, tex: 'labtile', wall: 'tile' },
      { id: 'hall', name: 'Generator Hall', rects: [[29, 15, 2, 4]], floor: 0, tex: 'concrete', wall: 'concrete' },
      { id: 'power', name: 'Power Room', rects: [[29, 19, 8, 8]], floor: -3.2, tex: 'metal', wall: 'concrete' },
      { id: 'vault', name: 'Records Vault', rects: [[16, 32, 6, 3]], floor: -3.2, tex: 'concrete', wall: 'paint', hidden: true },
      // the south wing, through the second door of the Receiving Bay
      { id: 'passage', name: 'Loading Passage', rects: [[4, 31, 2, 6]], floor: 0, tex: 'concrete', wall: 'paint' },
      { id: 'motor', name: 'Motor Pool', rects: [[3, 37, 24, 14], [23, 36, 2, 1]], floor: 0, tex: 'dirt', wall: 'brick', outdoor: true },
      { id: 'barracks', name: 'Barracks', rects: [[28, 40, 10, 8]], floor: 0, tex: 'wood', wall: 'paint' },
      // the east wing: up from the courtyard to the officers' floor and round the gallery
      { id: 'armory', name: 'Armory', rects: [[33, 11, 7, 6]], floor: 0, tex: 'concrete', wall: 'concrete' },
      { id: 'upstair', name: 'Officers\' Stair', rects: [[40, 11, 4, 2]], floor: 0, tex: 'wood', wall: 'paint' },
      { id: 'quarters', name: 'Officers\' Quarters', rects: [[44, 4, 8, 10]], floor: 3.6, tex: 'wood', wall: 'paint' },
      { id: 'gallery', name: 'Courtyard Gallery', rects: [[32, 3, 12, 3]], floor: 3.6, tex: 'metal', wall: 'brick', outdoor: true },
      // upstairs over the yards: wall-walks along the walls, a catwalk and a bridge you walk over or under
      { id: 'walkN', name: 'Courtyard Wall-walk', rects: [[14, 3, 18, 1], [14, 4, 1, 7]], floor: 3.6, tex: 'concrete', wall: 'brick', outdoor: true },
      { id: 'catwalk', name: 'Motor Pool Catwalk', rects: [[14, 36, 9, 1], [25, 36, 2, 1]], floor: 3.6, tex: 'metal', wall: 'brick', outdoor: true },
      { id: 'bridge', name: 'Motor Pool Bridge', rects: [], floor: 3.6, tex: 'metal', wall: 'brick', outdoor: true },
      { id: 'walkS', name: 'South Wall-walk', rects: [[3, 43, 1, 7], [3, 50, 13, 1]], floor: 3.6, tex: 'concrete', wall: 'brick', outdoor: true },
      // tunnels down to the laboratory, from the courtyard and from the motor pool
      { id: 'tunnelN', name: 'Courtyard Tunnel', rects: [[18, 15, 2, 4]], floor: 0, tex: 'concrete', wall: 'concrete' },
      { id: 'tunnelS', name: 'Motor Pool Tunnel', rects: [[23, 32, 2, 4]], floor: 0, tex: 'concrete', wall: 'concrete' },
    ],
    // decks: a walkway above a cell's own floor, walked over and under. h: height. posts: a post every n cells.
    decks: [
      { room: 'bridge', rect: [15, 37, 1, 13], h: 3.6, posts: 3 },
      { room: 'catwalk', rect: [23, 36, 2, 1], h: 3.6 },
    ],
    // ramps: the floor height slides from `from` to `to` along the axis across the rect
    ramps: [
      { room: 'stair', rect: [12, 25, 4, 2], axis: 'x', from: 0, to: -3.2 },
      { room: 'hall', rect: [29, 15, 2, 4], axis: 'y', from: 0, to: -3.2 },
      { room: 'upstair', rect: [40, 11, 4, 2], axis: 'x', from: 0, to: 3.6 },
      { room: 'walkN', rect: [14, 7, 1, 4], axis: 'y', from: 3.6, to: 0 },
      { room: 'walkS', rect: [3, 43, 1, 4], axis: 'y', from: 0, to: 3.6 },
      { room: 'tunnelN', rect: [18, 15, 2, 4], axis: 'y', from: 0, to: -3.2 },
      { room: 'tunnelS', rect: [23, 32, 2, 4], axis: 'y', from: -3.2, to: 0 },
    ],
    // doors: bought with points; open both rooms it joins. cells: the cells it fills.
    doors: [
      { id: 'd1', cells: [[5, 21], [6, 21]], cost: 750, joins: ['start', 'west'], label: 'Clear the debris' },
      { id: 'd2', cells: [[13, 12], [13, 13]], cost: 1000, joins: ['west', 'yard'], label: 'Open the yard gate' },
      { id: 'd3', cells: [[11, 25], [11, 26]], cost: 1250, joins: ['start', 'stair'], label: 'Open the stairwell' },
      { id: 'd4', cells: [[29, 14], [30, 14]], cost: 1000, joins: ['yard', 'hall'], label: 'Open the generator hall' },
      { id: 'd5', cells: [[28, 22], [28, 23]], cost: 1250, joins: ['lab', 'power'], label: 'Open the blast door' },
      { id: 'd6', cells: [[4, 30], [5, 30]], cost: 1500, joins: ['start', 'passage'], label: 'Open the loading shutter' },
      { id: 'd7', cells: [[27, 43], [27, 44]], cost: 1250, joins: ['motor', 'barracks'], label: 'Open the barracks' },
      { id: 'd8', cells: [[32, 11], [32, 12]], cost: 1250, joins: ['yard', 'armory'], label: 'Open the armory' },
      { id: 'd9', cells: [[18, 14], [19, 14]], cost: 1250, joins: ['yard', 'tunnelN'], label: 'Open the yard tunnel' },
      { id: 'd10', cells: [[23, 31], [24, 31]], cost: 1250, joins: ['lab', 'tunnelS'], label: 'Open the motor pool tunnel' },
    ],
    // the hidden wall: a cracked panel; E breaks it open for free
    hidden: { id: 'h1', cells: [[18, 31], [19, 31]], joins: ['lab', 'vault'] },
    // windows: boarded; zombies climb through from the alcove cells behind them
    windows: [
      { room: 'start', cell: [2, 25], alcove: [[1, 25], [0, 25]] },
      { room: 'start', cell: [7, 30], alcove: [[7, 31], [7, 32]] },
      { room: 'start', cell: [9, 21], alcove: [[9, 20], [9, 19]] },
      { room: 'west', cell: [4, 15], alcove: [[3, 15], [2, 15]] },
      { room: 'west', cell: [10, 11], alcove: [[10, 10], [10, 9]] },
      { room: 'walkN', cell: [19, 2], alcove: [[19, 1], [19, 0]] },
      { room: 'walkN', cell: [27, 2], alcove: [[27, 1], [27, 0]] },
      { room: 'yard', cell: [32, 8], alcove: [[33, 8], [34, 8]] },
      { room: 'lab', cell: [15, 21], alcove: [[14, 21], [13, 21]] },
      { room: 'lab', cell: [23, 18], alcove: [[23, 17], [23, 16]] },
      { room: 'power', cell: [37, 23], alcove: [[38, 23], [39, 23]] },
      { room: 'motor', cell: [12, 36], alcove: [[12, 35], [12, 34]] },
      { room: 'motor', cell: [2, 40], alcove: [[1, 40], [0, 40]] },
      { room: 'motor', cell: [2, 42], alcove: [[1, 42], [0, 42]] },
      { room: 'walkS', cell: [2, 48], alcove: [[1, 48], [0, 48]] },
      { room: 'walkS', cell: [10, 51], alcove: [[10, 52], [10, 53]] },
      { room: 'motor', cell: [20, 51], alcove: [[20, 52], [20, 53]] },
      { room: 'barracks', cell: [38, 42], alcove: [[39, 42], [40, 42]] },
      { room: 'barracks', cell: [33, 48], alcove: [[33, 49], [33, 50]] },
      { room: 'armory', cell: [36, 10], alcove: [[36, 9], [36, 8]] },
      { room: 'armory', cell: [38, 10], alcove: [[38, 9], [38, 8]] },
      { room: 'quarters', cell: [52, 8], alcove: [[53, 8], [54, 8]] },
      { room: 'quarters', cell: [47, 3], alcove: [[47, 2], [47, 1]] },
    ],
    // ground spawns: zombies claw up out of the dirt or a floor vent, in that room
    groundSpawns: [
      { room: 'yard', cell: [16, 5] }, { room: 'yard', cell: [30, 12] }, { room: 'yard', cell: [24, 4] },
      { room: 'lab', cell: [26, 29] }, { room: 'lab', cell: [17, 24] },
      { room: 'power', cell: [35, 25] }, { room: 'west', cell: [6, 13] },
      { room: 'motor', cell: [8, 45] }, { room: 'motor', cell: [20, 40] }, { room: 'motor', cell: [12, 47] },
      { room: 'motor', cell: [24, 47] }, { room: 'barracks', cell: [35, 46] },
      { room: 'armory', cell: [35, 15] }, { room: 'quarters', cell: [50, 6] }, { room: 'gallery', cell: [36, 4] },
    ],
    // shop and story objects. at: cell; face: which way the front looks (n, s, e, w)
    objects: [
      { type: 'wallbuy', weapon: 'kessler', at: [3, 23], face: 'e' },
      { type: 'wallbuy', weapon: 'thresher', at: [6, 18], face: 'w' },
      { type: 'wallbuy', weapon: 'vanguard', at: [14, 11], face: 'e' },
      { type: 'grenades', at: [12, 12], face: 's', cost: 250 },
      { type: 'crate', at: [31, 6], face: 'w', spot: 0 },
      { type: 'crate', at: [26, 30], face: 'n', spot: 1 },
      { type: 'crate', at: [36, 21], face: 'w', spot: 2 },
      { type: 'crate', at: [21, 50], face: 'n', spot: 3 },
      { type: 'wallbuy', weapon: 'longwatch', at: [26, 47], face: 'w' },
      { type: 'wallbuy', weapon: 'vanguard', at: [44, 9], face: 'e' },
      { type: 'crate', at: [45, 13], face: 'n', spot: 4 },
      { type: 'wallbuy', weapon: 'hammerline', at: [28, 46], face: 'e' },
      { type: 'grenades', at: [37, 41], face: 'w', cost: 250 },
      { type: 'reforger', at: [22, 19], face: 's' },
      { type: 'perk', perk: 'secondwind', at: [10, 28], face: 'w' },
      { type: 'perk', perk: 'fleetfoot', at: [26, 40], face: 'w' },
      { type: 'perk', perk: 'ironhide', at: [39, 14], face: 'w' },
      { type: 'perk', perk: 'quickhand', at: [23, 13], face: 'n' },
      { type: 'perk', perk: 'hairtrigger', at: [37, 45], face: 'w' },
      { type: 'power', at: [32, 26], face: 'n' },
      { type: 'radio', at: [3, 28], face: 'e' },
      { type: 'reel', at: [15, 12], n: 1 },
      { type: 'reel', at: [36, 19], n: 2 },
      { type: 'reel', at: [21, 34], n: 3 },
      { type: 'note', at: [8, 22], face: 's', title: 'Shipping manifest, 14 Oct 1944',
        text: 'Forty-one crates of "agricultural serum" signed in. Dr. Hale insists they go straight down to the lab. Nobody is to open them. Two of the crates were warm.' },
      { type: 'note', at: [6, 12], face: 's', title: 'Scrawled on the wall',
        text: 'THEY COME BACK WHEN THE LIGHTS GO. KEEP THE GENERATOR RUNNING. DO NOT LET THEM HEAR YOU.' },
      { type: 'note', at: [27, 30], face: 'w', title: 'Lab journal, Dr. E. Hale',
        text: 'Subject 12 walked again after forty minutes without a pulse. The aether field holds them together. Too much and they change shape. I have ordered the skittering ones sealed below.' },
      { type: 'note', at: [33, 19], face: 's', title: 'Maintenance tag',
        text: 'Main breaker tripped. Throw the lever to restore the lights, the reforging press and the tonic machines. God help whoever is still down here.' },
      { type: 'note', at: [20, 32], face: 's', title: 'Unsent letter',
        text: 'Three reels of the last transmission are hidden in this facility. Play them on the radio in the receiving bay and whoever is listening will know what Hale did. There is something for you in the radio cabinet.' },
      { type: 'note', at: [4, 33], face: 'e', title: 'Loading order, 2 Nov 1944',
        text: 'All vehicles to stay in the motor pool until the quarantine lifts. Drivers are confined to barracks. The fence is electrified. Anyone who climbs it is not to be helped.' },
      { type: 'note', at: [32, 40], face: 's', title: 'Diary, Private R. Moss',
        text: 'Sergeant says the noise from the lab is the generators. Generators do not scratch. Corporal Dale went out to the trucks an hour ago. I can see him standing out there. He is not moving right.' },
      { type: 'note', at: [51, 5], face: 'w', title: 'Officers\' log, Maj. T. Arden',
        text: 'From the gallery I can see the whole courtyard. They gather by the gate at dusk and wait. The wall-walks are the only high ground left. Keep to them, and keep moving.' },
      { type: 'note', at: [24, 34], face: 'w', title: 'Chalked in the tunnel',
        text: 'THE TRUCKS NEVER LEFT. NEITHER DID THE DRIVERS. THIS TUNNEL RUNS STRAIGHT UNDER THE LAB. DO NOT GO DOWN WITHOUT A LIGHT.' },
    ],
    // lights: cell, height above floor, colour, strength, range. emergency: on before the power.
    lights: [
      { at: [6.5, 25.5], h: 3.3, colour: 0xffb366, power: 40, range: 16, always: true, flicker: 0.25 },
      { at: [6, 16], h: 3.3, colour: 0xffb060, power: 18, range: 12 },
      { at: [10, 12.5], h: 3.3, colour: 0xff3020, power: 9, range: 9, emergency: true },
      { at: [18, 7], h: 4.5, colour: 0x9fb8ff, power: 14, range: 22, always: true },
      { at: [27, 9], h: 4.5, colour: 0xffc070, power: 30, range: 20 },
      { at: [13.5, 25.5], h: 3.2, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [19, 23], h: 3.4, colour: 0xd8f0ff, power: 26, range: 16, flicker: 0.6 },
      { at: [24.5, 27], h: 3.4, colour: 0xd8f0ff, power: 26, range: 16 },
      { at: [22, 25], h: 3.3, colour: 0xff3020, power: 9, range: 12, emergency: true },
      { at: [30, 16.5], h: 3.2, colour: 0xffa050, power: 12, range: 10 },
      { at: [33, 22.5], h: 3.4, colour: 0xffb060, power: 32, range: 16, flicker: 0.3 },
      { at: [33, 25], h: 3.3, colour: 0xff3020, power: 10, range: 10, emergency: true },
      { at: [19, 33], h: 2.8, colour: 0x7fff9a, power: 10, range: 9, always: true, flicker: 0.4 },
      { at: [4.5, 33.5], h: 3.2, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [36, 13.5], h: 3.3, colour: 0xffb060, power: 22, range: 13 },
      { at: [38.5, 15.5], h: 3.2, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [42, 12], h: 3.2, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [47, 7], h: 3.3, colour: 0xffb060, power: 24, range: 14, flicker: 0.3 },
      { at: [50, 11], h: 3.3, colour: 0xffb060, power: 20, range: 12 },
      { at: [45, 5], h: 3.2, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [37, 4], h: 3, colour: 0xffc070, power: 18, range: 14 },
      { at: [42, 4], h: 3.5, colour: 0x9fb8ff, power: 10, range: 16, always: true },
      { at: [20, 36.5], h: 3, colour: 0xffc070, power: 16, range: 12 },
      { at: [8, 40], h: 4.5, colour: 0x9fb8ff, power: 14, range: 22, always: true },
      { at: [21, 46], h: 4.5, colour: 0x9fb8ff, power: 12, range: 20, always: true },
      { at: [14, 43], h: 4.5, colour: 0xffc070, power: 30, range: 20 },
      { at: [6, 49], h: 4.5, colour: 0xffc070, power: 22, range: 16, flicker: 0.2 },
      { at: [31, 42.5], h: 3.3, colour: 0xffb060, power: 22, range: 13, flicker: 0.35 },
      { at: [35.5, 45.5], h: 3.3, colour: 0xffb060, power: 20, range: 13 },
      { at: [33, 44], h: 3.2, colour: 0xff3020, power: 8, range: 10, emergency: true },
      { at: [22, 3.5], h: 3, colour: 0xffc070, power: 16, range: 13 },
      { at: [19, 16.5], h: 3.2, colour: 0xffa050, power: 12, range: 10 },
      { at: [19, 17.5], h: 3.1, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [24, 33.5], h: 3.2, colour: 0xffa050, power: 12, range: 10, flicker: 0.4 },
      { at: [23.5, 32.5], h: 3.1, colour: 0xff3020, power: 8, range: 9, emergency: true },
      { at: [9, 50.5], h: 3, colour: 0xffc070, power: 16, range: 13 },
      { at: [15.5, 43.5], h: 2.6, colour: 0xffc070, power: 12, range: 11 },
    ],
    // props: furniture and set dressing. solid: blocks the cell. rot: quarter turns.
    props: [
      // receiving bay
      { kind: 'crates', at: [4, 22.6], solid: true }, { kind: 'desk', at: [8.3, 23.3], rot: 1, broken: true },
      { kind: 'chair', at: [9, 24.2], rot: 2, toppled: true }, { kind: 'barrel', at: [9.6, 29.4] },
      { kind: 'sandbags', at: [4.4, 27], rot: 1 }, { kind: 'shelf', at: [8.5, 29.7], rot: 2 },
      // west corridor
      { kind: 'cabinet', at: [5.4, 19.4], toppled: true }, { kind: 'barrel', at: [7.5, 12.4] },
      { kind: 'chair', at: [8.5, 13.5], rot: 1, toppled: true },
      // courtyard
      { kind: 'plinth', at: [22.5, 8.5], solid: true }, { kind: 'tree', at: [17, 10] }, { kind: 'tree', at: [28.5, 5] },
      { kind: 'truck', at: [25.5, 11.5], solid: true }, { kind: 'sandbags', at: [20, 6] },
      { kind: 'lamppost', at: [18, 7] }, { kind: 'lamppost', at: [27, 9] }, { kind: 'bench', at: [15.5, 12.4] },
      { kind: 'crates', at: [29.5, 11.0], solid: true }, { kind: 'wire', at: [21, 4.5] }, { kind: 'wire', at: [26, 4.5] },
      // lab
      { kind: 'tank', at: [19, 27], solid: true }, { kind: 'tank', at: [25, 23], solid: true, broken: true },
      { kind: 'gurney', at: [21.5, 24.5], rot: 1 }, { kind: 'gurney', at: [24, 28.6], toppled: true },
      { kind: 'desk', at: [26.6, 20.4], rot: 3 }, { kind: 'cabinet', at: [27.5, 25.5] }, { kind: 'cabinet', at: [16.5, 22.2] },
      { kind: 'console', at: [20.5, 19.5], rot: 0 },
      // power room
      { kind: 'generator', at: [31, 21.5], solid: true }, { kind: 'generator', at: [34, 24], solid: true },
      { kind: 'barrel', at: [36.3, 19.6] }, { kind: 'pipes', at: [32.5, 19.3] },
      // vault
      // loading passage, motor pool and barracks
      { kind: 'crates', at: [5.4, 35.5] }, { kind: 'barrel', at: [4.4, 32.4] },
      { kind: 'truck', at: [9.5, 41.5], solid: true }, { kind: 'truck', at: [17.5, 44.5], solid: true }, { kind: 'truck', at: [22.5, 39.5], solid: true },
      { kind: 'crates', at: [5.5, 46.5], solid: true }, { kind: 'crates', at: [24.5, 49.5], solid: true }, { kind: 'crates', at: [12.5, 38.5], solid: true },
      { kind: 'sandbags', at: [8, 48.6] }, { kind: 'sandbags', at: [19, 49], rot: 1 }, { kind: 'sandbags', at: [14, 41.2] },
      { kind: 'barrel', at: [3.6, 39.5] }, { kind: 'barrel', at: [25.6, 45.4] }, { kind: 'barrel', at: [11.4, 49.6] },
      { kind: 'lamppost', at: [14, 43] }, { kind: 'lamppost', at: [6, 49] }, { kind: 'tree', at: [4, 37.8] }, { kind: 'tree', at: [25.5, 50] },
      { kind: 'wire', at: [18, 50.5] }, { kind: 'bench', at: [20.5, 37.5] },
      { kind: 'desk', at: [30, 41.5], rot: 1 }, { kind: 'chair', at: [31, 42.3], toppled: true }, { kind: 'shelf', at: [35, 47.6], rot: 2 },
 { kind: 'crates', at: [29, 47], solid: true }, { kind: 'desk', at: [34.5, 41.2], broken: true },
      { kind: 'chair', at: [33.5, 46], rot: 2 },
      // armory, officers' floor, gallery, wall-walks and catwalk
      { kind: 'crates', at: [35, 15.6], solid: true }, { kind: 'barrel', at: [33.5, 16.4] },
      { kind: 'barrel', at: [34.3, 16.5] }, { kind: 'desk', at: [37, 15.6], broken: true },
      { kind: 'desk', at: [46, 6] }, { kind: 'chair', at: [46, 6.8] }, { kind: 'desk', at: [49.5, 6], broken: true },
      { kind: 'shelf', at: [51.6, 10.5], rot: 3 }, { kind: 'cabinet', at: [51.5, 12.8], toppled: true }, { kind: 'crates', at: [50.5, 4.6], solid: true },
      { kind: 'chair', at: [48, 9], toppled: true },
      { kind: 'sandbags', at: [34, 3.4] }, { kind: 'barrel', at: [43.4, 3.4] },
      { kind: 'barrel', at: [26.4, 36.6] },
      { kind: 'shelf', at: [16.5, 33.5], rot: 1 }, { kind: 'shelf', at: [21.5, 33.5], rot: 3 }, { kind: 'desk', at: [19, 33.8] },
    ],
    // blood: decals on floors (f) and walls (w), at cells; size in metres
    blood: [
      [5, 24, 'f', 1.6], [9, 28, 'f', 1.2], [6, 15, 'f', 2], [11, 13, 'f', 1.4], [20, 10, 'f', 2.2], [29, 6, 'f', 1.5],
      [18, 22, 'f', 2.4], [25, 26, 'f', 1.8], [22, 29, 'f', 1.3], [33, 23, 'f', 2], [19, 33, 'f', 1.4],
      [5, 34, 'f', 1.4], [10, 44, 'f', 2.2], [18, 47, 'f', 1.8], [24, 41, 'f', 1.5], [31, 45, 'f', 1.6], [36, 43, 'f', 1.2],
      [36, 14, 'f', 1.6], [47, 9, 'f', 1.8], [38, 4, 'f', 1.4], [23, 33, 'f', 1.3], [19, 16, 'f', 1.2],
    ],
  };
})();
