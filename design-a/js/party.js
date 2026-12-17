// Who is in the game, from you alone to forty people. Everybody here is made up, and the awkward
// cases are there on purpose: long names, other alphabets, two people called the same, no
// picture, another layer, dead, still loading in, and several Kelvins.
;(() => {
  const copy = (x) => JSON.parse(JSON.stringify(x))
  const BASE = Object.fromEntries(Object.values(GM.games).map((g) => [g.id, Object.values(copy(g.people))]))
  GM.COUNTS = [1, 2, 4, 8, 16, 40]

  // Name; Game Maps: '' plays without it, 'ask' uses it, 'always' said yes to you for good;
  // which of the meeting points below they stand at, if any; anything else.
  const CREW = [
    ['Juniper', 'ask', 0], ['Old Barnaby', '', 0], ['Søren', 'always'], ['Мила', 'ask'],
    ['Tadpole Tim', '', 1], ['captain_sprout', 'ask', 1], ['Maximilian Featherstone-Haugh', '', 1], ['Alex', 'ask', 1],
    ['Alex', '', 1], ['小林さくら', 'always'], ['Nokomi', '', null, { away: true }], ['Dex', '', null, { state: 'loading' }],
    ['Rosalind', '', 2], ['BeetleJoos', 'ask', 2], ['Yusuf', '', 2], ['Émilie', 'always', 2],
    ['Grandpa Moth', '', 2], ['陈晓雨', 'ask', 2], ['Tobias', '', 2], ['Kasia W.', 'ask', 2],
    ['mr.pebbles', '', null, { state: 'dead' }], ['Valentina', 'ask', 3], ['Big Hank', '', 3], ['Ingrid', 'always', 3],
    ['xX_AntSlayer_Xx', '', 3], ['João Pedro', 'ask', 3], ['Thimble', ''], ['Wren', '', null, { away: true }],
    ['Дмитрий', 'ask'], ['Cosmo', ''], ['Hazel', 'ask'], ['Little Foot', ''],
    ['Priya', 'always'], ['민준', 'ask', null, { away: true }], ['Otis', ''], ['Fern & Co', '', 1],
    // Only when somebody joins.
    ['Lumi', 'ask'], ['Bram', ''], ['Odette', 'always'], ['Teo', 'ask'],
  ]
  const MEET = {
    g2: [[0.452, 0.418], [0.352, 0.455], [0.476, 0.632], [0.205, 0.412]],
    sotf: [[0.466, 0.252], [0.305, 0.148], [0.372, 0.305], [0.52, 0.215]],
  }
  // Sons of the Forest has its own seven friends first, then these.
  const SOTF_CREW = [7, 8, 10, 11, 6, 3, 4, 5, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 28, 36, 37, 38, 39]
  const KELVINS = { 1: 0, 2: 1, 4: 1, 8: 3, 16: 4, 40: 8 }
  const kelvins = (n) => KELVINS[GM.COUNTS.findLast((c) => c <= n)]
  // What the other Kelvins do: order, health, energy, food, water, where.
  const JOBS = [
    ['clear', 88, 61, 74, 80, 0.327, 0.198], ['get logs', 14, 35, 22, 41, 0.338, 0.226], ['build', 93, 70, 66, 72, 0.3315, 0.1585],
    ['get fish', 79, 58, 90, 64, 0.318, 0.211], ['rest', 67, 24, 71, 77, 0.3345, 0.1615], ['stay', 91, 88, 80, 69, 0.42, 0.16], ['clear', 58, 49, 63, 52, 0.352, 0.262],
  ]
  // Who says no or doesn't answer the first time, when answers are mixed.
  const MOODS = { 5: 'no', 19: 'none', 21: 'none', 25: 'no' }
  // No blue (that is you), teal (Kelvin), red (danger) or magenta (the route), and letters read well on each.
  const COLORS = ['#ff8126', '#6ec1ff', '#b98a5e', '#c6d13a', '#5a67d8', '#c59bff', '#7f8f3f', '#8497a3', '#ffb300', '#9a6bff', '#2fae5a']

  // ---------- one person ----------
  const metres = (g, layer) => g.layers.find((l) => l.id === layer).meters
  const around = (g, layer, [u, v], r, far) => {
    const a = r() * Math.PI * 2
    const d = (Math.sqrt(r()) * far) / metres(g, layer)
    return { u: u + Math.cos(a) * d, v: v + Math.sin(a) * d }
  }
  // Somewhere on land: next to something the map knows.
  const somewhere = (g, layer, r) => {
    const pins = g.pins.filter((p) => p.layer === layer && !p.mine)
    const p = pins[Math.floor(r() * pins.length)]
    return around(g, layer, [p.u, p.v], r, 12)
  }
  const settle = (p, roam) => Object.assign(p, { home: { u: p.u, v: p.v }, roam })

  const make = (g, i) => {
    const [name, app, meet, more = {}] = CREW[i]
    const r = GM.random(100 + i * 17 + (g.id === 'g2' ? 0 : 999))
    const layer = g.layers[more.away ? 1 : 0].id
    const at = meet == null ? somewhere(g, layer, r) : around(g, layer, MEET[g.id][meet], r, 9)
    // The game has four characters, so many people look the same. Some play one from a mod, without a picture.
    const art = g.id === 'g2' && i % 5 !== 4 ? BASE.g2[(i + 1) % 4].art : null
    const p = { id: 'p' + i, name, app: !!app, always: app === 'always', trusted: i % 7 === 2, mood: MOODS[i], art, color: COLORS[i % COLORS.length], layer, heading: Math.round(r() * 360), last: 0, ...at, state: more.state || null }
    return settle(p, meet == null ? 40 : 7)
  }
  const kelvin = (n) => {
    const [order, health, energy, food, water, u, v] = JOBS[n - 2]
    const bars = [['Health', health, 'heart'], ['Energy', energy, 'zap'], ['Food', food, 'utensils'], ['Water', water, 'droplet']]
    return settle({ ...copy(BASE.sotf.find((p) => p.companion)), id: 'kelvin' + n, order, bars, u, v, heading: n * 70 }, 8)
  }

  // People called the same get a number, in the order they came. It stays theirs.
  const number = (people) => {
    for (const p of people) {
      const same = people.filter((q) => q.name === p.name)
      if (same.length < 2) p.nth = 0
      else if (!p.nth) p.nth = 1 + Math.max(0, ...same.map((q) => q.nth || 0))
    }
  }
  GM.number = number

  // ---------- everybody ----------
  GM.party = (n) => {
    for (const g of Object.values(GM.games)) {
      const base = copy(BASE[g.id])
      let people
      if (g.id === 'g2') people = [...base, ...CREW.slice(0, 36).map((_, i) => make(g, i))].slice(0, n)
      else {
        const herd = Array.from({ length: kelvins(n) }, (_, i) => (i ? kelvin(i + 1) : base[1]))
        const friends = [base[2], ...copy(g.crowd), ...SOTF_CREW.map((i) => make(g, i))]
        people = [base[0], ...herd, ...friends.slice(0, n - 1 - herd.length)]
      }
      // The friends you play with most come first, as if you moved them last time.
      people.filter((p) => !p.you && !p.companion).slice(0, 3).forEach((p, i) => { if (base.includes(p) || g.crowd.some((c) => c.id === p.id)) p.last = 3 - i })
      for (const p of people) if (!p.home) settle(p, 9)
      number(people)
      g.people = Object.fromEntries(people.map((p) => [p.id, p]))
      g.order = people.map((p) => p.id)
      // Then everybody by name, but first those you can do something with.
      const stuck = (p) => !!p.state || !(p.app || g.moveWithoutApp)
      g.seats = people.filter((p) => !p.you && !p.companion).sort((a, b) => b.last - a.last || stuck(a) - stuck(b) || GM.byName(a, b)).map((p) => p.id)
    }
  }
  const names = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
  GM.byName = (a, b) => names.compare(a.name, b.name) || (a.nth || 0) - (b.nth || 0)

  // ---------- coming and going ----------
  GM.join = () => {
    const g = GM.game()
    const i = CREW.findIndex((c, n) => n > 35 && !g.people['p' + n])
    if (i < 0) return
    const p = { ...make(g, i), state: 'loading' }
    g.people[p.id] = p
    g.order.push(p.id)
    g.seats.push(p.id)
    number(Object.values(g.people))
    GM.set({})
    setTimeout(() => { p.state = null; GM.set({}) }, 8000)
  }
  // Somebody leaves. Their row says so and keeps its place until nobody is looking at the list.
  GM.leave = () => {
    const g = GM.game()
    const p = GM.friends().filter((x) => !GM.S.picked.includes(x.id) && !GM.sameSel(GM.S.sel, { type: 'person', id: x.id })).sort((a, b) => a.last - b.last)[0]
    if (!p) return
    p.left = true
    GM.forget(p.id)
    setTimeout(GM.sweep, 6000)
  }
  GM.sweep = () => {
    if (GM.S.list) return
    const g = GM.game()
    const gone = g.order.filter((id) => g.people[id].left)
    if (!gone.length) return
    for (const id of gone) {
      delete g.people[id]
      g.order.splice(g.order.indexOf(id), 1)
      // The next person takes the empty seat, so the others in the row stay where they are.
      const i = g.seats.indexOf(id)
      const k = GM.rowSize
      if (i < 0) continue
      if (i < k && g.seats.length > k) g.seats[i] = g.seats.splice(k, 1)[0]
      else g.seats.splice(i, 1)
    }
    GM.set({})
  }

  // ---------- walking about ----------
  // Positions arrive once a second. Only what shows them is drawn again, not the whole interface.
  const watchers = new Set()
  GM.useLive = () => {
    const { useState, useEffect } = window.htmPreact
    const [, bump] = useState(0)
    useEffect(() => { const f = () => bump((n) => n + 1); watchers.add(f); return () => watchers.delete(f) }, [])
  }
  const r = GM.random(8)
  const step = () => {
    const S = GM.S
    if (S.still || !GM.live() || document.hidden) return
    const g = GM.game()
    for (const p of GM.others()) {
      if (p.state || p.left || p.walk || p.order === 'stay' || p.order === 'rest' || (S.drag && S.drag.ids.includes(p.id))) continue
      const m = metres(g, p.layer)
      const home = p.order === 'follow' && p.layer === GM.me().layer ? GM.me() : p.home
      if (!p.way) { if (r() < 0.16) p.way = around(g, p.layer, [home.u, home.v], r, p.roam); continue }
      const du = p.way.u - p.u
      const dv = p.way.v - p.v
      const d = Math.hypot(du, dv) * m
      const go = Math.min(1, 3.2 / (d || 1))
      p.u += du * go
      p.v += dv * go
      p.heading = Math.round((Math.atan2(du, -dv) * 180) / Math.PI)
      if (go === 1) p.way = null
    }
    for (const f of watchers) f()
    if (GM.view) GM.view.request()
  }
  setInterval(step, 1000)
})()
