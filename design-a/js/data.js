// The scenario: two games, who is in them and where, built on the shared kit.
window.GM = window.GM || {}
;(() => {
  const KIT = window.KIT
  const kitPath = (p) => '../kit/' + p
  GM.kitPath = kitPath

  // Same numbers on every load, so screenshots can be compared.
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  GM.random = random

  const SHORT = {
    landmark: 'Landmark', outpost: 'Ranger outpost', lab: 'Lab', mixr: 'MIX.R', teleporter: 'Teleporter',
    burgl: 'BURG.L station', analyzer: 'Resource analyzer', 'comm-array': 'Comm array', disk: 'Optical disk',
    note: 'Note', key: 'Key item', recipe: 'Recipe', science: 'Raw science', paint: 'Paint', orc: 'O.R.C. receiver',
    upgrade: 'Upgrade shard', unique: 'Unique gear', cache: 'Loot bag', body: 'Scientist remains', resource: 'Resource',
    milk: 'Milk molar', dig: 'Buried item', egg: 'Buggy egg', boss: 'Boss', custom: 'My pin',
    cave: 'Cave', bunker: 'Bunker', weapon: 'Weapon', tool: 'Tool', outfit: 'Outfit', blueprint: 'Blueprint',
    collectible: 'Collectible', ammo: 'Ammo', vehicle: 'Vehicle', gps: 'GPS signal', food: 'Food', material: 'Material',
  }
  GM.shortKind = (id, fallback) => SHORT[id] || fallback

  // How much of each category is found already.
  const FOUND = {
    g2: { landmark: 41, outpost: 9, lab: 3, mixr: 1, teleporter: 14, burgl: 8, disk: 6, note: 22, key: 2, recipe: 4, science: 187, paint: 3, orc: 2, upgrade: 7, unique: 6, milk: 58, boss: 5 },
    sotf: { cave: 5, bunker: 3, weapon: 22, upgrade: 3, outfit: 6, tool: 31, key: 2, blueprint: 5, collectible: 19, ammo: 48, vehicle: 4, gps: 7 },
  }

  const MINE = { id: 'custom', name: 'My pins', color: '#f4f6f1', shape: 'flag', icon: 'builtin:pin', total: 0, visible: true }

  function build(kitGame, extra) {
    const layers = extra.layers.map((l) => ({
      ...l,
      full: kitPath(kitGame.layers[l.id]),
      small: kitPath(kitGame.layers[l.id].replace('.webp', '-small.webp')),
      meters: (kitGame.layerMetersAcross && kitGame.layerMetersAcross[l.id]) || kitGame.metersAcross,
    }))
    const custom = extra.myPins.map((p, i) => ({ category: 'custom', id: extra.id + '-mine-' + i, mine: true, ...p }))
    const categories = [{ ...MINE, total: custom.length }, ...kitGame.categories.filter((c) => c.id !== 'custom')]
    // Headings over a single row say everything twice, so those rows share one heading.
    const single = extra.supplies ? kitGame.groups.filter((gr) => gr.categories.length === 1) : []
    const groups = [{ id: 'mine', name: 'Yours', categories: ['custom'] }, ...kitGame.groups.filter((gr) => !single.includes(gr))]
    if (single.length) groups.push({ id: 'supplies', name: extra.supplies, categories: single.flatMap((gr) => gr.categories) })
    const pins = [...custom, ...kitGame.pins].map((p) => ({ ...p }))
    const byId = new Map(pins.map((p) => [p.id, p]))
    const cat = new Map(categories.map((c) => [c.id, c]))

    // Every world keeps its own progress; the older ones got less far.
    const foundIn = (world, n) => {
      const rnd = random(7 + n * 4)
      const found = new Set()
      for (const c of categories) {
        const want = (FOUND[extra.id][c.id] || 0) * world.share
        const list = pins.filter((p) => p.category === c.id)
        const picked = list.map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0])
        const share = list.length < c.total ? list.length / c.total : 1
        for (const [, p] of picked.slice(0, Math.round(want * share))) if (!extra.keepOpen.includes(p.name)) found.add(p.id)
      }
      return found
    }
    const founds = Object.fromEntries(extra.worlds.map((w, n) => [w.id, foundIn(w, n)]))
    const own = Object.fromEntries(extra.worlds.map((w) => [w.id, []]))
    const visible = {}
    for (const c of categories) visible[c.id] = c.visible
    return { ...extra, kit: kitGame, background: kitGame.background, layers, categories, cat, groups, pins, byId, own, founds, found: founds.a, visible, creatures: kitGame.creatures, checklist: (kitGame.checklist || []).map((c, i) => ({ ...c, done: [0, 7, 9, 11, 12, 18, 21].includes(i) })) }
  }

  const g2art = (n) => kitPath(`icons/g2/T_UI_PlayerIcon_${n}.png`)
  const g2c = (n) => kitPath(`icons/g2/card-${n}.png`)
  const sc = (n) => kitPath(`icons/sotf/creature-${n}.png`)

  GM.games = {
    g2: build(KIT.g2, {
      id: 'g2',
      app: 'grounded-2',
      name: 'Grounded 2',
      layers: [
        { id: 'park', name: 'Brookhollow Park' },
        { id: 'abyss', name: 'The Abyss', deep: true },
      ],
      keepOpen: ['Mega Milk Molar', 'Ranger Outpost: Ceremony', 'Ranger Outpost: Snackbar', 'Ranger Outpost: Ice Cream Cart', 'Ranger Outpost: Pergola'],
      you: 'max',
      order: ['max', 'willow', 'hoops', 'pete'],
      moveWithoutApp: true,
      people: {
        max: { id: 'max', name: 'Max', you: true, app: true, art: g2art('Max'), color: '#1f86ff', u: 0.2745, v: 0.5215, layer: 'park', heading: 64 },
        willow: { id: 'willow', name: 'Willow', app: false, art: g2art('Willow'), color: '#ffb300', u: 0.4395, v: 0.4035, layer: 'park', heading: 200, health: 82 },
        hoops: { id: 'hoops', name: 'Hoops', app: true, always: false, art: g2art('Hoops'), color: '#8b5cf6', u: 0.5725, v: 0.5975, layer: 'park', heading: 310, health: 100 },
        pete: { id: 'pete', name: 'Pete', app: true, always: true, art: g2art('Pete'), color: '#2fae5a', u: 0.3895, v: 0.671, layer: 'park', heading: 20, health: 64 },
      },
      start: { u: 0.405, v: 0.515, zoom: 2.1 },
      track: 'Ranger Outpost: Ceremony',
      world: 'Backyard crew',
      worlds: [
        { id: 'a', name: 'Backyard crew', note: 'Played today', share: 1 },
        { id: 'b', name: 'Solo, hard mode', note: 'Played 3 days ago', share: 0.36 },
        { id: 'c', name: 'Test yard', note: 'Played in November', share: 0.07 },
      ],
      clock: { day: 12, time: '14:20', light: 'day', sky: 'sun', weather: 'Clear' },
      mapArt: kitPath('backgrounds/g2-tree.jpg'),
      hudArt: kitPath('backgrounds/g2-scorpion.jpg'),
      myPins: [
        { name: 'Treehouse base', u: 0.3055, v: 0.4675, layer: 'park', glyph: 'house', color: '#f4f6f1', note: 'Storage for all of us' },
        { name: 'Sap farm', u: 0.4615, v: 0.5515, layer: 'park', glyph: 'tree-deciduous', color: '#9fd356', note: 'Back in an hour', by: 'Hoops' },
      ],
      areas: [
        ['Snackbar', 0.158, 0.463], ['Picnic', 0.27, 0.232], ['Pine hill', 0.172, 0.14], ['Statue garden', 0.612, 0.275],
        ['Greenhouse', 0.775, 0.375], ['Veggie garden', 0.8, 0.205], ['Ice cream cart', 0.432, 0.588], ['Pergola', 0.633, 0.558],
        ['Skunk pond', 0.665, 0.735], ['Gnarly bark', 0.475, 0.838], ['Red bridge', 0.81, 0.725], ['Pumpkin patch', 0.79, 0.545],
      ],
      near: [
        { name: 'Red ant worker', art: g2c('Tier1_RedAntWorker'), du: 0.016, dv: -0.018 },
        { name: 'Red ant soldier', art: g2c('Tier1_RedAntSoldier'), du: 0.026, dv: -0.009, hostile: true },
        { name: 'Ladybug', art: g2c('Tier2_Ladybug'), du: -0.013, dv: 0.026 },
        { name: 'O.R.C. scorpion', art: g2c('Tier2_Scorpion_ORC'), du: -0.0085, dv: -0.0245, hostile: true },
        { name: 'Aphid', art: g2c('Tier0_Aphid'), du: 0.041, dv: 0.02 },
        { name: 'Bombardier', art: g2c('Tier2_Bombardier'), du: -0.034, dv: 0.004, hostile: true },
      ],
      danger: { name: 'O.R.C. scorpion', art: g2c('Tier2_Scorpion_ORC'), distance: 15.2 },
      exampleSearch: 'Mega milk molar',
      perGame: 'Grounded 2',
    }),
    sotf: build(KIT.sotf, {
      id: 'sotf',
      app: 'sons-of-the-forest',
      name: 'Sons of the Forest',
      supplies: 'Supplies and vehicles',
      layers: [
        { id: 'surface', name: 'Surface' },
        { id: 'caves', name: 'Caves', over: 'surface' },
      ],
      keepOpen: ['Rebreather', 'Cave A', 'Shovel', 'Rope Gun'],
      you: 'you',
      order: ['you', 'kelvin', 'robin'],
      moveWithoutApp: false,
      people: {
        you: { id: 'you', name: 'You', you: true, app: true, art: kitPath('icons/sotf/SeveredHeadIcon.png'), color: '#1f86ff', u: 0.3475, v: 0.1835, layer: 'surface', heading: 40 },
        kelvin: {
          id: 'kelvin', name: 'Kelvin', companion: true, app: false, art: sc('Robby'), photo: true, color: '#17b3a4', u: 0.3535, v: 0.1895, layer: 'surface', heading: 70, order: 'follow',
          bars: [['Health', 71, 'heart'], ['Energy', 54, 'zap'], ['Food', 83, 'utensils'], ['Water', 38, 'droplet']], mood: 'Calm',
        },
        // The game has no portraits, so friends get their letters.
        robin: { id: 'robin', name: 'Robin', app: true, always: false, color: '#ff8126', u: 0.4555, v: 0.2425, layer: 'surface', heading: 250, health: 90 },
      },
      // Who joins first when there are more of you.
      crowd: [
        ['ash', 'Ash', '#9a6bff',0.3725, 0.2535, 120, { app: true, always: true }],
        ['juno', 'Juno', '#ffb300', 0.4335, 0.1545, 200, { app: true, always: false }],
        ['mika', 'Mika', '#2fae5a', 0.3045, 0.2205, 15, { app: false }],
        ['nils', 'Nils', '#6ec1ff', 0.4935, 0.1885, 300, { app: true, always: true }],
        ['tara', 'Tara', '#b98a5e', 0.4175, 0.2855, 80, { app: true, always: false, mood: 'no' }],
        ['oskar', 'Oskar', '#c6d13a', 0.5165, 0.2625, 160, { app: false }],
      ].map(([id, name, color, u, v, heading, more]) => ({ id, name, color, u, v, heading, layer: 'surface', ...more })),
      start: { u: 0.404, v: 0.2, zoom: 2.9 },
      track: 'Cave A',
      world: 'North shore',
      worlds: [
        { id: 'a', name: 'North shore', note: 'Played today', share: 1 },
        { id: 'b', name: 'Creative build', note: 'Played last week', share: 0.2 },
      ],
      clock: { day: 23, time: '21:40', light: 'night', sky: 'moon', weather: 'Light rain' },
      mapArt: kitPath('backgrounds/sotf-waterfall.jpg'),
      hudArt: kitPath('backgrounds/sotf-forest.jpg'),
      myPins: [
        { name: 'Log cabin', u: 0.3285, v: 0.1655, layer: 'surface', glyph: 'house', color: '#f4f6f1', note: 'Two beds, drying rack' },
        { name: 'Fishing spot', u: 0.4125, v: 0.2355, layer: 'surface', glyph: 'fish', color: '#6ec1ff', by: 'Robin' },
      ],
      areas: [['Golf course', 0.8, 0.14], ['Snow peak', 0.555, 0.45], ['East lake', 0.752, 0.62], ['South islands', 0.865, 0.865]],
      near: [
        { name: 'Cannibal', art: sc('MaleCannibalCarl'), du: 0.0125, dv: -0.0115, hostile: true },
        { name: 'Cannibal', art: sc('FemaleCannibalCrystal'), du: 0.0165, dv: -0.0075, hostile: true },
        { name: 'Deer', art: sc('Deer'), du: -0.017, dv: 0.0085 },
        { name: 'Rabbit', art: sc('Rabbit'), du: -0.008, dv: 0.0165 },
        { name: 'Squirrel', art: sc('Squirrel'), du: 0.006, dv: 0.0225 },
      ],
      danger: { name: 'Cannibal', art: sc('MaleCannibalCarl'), distance: 21 },
      exampleSearch: 'Rebreather',
      perGame: 'Sons of the Forest',
    }),
  }

  // Own pins start with their own settings, drawn over the kit's categories.
  GM.glyph = (name) => (window.GLYPHS && window.GLYPHS[name]) || window.ICONS[name] || ''

  GM.launcher = [
    { id: 'grounded-2', kit: 'g2', name: 'Grounded 2', last: 'Played today', map: 'ready' },
    { id: 'sons-of-the-forest', kit: 'sotf', name: 'Sons of the Forest', last: 'Played yesterday', map: 'update', size: 42 },
    { id: 'valheim', name: 'Valheim', last: 'Played Sunday', map: 'ready' },
    { id: 'enshrouded', name: 'Enshrouded', last: 'Played in November', map: 'ready' },
    { id: 'sunkenland', name: 'Sunkenland', last: 'Played in October', map: 'ready' },
    { id: 'stranded-deep', name: 'Stranded Deep', last: 'Played in October', map: 'ready' },
    { id: 'subnautica-2', name: 'Subnautica 2', last: 'Not played yet', map: 'none', size: 310 },
  ]

  GM.metersBetween = (game, a, b) => {
    const layer = game.layers.find((l) => l.id === (a.layer || b.layer)) || game.layers[0]
    return Math.hypot(a.u - b.u, a.v - b.v) * layer.meters
  }

  GM.areaNear = (game, u, v, layer) => {
    let best = null
    let dist = Infinity
    const named = game.id === 'g2' ? ['landmark', 'outpost', 'lab'] : ['cave', 'bunker']
    for (const p of game.pins) {
      if (p.layer !== layer || !named.includes(p.category)) continue
      const d = Math.hypot(p.u - u, p.v - v)
      if (d < dist) { dist = d; best = p.name }
    }
    return best ? best.replace(/^Ranger Outpost: /, '').replace(/ (entrance|exit)$/i, '') : game.layers[0].name
  }
})()
