// One small state object, and every action the interface can take on it.
;(() => {
  const listeners = new Set()
  let queued = false

  const cfg = {
    theme: 'auto', textSize: 1, language: 'English', units: 'imperial', autostart: true, autoUpdate: true, analytics: true,
    seeThrough: 0, pinSize: 1, openPinSize: 1.35, pinNames: true, tidy: true, previews: true, areas: true, north: 'north',
    trail: true, near: true, fog: false, fogDistance: 100, hideFound: false, closeAfter: false, teleport: true,
    mini: true, miniShape: 'round', miniRotate: true, miniFade: false, miniClock: true, miniOpacity: 0.92, miniSize: 1, miniPos: { x: 1, y: 0 },
    route: true, waypoint: true, danger: true, dangerDistance: 30, creatures: 'all', autoFound: true, peep: true, markers: true,
    together: true, shareProgress: true, friendTags: true, sharePings: true, connection: true, connectAuto: true,
    size: 0.94,
  }
  const keys = {
    map: 'M', back: 'Backspace', bringAll: 'F10', accept: 'F8', decline: 'F9', nearest: 'F7', mark: 'F6',
    me: 'T', people: 'G', track: 'R', found: 'F', ping: 'P', search: '/', centre: 'C', layer: 'L', tilt: 'V', legend: '[', zoomIn: '+', zoomOut: '-', fit: '0',
  }

  const S = (GM.S = {
    scene: 'map',
    game: 'g2',
    running: 'g2',
    layer: { g2: 'park', sotf: 'surface' },
    sel: null,
    hover: null,
    pick: null,
    drag: null,
    solo: null,
    kindOff: {},
    openCat: { },
    closedGroup: {},
    search: '',
    legend: true,
    panel: null,
    tab: 'map',
    find: '',
    pop: null,
    edit: null,
    tilt: false,
    bearing: 0,
    follow: false,
    photo: null,
    people: 4,
    list: null, // the open list of people: at the 'tray' or on a 'card', what was typed (q), and which of them (only)
    picked: [],
    moves: {},
    soon: null, // a big group that starts moving in a moment
    trip: null, // a group that moved, and how that went for each
    history: { g2: [], sotf: [] },
    sendBack: {},
    track: { g2: null, sotf: null },
    notes: {},
    timers: {},
    shared: {},
    pings: [],
    incoming: null,
    waiting: [], // more requests like the one in incoming
    confirmDeep: null,
    toast: null,
    arrivedHint: null,
    reply: 'mixed',
    still: false,
    miniZoom: 1,
    worldOf: { g2: 'a', sotf: 'a' },
    forgot: {},
    views: [{ id: 'v1', name: 'Molar hunt', game: 'g2', cats: ['milk', 'custom'] }, { id: 'v2', name: 'Bosses and bases', game: 'g2', cats: ['boss', 'outpost', 'custom'] }, { id: 'v3', name: 'Loot run', game: 'sotf', cats: ['weapon', 'ammo', 'custom'] }],
    launcher: { progress: {}, starting: null, more: null, settings: false, updated: {} },
    bar: true,
    tries: false,
    cfg,
    keys,
    rebind: null,
    version: 0,
  })

  GM.subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
  // light: only about people on their way. The pins stay as they are, so they aren't laid out again.
  GM.set = (patch, light) => {
    const list = S.list
    // An editor or a list on the card belongs to what was open. Anything else starts without one.
    if ('sel' in patch && patch.sel !== S.sel) {
      if (!patch.edit) S.edit = null
      if (!patch.list) S.list = null
    }
    Object.assign(S, patch)
    if (list && !S.list) setTimeout(GM.sweep)
    if (!light) S.version++
    if (queued) return
    queued = true
    queueMicrotask(() => { queued = false; for (const fn of listeners) fn() })
  }
  GM.config = (patch) => { Object.assign(cfg, patch); GM.set({}) }

  GM.calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const game = (GM.game = () => GM.games[S.game])
  const me = (GM.me = () => game().people[game().you])
  GM.running = () => S.running === S.game
  // You can look at another of your worlds meanwhile. People and teleport belong to the one you play.
  GM.live = () => GM.running() && S.worldOf[S.game] === 'a'
  // Progress and your own pins belong to the world.
  GM.setWorld = (id) => {
    const g = game()
    g.found = g.founds[id]
    g.own[S.worldOf[S.game]] = g.pins.filter((p) => p.mine)
    g.pins = [...g.own[id], ...g.pins.filter((p) => !p.mine)]
    g.cat.get('custom').total = g.own[id].length
    const gone = S.sel && (S.sel.type === 'person' || S.sel.type === 'crowd' || (S.sel.type === 'pin' && !g.pins.includes(g.byId.get(S.sel.id))))
    GM.set({ worldOf: { ...S.worldOf, [S.game]: id }, pop: null, sel: gone ? null : S.sel, list: null })
  }
  GM.layer = () => S.layer[S.game]

  // ---------- who is there ----------
  const everybody = () => game().order.map((id) => game().people[id])
  GM.others = () => everybody().filter((p) => !p.you)
  GM.friends = () => GM.others().filter((p) => !p.companion)
  GM.herd = () => GM.others().filter((p) => p.companion)
  // Friends in the order of their seats. The first ones have a seat in the row at the bottom.
  GM.likely = () => game().seats.map((id) => game().people[id])
  GM.hurt = (p) => !!p.bars && p.bars[0][1] < 25
  GM.name = (p) => (p.nth ? `${p.name} ${p.nth}` : p.name)
  GM.names = (people) => new Intl.ListFormat('en').format(people.length > 3 ? [GM.name(people[0]), GM.name(people[1]), `${people.length - 2} others`] : people.map(GM.name))
  // Why somebody can't be moved, or nothing.
  GM.cant = (p) => (p.left ? 'left' : p.state || (p.you || p.companion || p.app || game().moveWithoutApp ? '' : 'app'))
  GM.canMove = (p) => !GM.cant(p)
  const sharers = () => { const list = GM.friends().filter((p) => p.app); return list.length > 3 ? 'everyone with Game Maps' : GM.names(list) }

  // ---------- distances ----------
  GM.dist = (meters) => {
    if (cfg.units === 'metric') return meters < 995 ? Math.round(meters / (meters > 60 ? 5 : 1)) * (meters > 60 ? 5 : 1) + ' m' : (meters / 1000).toFixed(1) + ' km'
    const ft = meters * 3.28084
    if (ft < 5200) return (ft > 120 ? Math.round(ft / 10) * 10 : Math.round(ft)).toLocaleString('en-US') + ' ft'
    return (ft / 5280).toFixed(1) + ' mi'
  }
  GM.from = (a, b) => (a.layer && b.layer && a.layer !== b.layer ? null : GM.metersBetween(game(), a, b))
  // How far, or which layer when it is another one than yours.
  GM.fromMe = (p) => { const d = GM.from(me(), p); return d == null ? game().layers.find((l) => l.id === p.layer).name : GM.dist(d) }
  GM.away = (p) => GM.fromMe(p) + (GM.from(me(), p) == null ? '' : ' away')

  // ---------- what is shown ----------
  GM.kindKey = (p) => p.category + '|' + p.name
  GM.catShown = (id) => (S.solo ? S.solo.cats.includes(id) : game().visible[id])
  GM.pinShown = (p) => GM.pinShownAt(p, GM.layer())
  GM.pinShownAt = (p, layer) => {
    const g = game()
    if (p.layer !== layer) return false
    if (S.solo) {
      if (!S.solo.cats.includes(p.category)) return false
      if (S.solo.kind && p.category === S.solo.cats[0] && p.name !== S.solo.kind) return false
    } else if (!g.visible[p.category] || S.kindOff[GM.kindKey(p)]) return false
    if (cfg.hideFound && g.found.has(p.id)) return false
    return GM.known(p)
  }

  // ---------- targets ----------
  // A place is anything people can go to: a pin, an empty spot, a person, or a crowd of them.
  GM.place = (sel) => {
    if (!sel) return null
    const g = game()
    if (sel.type === 'pin') { const p = g.byId.get(sel.id); return p && { u: p.u, v: p.v, layer: p.layer, label: p.name, pin: p } }
    if (sel.type === 'person') { const p = g.people[sel.id]; return p && { u: p.u, v: p.v, layer: p.layer, label: p.you ? 'you' : GM.name(p), person: p } }
    return { u: sel.u, v: sel.v, layer: sel.layer, label: 'near ' + GM.areaNear(g, sel.u, sel.v, sel.layer), spot: true }
  }
  GM.tracked = () => {
    const t = S.track[S.game]
    const place = GM.place(t)
    return place ? { ...place, sel: t } : null
  }
  GM.shortName = (place) => (place.pin ? place.pin.name || 'Your pin' : place.label).replace(/^Ranger Outpost: /, '').replace(/^near /, 'Near ')
  GM.sameSel = (a, b) => !!a && !!b && a.type === b.type && (a.type === 'spot' || a.type === 'crowd' ? a.u === b.u && a.v === b.v : a.id === b.id)
  GM.isAt = (p, place) => p.layer === place.layer && GM.metersBetween(game(), p, place) < (S.game === 'g2' ? 26 : 34)

  let toastTimer
  GM.say = (text, action) => {
    clearTimeout(toastTimer)
    GM.set({ toast: { text, action, id: Math.random() } })
    toastTimer = setTimeout(() => GM.set({ toast: null }), 3600)
  }

  // ---------- moving people ----------
  const HERE = (GM.HERE = { me: true, label: 'you' })
  const spotOf = (dest) => (dest.me ? me() : dest)
  const layerOf = (id) => game().layers.find((l) => l.id === id)
  const timers = {}
  let held = null // set while the review bar makes a picture that stays, see GM.hold
  const stop = (id) => { clearTimeout(timers[id]); delete timers[id] }
  const open = (state) => state === 'asked' || state === 'countdown' || state === 'walking'
  const setMove = (id, m) => {
    const moves = { ...S.moves }
    if (m) moves[id] = m
    else delete moves[id]
    const t = S.trip
    GM.set({ moves, trip: t && m && m.dest.trip === t.id ? { ...t, at: { ...t.at, [id]: m.state } } : t }, true)
    if (S.trip !== t) settled()
  }
  const label = (p) => (p.layer === GM.layer() || game().layers.length < 2 ? '' : layerOf(p.layer).name + ', ') + GM.areaNear(game(), p.u, p.v, p.layer)
  GM.placeName = label

  // One clock for everything that counts down.
  const in_ = (seconds) => ({ left: seconds, ends: Date.now() + seconds * 1000 })
  let clock = 0
  const wind = () => { clock = clock || setInterval(tick, 100) }
  const tick = () => {
    const left = (x) => Math.ceil((x.ends - Date.now()) / 1000)
    const turned = Object.entries(S.moves).filter(([, m]) => m.ends && left(m) !== m.left)
    if (turned.length) GM.set({ moves: { ...S.moves, ...Object.fromEntries(turned.map(([id, m]) => [id, { ...m, left: Math.max(1, left(m)) }])) } }, true)
    for (const [id, m] of turned) if (left(m) <= 0) arrive(id, m.dest)
    const { soon, incoming } = S
    if (soon && left(soon) <= 0) start(soon)
    else if (soon && left(soon) !== soon.left) GM.set({ soon: { ...soon, left: left(soon) } }, true)
    if (incoming && incoming.ends && left(incoming) <= 0) incoming.kind === 'auto' ? GM.answer(true) : nextRequest()
    else if (incoming && incoming.ends && left(incoming) !== incoming.left) GM.set({ incoming: { ...incoming, left: left(incoming) } }, true)
    // Looked at last: the lines above may have started something new.
    if (![...Object.values(S.moves), S.soon, S.incoming].some((x) => x && x.ends)) { clearInterval(clock); clock = 0 }
  }

  // People land next to each other, not inside each other, and not where the card opens. Forty of them
  // are still close enough to count as there, see isAt.
  const landing = (id, dest) => {
    const to = spotOf(dest)
    if (dest.back) return to
    const m = layerOf(to.layer).meters
    const around = everybody().filter((p) => p.id !== id && p.layer === to.layer)
    for (let i = dest.me || dest.person || id !== game().you ? 1 : 0; ; i++) {
      const a = 0.3 + i * 1.45
      const r = i ? (8 + 1.75 * Math.sqrt(i)) / m : 0
      const spot = { u: to.u + Math.cos(a) * r, v: to.v + Math.sin(a) * r, layer: to.layer }
      if (i > 90 || !around.some((p) => GM.metersBetween(game(), p, spot) < 4)) return spot
    }
  }

  // Wherever you put somebody is where they hang around from then on.
  const stand = (p, { u, v, layer }) => Object.assign(p, { u, v, layer, home: { u, v }, roam: 5, way: null, walk: null })
  function put(id, to) {
    const p = game().people[id]
    p.hop = { from: { u: p.u, v: p.v, layer: p.layer }, t0: performance.now() }
    stand(p, to)
    if (GM.view) GM.view.request()
  }
  // Moving somebody who is there already must not forget where they came from.
  const remember = (p, dest) => {
    const from = { u: p.u, v: p.v, layer: p.layer, label: label(p), order: p.order }
    GM.set({ sendBack: { ...S.sendBack, [p.id]: dest.back ? null : GM.isAt(p, spotOf(dest)) ? S.sendBack[p.id] : from } })
  }

  function arrive(id, dest) {
    stop(id)
    const p = game().people[id]
    remember(p, dest)
    put(id, landing(id, dest))
    setMove(id, { state: 'arrived', dest })
    if (!held) timers[id] = setTimeout(() => setMove(id, null), 9000)
  }

  // What people say is set in the review bar. Mixed: now and then somebody says no or misses it, the first time.
  function ask(id, dest) {
    stop(id)
    if (held) return setMove(id, { state: held, dest })
    setMove(id, { state: 'asked', dest })
    const p = game().people[id]
    const reply = S.reply === 'mixed' ? p.mood || 'yes' : S.reply
    const nth = game().order.indexOf(id)
    timers[id] = setTimeout(() => {
      p.mood = null
      if (reply === 'yes') return arrive(id, S.moves[id] ? S.moves[id].dest : dest)
      setMove(id, { state: reply === 'no' ? 'declined' : 'noanswer', dest })
      timers[id] = setTimeout(() => setMove(id, null), 9000)
    }, reply === 'none' ? 5200 : 2600 + (nth > 4 ? (nth * 937) % 2400 : 0))
  }

  function countdown(id, dest) {
    stop(id)
    setMove(id, { state: 'countdown', dest, ...(held ? { left: 3 } : in_(5)) })
    if (!held) wind()
  }

  const WALK = 4200
  function walk(id, dest) {
    stop(id)
    const p = game().people[id]
    const to = landing(id, dest)
    remember(p, dest)
    p.order = dest.back ? dest.order : dest.me ? 'follow' : 'spot'
    p.walk = { from: { u: p.u, v: p.v }, to, t0: performance.now(), ms: WALK }
    setMove(id, { state: 'walking', dest })
    if (GM.view) GM.view.request()
    timers[id] = setTimeout(() => {
      stand(p, to)
      setMove(id, { state: 'arrived', dest })
      timers[id] = setTimeout(() => setMove(id, null), 6000)
    }, WALK)
  }

  const tooDeep = (dest) => { const l = layerOf(dest.layer); return !!(l && l.deep && me().layer !== l.id) }
  GM.teleportMe = (dest, sure) => {
    const p = me()
    if (tooDeep(dest) && !sure) return GM.set({ confirmDeep: { dest } })
    const history = { ...S.history, [S.game]: [...S.history[S.game], { u: p.u, v: p.v, layer: p.layer, label: label(p) }].slice(-9) }
    put(p.id, landing(p.id, dest))
    GM.set({ history, confirmDeep: null, layer: { ...S.layer, [S.game]: dest.layer }, arrivedHint: { label: dest.person ? GM.name(dest.person) : dest.label, with: !!dest.person } })
    if (cfg.closeAfter && S.scene === 'map') setTimeout(() => GM.go('playing'), 420)
  }

  // Going somewhere dangerous is always asked about, also from people who always accept.
  GM.asksFirst = (p, dest) => {
    const to = layerOf(spotOf(dest).layer)
    return p.app && (!p.always || !!(to && to.deep && p.layer !== to.id))
  }
  GM.move = (id, dest) => {
    const p = game().people[id]
    if (!GM.live() || !p || !GM.canMove(p)) return
    if (p.you) return dest.me ? null : GM.teleportMe(dest)
    if (!dest.trip) seat([id])
    if (p.companion) return walk(id, dest)
    if (!p.app) return arrive(id, dest)
    return GM.asksFirst(p, dest) ? ask(id, dest) : countdown(id, dest)
  }

  // Whoever you move gets a seat in the row: the one you haven't used for longest. Nobody else changes places.
  let uses = 9
  const seat = (ids) => {
    const { people, seats } = game()
    const row = GM.rowSize || 3
    const friends = ids.filter((id) => seats.includes(id))
    if (friends.length > row) return
    for (const id of friends) people[id].last = ++uses
    for (const id of friends) {
      const i = seats.indexOf(id)
      if (i < row) continue
      const free = seats.slice(0, row).filter((x) => !friends.includes(x) && !people[x].keep).sort((a, b) => people[a].last - people[b].last)[0]
      if (!free) return
      seats[seats.indexOf(free)] = id
      seats[i] = free
    }
  }
  GM.keep = (id, on) => { game().people[id].keep = on; if (on) seat([id]); GM.set({}, true) }

  // ---------- several at once ----------
  GM.sameDest = (a, b) => (a.me || b.me ? !!a.me === !!b.me : a.u === b.u && a.v === b.v)
  const coming = (p, dest) => { const m = S.moves[p.id]; return !!m && open(m.state) && GM.sameDest(m.dest, dest) }
  // How it would go: at once, after a question, or not at all. Whoever is there or on the way is left alone.
  GM.who = (people, dest) => {
    const out = { now: [], ask: [], cant: [], there: [] }
    for (const p of people) out[GM.cant(p) ? 'cant' : coming(p, dest) || GM.isAt(p, spotOf(dest)) ? 'there' : GM.asksFirst(p, dest) ? 'ask' : 'now'].push(p)
    return { ...out, go: [...out.now, ...out.ask] }
  }
  // More than this many start after a moment, so a slip can be stopped before anybody notices.
  GM.MANY = 8
  GM.moveSome = (ids, dest, you, sure) => {
    if (!GM.live()) return
    const w = GM.who(ids.map((id) => game().people[id]).filter(Boolean), dest)
    const me_ = !!you && !dest.me && !GM.isAt(me(), dest)
    if (me_ && tooDeep(dest) && !sure) return GM.set({ confirmDeep: { dest, ids } })
    const group = { ids: w.go.map((p) => p.id), dest, you: me_, now: w.now.length, ask: w.ask.length, cant: w.cant.length }
    GM.set({ picked: [], confirmDeep: null })
    if (w.go.length <= GM.MANY || held) return start(group)
    GM.set({ soon: { ...group, ...in_(3) } })
    wind()
  }
  GM.stopSoon = () => GM.set({ soon: null })
  let trips = 0
  // One group is one trip, so it can be counted, and undone, as one.
  function start({ ids, dest, you }) {
    const id = ++trips
    if (you) GM.teleportMe(dest, true)
    GM.set({ soon: null, trip: ids.length > 1 ? { id, dest, you, at: {} } : S.trip })
    seat(ids)
    for (const p of ids) GM.move(p, { ...dest, trip: id })
  }
  GM.moveAll = (dest, sure) => GM.moveSome(GM.others().map((p) => p.id), dest, true, sure)
  GM.sure = () => { const { dest, ids } = S.confirmDeep; return ids ? GM.moveSome(ids, dest, true, true) : GM.teleportMe(dest, true) }
  GM.tally = (trip) => {
    const n = { in: 0, wait: 0, no: 0, none: 0, left: 0 }
    for (const s of Object.values(trip.at)) n[open(s) ? 'wait' : { arrived: 'in', declined: 'no', noanswer: 'none', left: 'left' }[s]]++
    return n
  }
  // The result folds away some time after the last answer. The list still has it.
  let foldTimer
  const settled = () => {
    clearTimeout(foldTimer)
    if (held || !S.trip || Object.values(S.trip.at).some(open)) return
    const fold = () => {
      if (document.querySelector('.answers:hover, .answers:focus-within')) foldTimer = setTimeout(fold, 4000)
      else if (S.trip) GM.set({ trip: { ...S.trip, folded: true } }, true)
    }
    foldTimer = setTimeout(fold, 20000)
  }
  GM.askAgain = () => { const { at, dest, back } = S.trip; for (const [id, s] of Object.entries(at)) if (s === 'declined' || s === 'noanswer') GM.move(id, back ? { ...S.sendBack[id], back: true, trip: S.trip.id } : { ...dest, trip: S.trip.id }) }
  // Undo for a group: who came goes back, who was still asked is left alone, and you go too if you went along.
  GM.tripBack = () => {
    const { at, you } = S.trip
    const came = Object.keys(at).filter((id) => at[id] === 'arrived' && S.sendBack[id])
    for (const id of Object.keys(at)) if (open(at[id])) GM.cancelMove(id)
    const id = ++trips
    GM.set({ trip: { id, back: true, at: {} } })
    if (you) GM.back()
    for (const p of came) GM.move(p, { ...S.sendBack[p], back: true, trip: id })
  }

  // Every friend at a different step, and it stays like that until you act on it.
  GM.hold = (answer, dest) => {
    held = answer
    GM.moveSome(GM.friends().map((p) => p.id), dest)
    held = null
  }
  GM.bring = (id) => GM.move(id, HERE)
  GM.bringAll = () => (S.soon ? GM.stopSoon() : GM.moveAll(HERE))
  GM.goTo = (id) => { GM.teleportMe(GM.place({ type: 'person', id })); GM.centre() }
  GM.cancelMove = (id) => {
    stop(id)
    const p = game().people[id]
    if (p && p.walk) stand(p, { u: p.u, v: p.v, layer: p.layer })
    const t = S.trip
    if (t && open(t.at[id])) { const at = { ...t.at }; delete at[id]; GM.set({ trip: { ...t, at } }, true) }
    setMove(id, null)
  }
  GM.sendBack = (id) => S.sendBack[id] && GM.move(id, { ...S.sendBack[id], back: true })
  // Somebody is no longer in the game.
  GM.forget = (id) => {
    GM.cancelMove(id)
    const { trip, soon, pick, drag } = S
    const without = (ids) => ids.filter((x) => x !== id)
    GM.set({
      trip: trip && trip.at[id] ? { ...trip, at: { ...trip.at, [id]: 'left' } } : trip,
      soon: soon && { ...soon, ids: without(soon.ids) },
      pick: pick && without(pick).length ? without(pick) : null,
      picked: without(S.picked),
      drag: drag && drag.ids.includes(id) ? null : drag,
      waiting: S.waiting.filter((r) => r.from !== id),
    })
    if (S.incoming && S.incoming.from === id) nextRequest()
  }

  // ---------- the list of people ----------
  GM.openList = (at, patch) => GM.set({ list: { at, q: '', only: 'all', ...patch }, pop: null, ...(at === 'tray' && { sel: null, pick: null }) })
  GM.closeList = () => GM.set({ list: null })
  GM.pick = (id) => GM.set({ picked: S.picked.includes(id) ? S.picked.filter((x) => x !== id) : [...S.picked, id] }, true)
  // Next, click where they should go. With the keyboard: move the map, and Enter takes what is in the middle.
  GM.sendTo = (ids) => {
    GM.set({ pick: ids, sel: null, list: null })
    if (GM.byKeys && GM.view) GM.view.host.focus()
  }
  GM.show = (id) => {
    const p = game().people[id]
    if (p.layer !== GM.layer()) GM.setLayer(p.layer)
    GM.set({ sel: { type: 'person', id }, list: null, pop: null })
    if (GM.view) GM.view.reveal(p)
  }

  GM.back = () => {
    const list = S.history[S.game]
    const last = list[list.length - 1]
    if (!last || !GM.live()) return
    put(me().id, { u: last.u, v: last.v, layer: last.layer })
    GM.set({ history: { ...S.history, [S.game]: list.slice(0, -1) }, layer: { ...S.layer, [S.game]: last.layer }, arrivedHint: null })
    if (GM.view && S.scene === 'map') GM.view.reveal(me())
  }

  GM.order = (id, what) => {
    GM.cancelMove(id)
    game().people[id].order = what
    GM.set({}, true)
  }

  // ---------- requests from friends ----------
  // One at a time. The others wait behind it, each with its own time to answer.
  GM.request = (from, kind, hold) => {
    const p = game().people[from]
    if (!p) return
    const r = { from, kind, hold, to: { u: p.u, v: p.v, layer: p.layer, label: label(p), person: p }, left: kind === 'auto' ? 5 : 20 }
    if (S.incoming && S.incoming.from !== from) return GM.set({ waiting: [...S.waiting.filter((x) => x.from !== from), r] })
    show(r)
  }
  const show = (r) => {
    GM.set({ incoming: r.hold ? r : { ...r, ...in_(r.left) }, sel: null })
    if (!r.hold) wind()
  }
  const nextRequest = () => {
    const [next, ...waiting] = S.waiting
    GM.set({ incoming: null, waiting })
    if (next) show(next)
  }
  GM.answer = (yes) => {
    const r = S.incoming
    if (!r) return
    nextRequest()
    if (yes) { GM.teleportMe(r.to, true); if (GM.view && S.scene === 'map') GM.view.reveal(me()) }
  }
  GM.noToAll = () => GM.set({ incoming: null, waiting: [] })
  GM.setAlways = (id, on) => { game().people[id].trusted = on; GM.set({}) }

  // ---------- pins ----------
  GM.toggleFound = (id) => {
    const f = game().found
    if (f.has(id)) { f.delete(id); return GM.set({}) }
    f.add(id)
    if (!GM.sameSel(S.track[S.game], { type: 'pin', id })) return GM.set({})
    // Found what you were after: stop pointing at it, and offer the next one of its kind.
    GM.setTrack(null)
    const pin = game().byId.get(id)
    const same = (p) => p.category === pin.category && p.name === pin.name
    if (GM.live() && GM.nearest(same)) GM.say('Found', { label: 'Track the next one', run: () => { GM.trackNearest(same, true); GM.set({ toast: null }) } })
  }
  GM.toggleTrack = (sel) => GM.set({ track: { ...S.track, [S.game]: GM.sameSel(S.track[S.game], sel) ? null : sel } })
  GM.setTrack = (sel) => GM.set({ track: { ...S.track, [S.game]: sel } })
  GM.nearest = (match) => {
    const g = game()
    const from = me()
    let best = null
    let bd = Infinity
    for (const p of g.pins) {
      if (g.found.has(p.id) || !match(p) || !GM.known(p)) continue
      const d = GM.from(from, p)
      const score = d == null ? 1e7 + Math.hypot(p.u - from.u, p.v - from.v) : d
      if (score < bd) { bd = score; best = p }
    }
    return best
  }
  GM.trackNearest = (match, open) => {
    const p = GM.nearest(match)
    if (!p) return GM.say('Nothing left to find')
    const sel = { type: 'pin', id: p.id }
    const layer = { ...S.layer, [S.game]: p.layer }
    GM.set({ track: { ...S.track, [S.game]: sel }, layer, sel: open ? sel : S.sel })
    if (GM.view && S.scene === 'map') GM.view.frame([me(), p])
  }
  GM.ping = (place) => {
    const id = Math.random()
    GM.set({ pings: [...S.pings, { id, u: place.u, v: place.v, layer: place.layer }] })
    setTimeout(() => GM.set({ pings: S.pings.filter((p) => p.id !== id) }), 4200)
    GM.say(S.game === 'g2' ? 'Pinged in the game for everyone' : 'Pinged for ' + sharers())
  }
  GM.share = (id) => {
    const on = !S.shared[id]
    GM.set({ shared: { ...S.shared, [id]: on } })
    GM.say(on ? 'Shared with ' + sharers() : 'No longer shared')
  }
  let pinCount = 0
  GM.addPin = (spot) => {
    const g = game()
    const pin = { id: 'new-' + ++pinCount, category: 'custom', mine: true, name: '', u: spot.u, v: spot.v, layer: spot.layer, glyph: 'pin', color: '#f4f6f1' }
    g.pins.push(pin)
    g.byId.set(pin.id, pin)
    g.cat.get('custom').total++
    g.visible.custom = true
    if (S.solo && !S.solo.cats.includes('custom')) S.solo = { ...S.solo, cats: [...S.solo.cats, 'custom'] }
    GM.set({ sel: { type: 'pin', id: pin.id, fresh: true }, edit: 'look' })
    return pin
  }
  GM.editPin = (id, patch) => { Object.assign(game().byId.get(id), patch); GM.set({}) }
  GM.deletePin = (id) => {
    const g = game()
    const pin = g.byId.get(id)
    g.pins.splice(g.pins.indexOf(pin), 1)
    g.byId.delete(id)
    g.cat.get('custom').total--
    GM.set({ sel: null })
    GM.say('Pin deleted', { label: 'Undo', run: () => { g.pins.push(pin); g.byId.set(id, pin); g.cat.get('custom').total++; GM.set({ sel: { type: 'pin', id }, toast: null }) } })
  }

  // ---------- legend ----------
  GM.soloCat = (id) => {
    if (S.solo && S.solo.cats[0] === id && !S.solo.kind) return GM.set({ solo: null })
    GM.set({ solo: { cats: [id], kind: null, label: game().cat.get(id).name } })
  }
  GM.soloKind = (category, name) => {
    if (S.solo && S.solo.kind === name) return GM.set({ solo: null })
    GM.set({ solo: { cats: [category], kind: name, label: name }, openCat: { ...S.openCat, [S.game + category]: true } })
    const p = game().pins.find((x) => x.category === category && x.name === name)
    if (p && p.layer !== GM.layer() && !game().pins.some((x) => x.category === category && x.name === name && x.layer === GM.layer())) GM.setLayer(p.layer)
  }
  // While only some things show, the eyes add to those or take away from them.
  const showOnly = (cats) => {
    if (!cats.length) return GM.set({ solo: null })
    const names = cats.map((c) => game().cat.get(c).name)
    GM.set({ solo: { cats, kind: cats.includes(S.solo.cats[0]) ? S.solo.kind : null, label: names.length > 2 ? names.length + ' categories' : names.join(' and ') } })
  }
  GM.toggleCat = (id) => {
    if (S.solo) return showOnly(S.solo.cats.includes(id) ? S.solo.cats.filter((c) => c !== id) : [...S.solo.cats, id])
    const v = game().visible
    v[id] = !v[id]
    GM.set({})
  }
  GM.toggleGroup = (g) => {
    const ids = g.categories.filter((c) => game().cat.has(c))
    const on = !ids.some(GM.catShown)
    if (S.solo) return showOnly([...S.solo.cats.filter((c) => !ids.includes(c)), ...(on ? ids : [])])
    for (const c of ids) game().visible[c] = on
    GM.set({})
  }
  GM.showAll = (on) => {
    const v = game().visible
    for (const c of Object.keys(v)) v[c] = on
    GM.set({ solo: null, kindOff: {} })
  }
  GM.applyView = (w) => GM.set({ solo: S.solo && S.solo.view === w.id ? null : { cats: w.cats, kind: null, label: w.name, view: w.id } })
  GM.saveView = () => {
    const cats = S.solo ? S.solo.cats : Object.entries(game().visible).filter(([, on]) => on).map(([id]) => id)
    const w = { id: 'v' + Math.random(), name: S.solo ? S.solo.label : 'My view', game: S.game, cats }
    GM.set({ views: [...S.views, w], solo: { cats, kind: null, label: w.name, view: w.id } })
    GM.say('Saved as “' + w.name + '”')
  }

  // ---------- moving around the app ----------
  GM.setLayer = (id) => {
    const stays = S.sel && (S.sel.type === 'pin' || S.sel.type === 'person') && GM.place(S.sel).layer === id
    GM.set({ layer: { ...S.layer, [S.game]: id }, sel: stays ? S.sel : null })
  }
  GM.centre = () => { if (me().layer !== GM.layer()) GM.setLayer(me().layer); if (GM.view) GM.view.flyTo(me(), null) }
  // What belongs to the people in one game, and starts over with another game or other people.
  const fresh = () => {
    for (const k of Object.keys(timers)) stop(k)
    return { moves: {}, sendBack: {}, trip: null, soon: null, picked: [], list: null, incoming: null, waiting: [], pick: null, confirmDeep: null, arrivedHint: null }
  }
  GM.setGame = (id, patch) => GM.set({ game: id, sel: null, solo: null, search: '', pop: null, ...fresh(), ...patch })
  GM.setPeople = (n) => {
    GM.party(n)
    const person = S.sel && (S.sel.type === 'person' || S.sel.type === 'crowd')
    GM.set({ people: n, history: { g2: [], sotf: [] }, sel: person ? null : S.sel, ...fresh() })
  }
  GM.go = (scene, patch) => {
    GM.set({ scene, sel: scene === 'map' ? S.sel : null, list: null, picked: [], panel: null, pop: null, pick: null, photo: null, search: scene === 'map' ? S.search : '', ...patch })
  }
  // Esc closes the thing on top, one at a time.
  GM.escape = () => {
    if (S.photo) return GM.set({ photo: null })
    if (S.rebind) return GM.set({ rebind: null })
    if (S.pop) return GM.set({ pop: null })
    if (S.soon) return GM.stopSoon()
    if (S.edit) return GM.set({ edit: null })
    if (S.confirmDeep) return GM.set({ confirmDeep: null })
    if (S.pick) return GM.set({ pick: null })
    if (S.list && S.list.q) return GM.set({ list: { ...S.list, q: '' } })
    if (S.list && !(S.sel && S.sel.type === 'crowd')) return GM.closeList()
    if (S.search) return GM.set({ search: '' })
    if (S.panel) return GM.set({ panel: null })
    if (S.sel) return GM.set({ sel: null })
    if (S.picked.length) return GM.set({ picked: [] })
    if (S.solo) return GM.set({ solo: null })
    if (S.scene === 'map') return GM.closeMap()
    if (S.scene === 'layout') return GM.go('map')
  }
  GM.closeMap = () => { if (GM.running() && !GM.live()) GM.setWorld('a'); GM.go(GM.running() ? 'playing' : 'launcher') }
  // Auto follows the sky in the game, and Windows in the app's own window.
  const desktopDark = matchMedia('(prefers-color-scheme: dark)')
  desktopDark.addEventListener('change', () => GM.set({}))
  GM.darkPanels = () => (cfg.theme !== 'auto' ? cfg.theme === 'dark' : S.scene === 'launcher' ? desktopDark.matches : game().clock.light === 'night')

  for (const g of Object.values(GM.games)) {
    const p = g.pins.find((x) => x.name === g.track)
    S.track[g.id] = p ? { type: 'pin', id: p.id } : null
  }
  S.notes[GM.games.g2.pins[0].id] = GM.games.g2.pins[0].note
  S.notes[GM.games.g2.pins[1].id] = GM.games.g2.pins[1].note
  S.timers[GM.games.g2.pins[1].id] = 42
  S.notes[GM.games.sotf.pins[0].id] = GM.games.sotf.pins[0].note
})()
