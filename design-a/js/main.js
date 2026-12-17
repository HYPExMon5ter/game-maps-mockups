// Puts it together: screen size, keyboard, address hash.
;(() => {
  const { html, render } = window.htmPreact
  const S = GM.S
  const root = document.getElementById('app')
  GM.stageSize = { w: innerWidth, h: innerHeight }

  const measure = () => {
    const bar = S.bar ? 38 : 0
    GM.stageSize = { w: innerWidth, h: innerHeight - bar }
    // 1rem is 10px on a 1080p screen. The smallest text is 1.3rem and never gets below 12px.
    const scale = Math.max(0.925, Math.min(1.22, Math.max(0.925, GM.stageSize.h / 1050)) * S.cfg.textSize)
    GM.rem = scale
    document.documentElement.style.fontSize = 10 * scale + 'px'
  }

  const App = () => {
    const scene = { launcher: GM.Launcher, map: GM.Map, playing: GM.Playing, layout: GM.Layout }[S.scene]
    return html`<div class="app">
      <${GM.Review} />
      <${GM.Aside} />
      <div class=${`stage ${GM.darkPanels() ? 'night' : 'day'}`} style=${`height:${GM.stageSize.h}px`}><${scene} key=${S.scene} /></div>
    </div>`
  }
  const paint = () => {
    measure()
    const on = document.activeElement
    const panel = GM.byKeys && on.closest(PANELS)
    const at = panel && on.getBoundingClientRect()
    render(html`<${App} />`, root)
    hash()
    // The button you were on is gone, because somebody left or a question was answered.
    if (panel && panel.isConnected && !on.isConnected) takeOver(panel, at)
  }
  GM.subscribe(paint)
  addEventListener('resize', () => GM.set({}))

  // ---------- address ----------
  // The scene, then how many of you there are and the game, as in #teleport&people=16&game=sotf
  let lastHash = null
  const hash = () => {
    const scene = S.scene === 'map' ? (S.panel === 'settings' ? 'settings' : GM.sceneTag || 'map') : S.scene
    if (S.scene !== 'map' || S.panel) GM.sceneTag = null
    const h = '#' + scene + (S.people === 4 ? '' : '&people=' + S.people) + (S.game === 'g2' ? '' : '&game=' + S.game)
    if (lastHash === h) return
    lastHash = h
    history.replaceState(null, '', h)
  }
  const visit = () => {
    const [scene, ...more] = location.hash.slice(1).split('&')
    const q = new URLSearchParams(more.join('&'))
    const people = Math.min(40, Math.max(1, Math.round(+q.get('people')) || 4))
    const game = q.get('game') === 'sotf' || (!q.has('game') && /sotf/.test(location.search)) ? 'sotf' : 'g2'
    if (people !== S.people) GM.setPeople(people)
    if (game !== S.game) GM.setGame(game, { running: game })
    GM.jump(['map', 'teleport', 'settings', 'playing', 'layout'].includes(scene) ? scene : 'launcher')
  }
  GM.jump = (name) => {
    GM.sceneTag = null
    GM.noToAll()
    if (S.scene === 'map' || S.scene === 'playing' || S.scene === 'layout') S.running = S.running || S.game
    if (name !== 'launcher' && !S.running) S.running = S.game
    if (name === 'launcher') return GM.go('launcher')
    if (S.running && S.running !== S.game) GM.setGame(S.running)
    if (S.worldOf[S.game] !== 'a') GM.setWorld('a')
    // The review shows a friend's request at once and leaves it there until it is answered.
    if (name === 'playing') {
      GM.go(name, { arrivedHint: null })
      const friend = GM.likely().find((p) => p.app && !p.state)
      return friend && GM.request(friend.id, 'ask', true)
    }
    if (name === 'layout') return GM.go(name)
    if (name === 'settings') return GM.go('map', { panel: 'settings', sel: null })
    if (name === 'teleport') {
      const g = GM.game()
      const pick = g.pins.find((x) => x.name === (S.game === 'g2' ? 'Ranger Outpost: Statue' : 'Cave A'))
      GM.sceneTag = 'teleport'
      GM.go('map', { sel: { type: 'pin', id: pick.id }, layer: { ...S.layer, [S.game]: pick.layer }, solo: null })
      return
    }
    GM.go('map', { sel: null })
  }
  addEventListener('hashchange', () => { if (location.hash.length > 1 && location.hash !== lastHash) visit() })

  // ---------- keyboard ----------
  const typing = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type !== 'range'))
  const nameOf = (e) => (e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key)
  // What opens takes the focus only when you aren't using the mouse.
  addEventListener('keydown', () => { GM.byKeys = true }, true)
  addEventListener('pointerdown', () => { GM.byKeys = false }, true)

  // The arrow keys, and so the cross or the stick of a controller, go to the nearest thing in that
  // direction: first in the same panel, then anywhere on the screen.
  const PANELS = '.people, .ask, .strip, .card, .tray, .legend, .settings, .pop, .over, .window, .notice'
  const neighbour = (from, [dx, dy]) => {
    const a = from.getBoundingClientRect()
    const panel = from.closest(PANELS)
    const box = from.closest('.scroll')
    const list = []
    for (const el of document.querySelectorAll(`.stage ${GM.READY}:not(.people-more *), .stage input, .stage select`)) {
      const b = el.getBoundingClientRect()
      if (el === from || !b.width) continue
      const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom
      const middle = dx ? (b.left + b.right - a.left - a.right) * dx : (b.top + b.bottom - a.top - a.bottom) * dy
      const aside = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right)
      const shift = dx ? Math.abs(b.top + b.bottom - a.top - a.bottom) : Math.abs(b.left - a.left)
      if (ahead < -6 || middle <= 0 || aside > Math.max(0, ahead) * 2 + 60) continue
      list.push({ el, b, score: Math.max(0, ahead) + aside * 2 + shift * 0.15 + (panel && panel.contains(el) ? 0 : 1e4) })
    }
    // Something scrolled out of sight only counts in the list you are in.
    const seen = ({ el, b }) => {
      if (box && box.contains(el)) return true
      const top = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)
      return !!top && (el.contains(top) || top.contains(el))
    }
    const to = list.sort((p, q) => p.score - q.score).find(seen)
    return to && to.el
  }
  // The nearest button in a panel gets the focus of one that was there.
  const takeOver = (panel, at) => {
    const far = (el) => { const b = el.getBoundingClientRect(); return b.width ? Math.hypot(b.left + b.right - at.left - at.right, b.top + b.bottom - at.top - at.bottom) : Infinity }
    const [to] = [...panel.querySelectorAll(GM.READY)].sort((p, q) => far(p) - far(q))
    if (to) to.focus()
  }

  addEventListener('keydown', (e) => {
    if (S.rebind) {
      e.preventDefault()
      if (e.key !== 'Escape') S.keys[S.rebind] = nameOf(e)
      return GM.set({ rebind: null })
    }
    // Esc clears what you typed to find somebody before it closes the list.
    if (e.key === 'Escape') { e.preventDefault(); if (typing(e.target) && !(S.list && S.list.q)) e.target.blur(); return GM.escape() }
    if (e.ctrlKey && e.key !== 'f' || e.altKey || e.metaKey) return
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    // Sliders and fields use left and right themselves, so there only up and down go on.
    const field = e.target.matches('.stage input, .stage select')
    if (arrows && (field ? arrows[1] : e.target.matches('.stage button'))) {
      if (e.defaultPrevented) return
      const to = neighbour(e.target, arrows)
      if (to || field) e.preventDefault()
      if (to) to.focus()
      return
    }
    if (typing(e.target)) return
    const k = S.keys
    const key = nameOf(e)
    const is = (name) => key === k[name]
    const inMap = S.scene === 'map'
    const live = GM.live()
    const go = (fn) => { e.preventDefault(); fn() }
    const zoomIn = is('zoomIn') || e.key === '=' || e.key === '+'
    const zoomOut = is('zoomOut') || e.key === '_'
    // Held down, a key scrolls, moves the map or zooms. It never does anything else twice.
    if (e.repeat && !arrows && !zoomIn && !zoomOut && !/^(Tab|Page|Home|End)/.test(e.key)) return e.preventDefault()

    if (S.incoming && is('accept')) return go(() => GM.answer(true))
    if (S.incoming && is('decline')) return go(() => GM.answer(false))
    if (S.soon && is('decline')) return go(GM.stopSoon)
    if (is('map') && S.scene !== 'launcher') return go(() => (inMap ? GM.closeMap() : GM.go('map')))
    if (is('map') && S.scene === 'launcher' && S.running) return go(() => { GM.setGame(S.running); GM.go('map') })
    if (S.scene === 'playing' || inMap) {
      if (live && is('back')) return go(GM.back)
      if (live && is('bringAll')) return go(GM.bringAll)
      if (live && is('nearest')) return go(() => GM.trackNearest((p) => p.category === (S.solo ? S.solo.cats[0] : S.game === 'g2' ? 'milk' : 'tool') && (!S.solo || !S.solo.kind || p.name === S.solo.kind)))
      if (live && is('mark')) return go(() => { const y = GM.me(); const p = GM.addPin(y); GM.editPin(p.id, { name: 'Marked at ' + GM.game().clock.time }); if (S.scene === 'playing') { GM.set({ sel: null }); GM.say('Pin added where you stand') } })
    }
    // The same zoom keys work for the mini-map while you play.
    if (S.scene === 'playing' && S.cfg.mini && (zoomIn || zoomOut)) return go(() => GM.set({ miniZoom: Math.min(2.4, Math.max(0.45, S.miniZoom * (zoomIn ? 1.25 : 0.8))) }))
    if (!inMap) return
    if (is('search') || (e.ctrlKey && e.key === 'f')) return go(GM.focusSearch)
    const v = GM.view
    const on = S.sel ? GM.place(S.sel) : null
    const target = () => (!S.sel || S.sel.type === 'person' ? v.under() : S.sel.type === 'crowd' ? { ...S.sel, type: 'spot' } : S.sel)
    const hostFocus = document.activeElement === v.host || document.activeElement === document.body
    if (arrows && hostFocus) return go(() => { v.pointer = null; v.pan(arrows[0] * -90, arrows[1] * -90) })
    if (e.key === 'Enter' && document.activeElement === v.host) return go(() => { v.pointer = null; v.click(v.w / 2, v.h / 2) })
    if (zoomIn) return go(() => v.zoom(1.5))
    if (zoomOut) return go(() => v.zoom(1 / 1.5))
    if (is('fit')) return go(() => v.fit())
    if (is('centre') && live) return go(GM.locate)
    if (is('layer')) return go(() => { const l = GM.game().layers; GM.setLayer(l[(l.findIndex((x) => x.id === GM.layer()) + 1) % l.length].id) })
    if (is('tilt')) return go(() => GM.set({ tilt: !S.tilt }))
    if (is('legend')) return go(GM.toggleLegend)
    if (is('found')) return go(() => { const t = target(); if (t.type === 'pin') GM.toggleFound(t.id) })
    if (!live) return
    // With a card open, whoever you find goes there. Otherwise they come to you.
    const onCard = document.getElementById('card-more')
    if (is('people') && (S.list || onCard || document.getElementById('more-people'))) return go(() => (S.list ? GM.closeList() : GM.openList(onCard ? 'card' : 'tray')))
    if (is('track')) return go(() => GM.toggleTrack(target()))
    if (is('ping')) return go(() => GM.ping(GM.place(target())))
    if (is('me')) return go(() => GM.move(GM.me().id, on || GM.place(target())))
    // 1 to 9 stand for the people in the order they are shown, the number after the last is everyone.
    if (/^[1-9]$/.test(e.key)) {
      const people = GM.numbers()
      const n = +e.key - 1
      const to = on || GM.place(target())
      if (n < people.length) return go(() => GM.move(people[n].id, to))
      if (n === people.length && n > 1) return go(() => GM.moveAll(to))
    }
  })

  // An app has no browser menu, and its pictures don't come off when you drag.
  addEventListener('contextmenu', (e) => { if (e.target.closest('.stage') && !typing(e.target)) e.preventDefault() })
  addEventListener('dragstart', (e) => e.preventDefault())

  // ---------- start ----------
  GM.sceneTag = null
  GM.party(S.people)
  measure()
  visit()
})()
