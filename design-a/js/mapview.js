// The map itself. Images are moved with CSS, pins are drawn on a canvas only when
// something changed, and people, cards and place names are ordinary elements pinned to it.
;(() => {
  const S = GM.S
  const BASE = 1024
  const DARK = '#0c1411'
  const TAU = Math.PI * 2
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
  const ease = (t) => 1 - Math.pow(1 - t, 3)
  const calm = GM.calm

  // ---------- images ----------
  const images = new Map()
  const image = (src, done) => {
    let e = images.get(src)
    if (!e) {
      const img = new Image()
      e = { img, ready: false, wait: new Set() }
      images.set(src, e)
      img.onload = () => { e.ready = true; for (const f of e.wait) f(); e.wait.clear() }
      img.src = src
    }
    if (!e.ready && done) e.wait.add(done)
    return e
  }
  const glyphSrc = (name, color, width) =>
    'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${GM.glyph(name)}</svg>`)

  // ---------- pin symbols ----------
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  }
  const shape = (c, kind, r) => {
    c.beginPath()
    if (kind === 'square') { const a = r * 0.8; c.rect(-a, -a, a * 2, a * 2) }
    else if (kind === 'diamond') { const a = r * 1.04; c.moveTo(0, -a); c.lineTo(a, 0); c.lineTo(0, a); c.lineTo(-a, 0); c.closePath() }
    else if (kind === 'hexagon') { for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3; c.lineTo(Math.cos(t) * r * 0.98, Math.sin(t) * r * 0.98) } c.closePath() }
    else if (kind === 'shield') {
      const a = r * 0.86
      c.moveTo(-a, -a * 0.86); c.lineTo(0, -a * 1.04); c.lineTo(a, -a * 0.86); c.lineTo(a, a * 0.1)
      c.quadraticCurveTo(a * 0.92, a * 0.82, 0, a * 1.16); c.quadraticCurveTo(-a * 0.92, a * 0.82, -a, a * 0.1); c.closePath()
    } else if (kind === 'flag') {
      const a = r * 0.98
      c.arc(0, 0, a, Math.PI * 0.82, Math.PI * 2.18); c.lineTo(0, a * 1.72); c.closePath()
    } else c.arc(0, 0, r * 0.94, 0, TAU)
  }

  // A pin looks the same on the map, in the legend, in search and on its card.
  const styleOf = (game, pin) => {
    const cat = game.cat.get(pin.category)
    const icon = pin.icon
    if (pin.category === 'custom') return { kind: 'badge', shape: 'flag', color: pin.color || cat.color, glyph: pin.glyph || 'pin', size: 1.08 }
    const size = cat.size === 'large' ? 1.22 : cat.size === 'small' ? 0.82 : 1
    if (icon) {
      const name = icon.split('/').pop()
      const src = GM.kitPath(icon)
      if (/^T_UI_/.test(name)) return { kind: 'symbol', src, color: cat.color, size: size * 1.18 }
      if (/^Bunker(?!Pamphlet|IconOutline)/.test(name)) return { kind: 'symbol', src, color: cat.color, size: size * 1.1, round: true }
      if (/^card-/.test(name)) return { kind: 'portrait', src, shape: cat.shape, color: cat.color, size }
      if (/^item-/.test(name)) return { kind: 'item', src, color: cat.color, size: size * 1.06 }
      return { kind: 'badge', shape: cat.shape, color: cat.color, src, size, art: true }
    }
    return { kind: 'badge', shape: cat.shape, color: cat.color, glyph: cat.icon.replace('builtin:', ''), size }
  }
  GM.pinStyle = styleOf

  const sprites = new Map()
  // r: radius of the symbol in css pixels.
  const sprite = (st, r, dpr, again) => {
    const key = [st.kind, st.shape, st.color, st.src, st.glyph, Math.round(r * 4), dpr].join('|')
    const hit = sprites.get(key)
    if (hit) return hit
    const pad = 4
    const tall = st.shape === 'flag' ? r * 0.8 : 0
    const W = Math.ceil((r * 1.16 + pad) * 2)
    const c = document.createElement('canvas')
    c.width = W * dpr
    c.height = (W + tall * 2) * dpr
    const x = c.getContext('2d')
    x.scale(dpr, dpr)
    x.translate(W / 2, W / 2 + tall)
    x.lineJoin = 'round'
    x.imageSmoothingQuality = 'high'
    const out = { c, w: W, h: W + tall * 2, lift: st.shape === 'flag' ? r * 1.66 : 0, r }
    const round = r * 0.3
    const layers = (kind, color) => {
      shape(x, kind, r)
      x.strokeStyle = 'rgba(8,14,11,.82)'; x.lineWidth = round + 4.6; x.stroke()
      x.strokeStyle = '#fff'; x.lineWidth = round + 2.4; x.stroke()
      x.fillStyle = color; x.strokeStyle = color; x.lineWidth = round; x.stroke(); x.fill()
    }
    const draw = (src, w, h = w, clip) => {
      const e = image(src, again)
      if (!e.ready) return false
      const k = Math.min(w / e.img.naturalWidth, h / e.img.naturalHeight) || 1
      const iw = e.img.naturalWidth * k
      const ih = e.img.naturalHeight * k
      if (clip) { x.save(); shape(x, clip, r); x.clip() }
      x.drawImage(e.img, -iw / 2, -ih / 2, iw, ih)
      if (clip) x.restore()
      return true
    }
    let done = true
    if (st.kind === 'symbol') {
      if (st.round) { x.beginPath(); x.arc(0, 0, r + 1.6, 0, TAU); x.fillStyle = 'rgba(8,14,11,.82)'; x.fill(); x.beginPath(); x.arc(0, 0, r + 0.6, 0, TAU); x.fillStyle = '#fff'; x.fill() }
      done = draw(st.src, r * 2)
    } else if (st.kind === 'item') {
      shape(x, 'circle', r)
      x.strokeStyle = 'rgba(8,14,11,.82)'; x.lineWidth = 5; x.stroke()
      x.strokeStyle = st.color; x.lineWidth = 3; x.stroke()
      x.fillStyle = '#f7f9f4'; x.fill()
      done = draw(st.src, r * 1.78)
    } else if (st.kind === 'portrait') {
      layers(st.shape, st.color)
      done = draw(st.src, r * 2.3, r * 2.3, st.shape)
      shape(x, st.shape, r); x.strokeStyle = st.color; x.lineWidth = 1.6; x.stroke()
    } else {
      layers(st.shape, st.color)
      const light = lum(st.color) > 0.62
      const inner = st.shape === 'diamond' ? 1.06 : st.shape === 'hexagon' ? 1.22 : 1.24
      if (st.art) {
        // White game art turns dark on pale colours. It may reach over the edge a little.
        if (light) x.filter = 'invert(1)'
        done = draw(st.src, r * (inner + 0.34))
        x.filter = 'none'
      } else done = draw(glyphSrc(st.glyph, light ? DARK : '#fff', r < 10 ? 2.6 : 2.3), r * inner)
    }
    if (done) sprites.set(key, out)
    return out
  }
  GM.sprite = sprite

  // A believable walking route: a line with some bends, the same one every time.
  let way = null
  GM.routeBetween = (a, b) => {
    const key = [a.u, a.v, b.u, b.v].map((n) => n.toFixed(4)).join()
    if (way && way.key === key) return way.pts
    const dx = b.u - a.u
    const dy = b.v - a.v
    const len = Math.hypot(dx, dy) || 1
    const r = GM.random(Math.round(b.u * 9999))
    const bend = (r() - 0.5) * 0.28
    const wave = [(r() - 0.5) * 0.07, (r() - 0.5) * 0.05]
    const pts = []
    const n = Math.max(12, Math.round(len * 260))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const off = (Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * 3) * wave[0] + Math.sin(t * Math.PI * 6) * wave[1] * 0.6) * len
      pts.push({ u: a.u + dx * t - (dy / len) * off, v: a.v + dy * t + (dx / len) * off })
    }
    way = { key, pts }
    return pts
  }

  // Where you walked before the map opened.
  const trails = {}
  for (const g of Object.values(GM.games)) {
    const r = GM.random(g.id === 'g2' ? 21 : 5)
    let { u, v, layer } = g.people[g.you]
    let a = g.id === 'g2' ? 2.5 : 2.2
    const pts = []
    for (let i = 0; i < 46; i++) { pts.push({ u, v }); a += (r() - 0.5) * 0.9; u += Math.cos(a) * 0.0034; v += Math.sin(a) * 0.0034 }
    trails[g.id] = { layer, pts }
  }
  GM.clearTrail = () => { trails[S.game].pts = []; GM.set({}) }

  // ---------- places you haven't been to ----------
  // Seen: around people, along your walk, and at what you found near your base.
  const seen = { at: '', list: [] }
  const seenOn = (layer) => {
    const g = GM.game()
    const at = [S.version, g.id, layer].join()
    if (seen.at === at) return seen.list
    const here = (p) => p.layer === layer
    const home = (p) => Math.hypot(p.u - g.start.u, p.v - g.start.v) < 0.16
    const list = g.order.map((id) => g.people[id]).filter(here)
    if (!S.forgot[g.id]) list.push(...(trails[g.id].layer === layer ? trails[g.id].pts : []), ...g.pins.filter((p) => here(p) && g.found.has(p.id) && home(p)))
    return Object.assign(seen, { at, list }).list
  }
  const sight = (layer) => S.cfg.fogDistance / GM.game().layers.find((l) => l.id === layer).meters
  // What the game put there stays a surprise. Your own pins, and what you found or track, always show.
  GM.known = (p) => {
    const g = GM.game()
    const t = S.track[g.id]
    if (!S.cfg.fog || p.mine || g.found.has(p.id) || (t && t.type === 'pin' && t.id === p.id)) return true
    const r = sight(p.layer)
    return seenOn(p.layer).some((s) => Math.hypot(s.u - p.u, s.v - p.v) < r)
  }
  const clouds = document.createElement('canvas')
  clouds.width = clouds.height = 512
  clouds.className = 'fog'
  GM.clouds = (layer) => {
    const x = clouds.getContext('2d')
    x.globalCompositeOperation = 'source-over'
    x.clearRect(0, 0, 512, 512)
    x.fillStyle = GM.game().background
    x.globalAlpha = 0.9
    x.fillRect(0, 0, 512, 512)
    x.globalAlpha = 1
    x.globalCompositeOperation = 'destination-out'
    const r = sight(layer) * 512
    for (const p of seenOn(layer)) {
      const gr = x.createRadialGradient(p.u * 512, p.v * 512, r * 0.55, p.u * 512, p.v * 512, r)
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
      x.fillStyle = gr
      x.beginPath(); x.arc(p.u * 512, p.v * 512, r, 0, TAU); x.fill()
    }
    return clouds
  }

  // ---------- people close together ----------
  // Points within reach of the same one become a group, from `least` on. The densest place goes first.
  // was: the groups of a moment ago. Those hold together a little longer, so nothing flickers while
  // people walk about.
  GM.gather = (points, reach, least, was = []) => {
    const rest = new Set(points)
    const before = new Map(was.flatMap((c) => c.ids.map((id) => [id, c.key])))
    const groups = []
    while (rest.size >= least) {
      let best = []
      for (const a of rest) {
        const held = before.get(a.id)
        const around = [...rest].filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < (held && before.get(b.id) === held ? reach * 1.35 : reach))
        if (around.length > best.length) best = around
      }
      if (best.length < least) break
      for (const q of best) rest.delete(q)
      const ids = best.map((q) => q.id)
      const mean = (i) => best.reduce((sum, q) => sum + q[i], 0) / best.length
      groups.push(Object.assign([mean(0), mean(1), 1, 0], { ids, key: ids.find((id) => was.some((c) => c.key === id)) || ids[0] }))
    }
    return { groups, rest: [...rest] }
  }

  // ---------- the view ----------
  class MapView {
    constructor(host, over) {
      this.host = host
      this.over = over
      this.views = {}
      this.plane = document.createElement('div')
      this.plane.className = 'plane'
      this.space = document.createElement('div')
      this.space.className = 'space'
      this.space.appendChild(this.plane)
      this.canvas = document.createElement('canvas')
      host.append(this.space, this.canvas)
      this.ctx = this.canvas.getContext('2d')
      this.t = 0
      this.b = 0
      this.u = 0.5
      this.v = 0.5
      this.k = 1500
      this.pointer = null
      this.icons = []
      this.spots = {}
      this.groups = { singles: [], crowds: [], edges: [], sign: '' }
      this.redraw = () => this.request()
      this.ro = new ResizeObserver(() => this.resize())
      this.ro.observe(host)
      this.resize()
      this.bind()
      this.sync(true)
      document.fonts.ready.then(() => { this.names = null; this.request() })
    }
    destroy() { this.ro.disconnect(); this.dead = true; this.save() }
    save() { if (this.gameId) this.views[this.gameId] = GM.viewMemory[this.gameId] = { u: this.u, v: this.v, k: this.kt || this.k, w: this.w } }

    resize() {
      const w = this.host.clientWidth
      const h = this.host.clientHeight
      if (!w || !h) return
      // A taller screen shows the same area larger. A panel beside the map leaves the land where it is.
      const ratio = this.h ? h / this.h : 1
      let mid = w / 2
      for (let e = this.host; e; e = e.offsetParent) mid += e.offsetLeft
      if (this.gameId && ratio === 1 && !S.follow) this.pan(this.mid - mid, 0)
      this.mid = mid
      this.w = w
      this.h = h
      this.dpr = Math.max(1, window.devicePixelRatio || 1)
      this.canvas.width = Math.round(w * this.dpr)
      this.canvas.height = Math.round(h * this.dpr)
      this.canvas.style.width = w + 'px'
      this.canvas.style.height = h + 'px'
      this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 10
      this.names = null
      this.min = Math.min(w, h) * 0.8
      this.max = 13500
      this.P = Math.max(w, h) * 1.05
      if (this.gameId && ratio !== 1) { this.k = clamp(this.k * ratio, this.min, this.max); this.kt = null }
      this.avoid = null
      this.stale = true
      this.request()
    }

    // Pick up whatever changed in the state.
    sync(first) {
      const g = GM.game()
      const layer = GM.layer()
      if (this.gameId !== g.id) {
        this.save()
        this.gameId = g.id
        this.layerId = null
        const m = GM.viewMemory[g.id]
        const fit = Math.min(this.w, this.h * 1.5)
        if (m) { this.u = m.u; this.v = m.v; this.k = m.k * (m.w ? Math.min(this.w, this.h * 1.5) / fit : 1) }
        else { this.u = g.start.u; this.v = g.start.v; this.k = fit * g.start.zoom * 0.72 }
        this.k = clamp(this.k, this.min, this.max)
        this.kt = null
        this.fly = null
      }
      if (this.layerId !== layer) {
        this.layerId = layer
        this.drawn = null
        const l = g.layers.find((x) => x.id === layer)
        this.layer = l
        this.plane.textContent = ''
        const add = (src, cls) => { const i = new Image(); i.src = src; i.className = cls || ''; i.alt = ''; i.draggable = false; i.decoding = 'async'; this.plane.appendChild(i); return i }
        const under = l.over && g.layers.find((x) => x.id === l.over)
        if (under) add(under.small, 'under')
        for (let i = 3; i > 0; i--) add(under ? under.small : l.small, 'slab').style.transform = `translateZ(${-i * 5}px)`
        add(l.small)
        add(l.full)
      }
      const c = S.cfg
      if (S.follow && !this.drag) { const y = GM.me(); if (y.layer === layer) { this.u = y.u; this.v = y.v } }
      const tilt = S.tilt ? 0.86 : 0
      // Lying flat, the map faces north, or the way the game's own map does.
      const up = g.id === 'g2' && c.north === 'game' ? -Math.PI / 2 : 0
      if (this.up !== up) { if (!S.tilt) this.b = up; this.up = up }
      if (this.tiltTo !== tilt) { this.tiltTo = tilt; this.tiltFrom = this.t; this.tiltT0 = performance.now(); if (!tilt) { this.bearFrom = this.b } }
      this.space.classList.toggle('tilted', S.tilt)
      this.plane.style.opacity = 1 - c.seeThrough
      this.host.style.setProperty('--ground', c.seeThrough ? `color-mix(in srgb, ${g.background} ${Math.round((1 - c.seeThrough) * 100)}%, transparent)` : g.background)
      // Somebody's countdown is no reason to lay out thousands of pins again.
      if (this.version !== S.version) { this.version = S.version; this.fog(); this.stale = true }
      this.avoid = null
      this.request()
    }

    fog() {
      if (!S.cfg.fog) return clouds.remove()
      GM.clouds(this.layerId)
      if (clouds.parentNode !== this.plane) this.plane.appendChild(clouds)
    }

    trail() { const t = trails[this.gameId]; return t.layer === this.layerId ? t.pts : [] }

    // ---------- geometry ----------
    project(u, v) {
      let x = (u - this.u) * this.k
      let y = (v - this.v) * this.k
      if (this.b) { const c = Math.cos(this.b); const s = Math.sin(this.b); [x, y] = [x * c - y * s, x * s + y * c] }
      if (this.t) { const z = y * Math.sin(this.t); const f = this.P / Math.max(80, this.P - z); return [this.w / 2 + x * f, this.h / 2 + y * Math.cos(this.t) * f, f] }
      return [this.w / 2 + x, this.h / 2 + y, 1]
    }
    unproject(X, Y) {
      let x = X - this.w / 2
      let y = Y - this.h / 2
      if (this.t) { const s = Math.sin(this.t); y = (y * this.P) / (this.P * Math.cos(this.t) + y * s); x = (x * (this.P - y * s)) / this.P }
      if (this.b) { const c = Math.cos(-this.b); const s = Math.sin(-this.b); [x, y] = [x * c - y * s, x * s + y * c] }
      return { u: this.u + x / this.k, v: this.v + y / this.k }
    }
    local(e) { const r = this.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }

    // ---------- moving the view ----------
    flyTo(p, k, ms = 420) {
      if (S.follow && p !== GM.me()) GM.set({ follow: false })
      const to = { u: p.u, v: p.v, k: clamp(k || this.kt || this.k, this.min, this.max) }
      this.kt = null
      this.glide = null
      if (calm() || !ms) { Object.assign(this, to); return this.request() }
      this.fly = { from: { u: this.u, v: this.v, k: this.k }, to, t0: performance.now(), ms }
      this.request()
    }
    fit() { const g = GM.game(); this.flyTo(this.layer.deep ? { u: 0.45, v: 0.5 } : g.id === 'g2' ? { u: 0.49, v: 0.5 } : { u: 0.5, v: 0.5 }, Math.min(this.w, this.h) * (this.layer.deep ? 1.2 : 1.02)) }
    // Bring something into view without changing more than needed.
    reveal(p) {
      const [x, y] = this.project(p.u, p.v)
      const m = 90 * this.rem
      if (x > m && x < this.w - m && y > m && y < this.h - m * 1.3) return
      this.flyTo(p, null)
    }
    frame(list, closest = this.w * 3.4) {
      const us = list.map((p) => p.u)
      const vs = list.map((p) => p.v)
      const du = Math.max(...us) - Math.min(...us)
      const dv = Math.max(...vs) - Math.min(...vs)
      const k = Math.min((this.w * 0.5) / Math.max(du, 0.001), (this.h * 0.42) / Math.max(dv, 0.001), closest)
      this.flyTo({ u: (Math.max(...us) + Math.min(...us)) / 2, v: (Math.max(...vs) + Math.min(...vs)) / 2 }, Math.max(k, this.min))
    }
    zoom(f, X = this.w / 2, Y = this.h / 2, smooth = true) {
      this.fly = null
      this.kt = clamp((this.kt || this.k) * f, this.min, this.max)
      if (S.follow) { X = this.w / 2; Y = this.h / 2 }
      this.anchor = [X, Y]
      if (!smooth || calm()) { this.step(this.kt); this.kt = null }
      this.request()
    }
    step(k) {
      const [X, Y] = this.anchor
      const a = this.unproject(X, Y)
      this.k = k
      const b = this.unproject(X, Y)
      this.u += a.u - b.u
      this.v += a.v - b.v
      this.keep()
    }
    keep() { this.u = clamp(this.u, -0.02, 1.02); this.v = clamp(this.v, -0.02, 1.02) }
    pan(dx, dy) {
      const a = this.unproject(this.w / 2, this.h / 2)
      const b = this.unproject(this.w / 2 - dx, this.h / 2 - dy)
      this.u += b.u - a.u
      this.v += b.v - a.v
      this.keep()
      this.request()
    }

    // ---------- pointer ----------
    bind() {
      const h = this.host
      const touches = new Map()
      const wheel = (e) => { e.preventDefault(); const [x, y] = this.local(e); this.zoom(Math.exp(-clamp(e.deltaY, -240, 240) * 0.0021), x, y) }
      const down = (e) => {
        if (e.button > 2) return
        h.setPointerCapture(e.pointerId)
        const [x, y] = this.local(e)
        touches.set(e.pointerId, [x, y])
        this.glide = null
        this.fly = null
        this.kt = null
        this.drag = { x, y, x0: x, y0: y, t: performance.now(), button: e.button, moved: false, vx: 0, vy: 0 }
        clearTimeout(this.hold)
        if (e.pointerType !== 'mouse') this.hold = setTimeout(() => { if (this.drag && !this.drag.moved) { this.drag.held = true; this.openSpot(x, y) } }, 520)
      }
      h.addEventListener('wheel', wheel, { passive: false })
      h.addEventListener('pointerdown', down)
      // People and creatures lie on top. The map still zooms under them, and creatures don't stop a drag.
      this.over.addEventListener('wheel', (e) => { if (!e.target.closest('[data-card]')) wheel(e) }, { passive: false })
      this.over.addEventListener('pointerdown', (e) => { if (e.target.closest('.near')) down(e) })
      h.addEventListener('pointermove', (e) => {
        const [x, y] = this.local(e)
        this.pointer = [x, y]
        const d = this.drag
        if (!d) return this.hoverAt(x, y)
        if (touches.size === 2) {
          const other = [...touches].find(([id]) => id !== e.pointerId)[1]
          const was = touches.get(e.pointerId)
          const f = Math.hypot(x - other[0], y - other[1]) / Math.max(20, Math.hypot(was[0] - other[0], was[1] - other[1]))
          touches.set(e.pointerId, [x, y])
          d.moved = true
          return this.zoom(f, (x + other[0]) / 2, (y + other[1]) / 2, false)
        }
        touches.set(e.pointerId, [x, y])
        if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 5) return
        if (!d.moved) { d.moved = true; h.classList.add('panning'); if (S.follow) GM.set({ follow: false }); if (S.hover) GM.set({ hover: null }) }
        const dx = x - d.x
        const dy = y - d.y
        if (d.button === 2 && S.tilt) { this.b -= dx * 0.005; this.t = clamp(this.t - dy * 0.003, 0.35, 1.1); this.tiltTo = this.t; this.request(); GM.compass && GM.compass(this.b) }
        else this.pan(dx, dy)
        const now = performance.now()
        const dt = Math.max(8, now - d.t)
        d.vx = d.vx * 0.6 + (dx / dt) * 0.4
        d.vy = d.vy * 0.6 + (dy / dt) * 0.4
        d.t = now
        d.x = x
        d.y = y
      })
      const up = (e) => {
        touches.delete(e.pointerId)
        clearTimeout(this.hold)
        const d = this.drag
        this.drag = null
        h.classList.remove('panning')
        if (!d || d.held || e.type === 'pointercancel') return
        if (d.moved) {
          if (d.button !== 2 && performance.now() - d.t < 60 && Math.hypot(d.vx, d.vy) > 0.25 && !calm()) { this.glide = { vx: d.vx, vy: d.vy, t: performance.now() }; this.request() }
          return
        }
        this.click(d.x0, d.y0, d.button === 2)
      }
      h.addEventListener('pointerup', up)
      h.addEventListener('pointercancel', up)
      h.addEventListener('pointerleave', () => { this.pointer = null; if (S.hover) GM.set({ hover: null }) })
    }
    hoverAt(x, y) {
      const hit = this.hit(x, y)
      const id = hit ? hit.id : null
      this.host.style.cursor = S.pick ? 'crosshair' : hit ? 'pointer' : ''
      if ((S.hover && S.hover.id) !== id) GM.set({ hover: hit ? { id, name: hit.name } : null })
    }
    hit(x, y) {
      let best = null
      let bd = Infinity
      for (const i of this.icons) {
        const d = Math.hypot(i.x - x, i.y - y)
        if (d < Math.max(i.r + 3, 9) && d - i.r * 0.6 < bd) { bd = d - i.r * 0.6; best = i.pin }
      }
      return best
    }
    // What the pointer, or the middle of the map, is on.
    under() {
      const [x, y] = this.pointer || [this.w / 2, this.h / 2]
      const pin = this.hit(x, y)
      return pin ? { type: 'pin', id: pin.id } : { type: 'spot', ...this.unproject(x, y), layer: this.layerId }
    }
    openSpot(x, y) { GM.set({ sel: { type: 'spot', ...this.unproject(x, y), layer: this.layerId }, pop: null }) }
    click(x, y, right) {
      const pin = this.hit(x, y)
      if (S.pick) {
        const place = pin ? GM.place({ type: 'pin', id: pin.id }) : GM.place({ type: 'spot', ...this.unproject(x, y), layer: this.layerId })
        const who = S.pick
        GM.set({ pick: null })
        return GM.moveSome(who, place)
      }
      if (S.pop) return GM.set({ pop: null })
      if (pin && !right) return GM.set({ sel: { type: 'pin', id: pin.id }, hover: null })
      if ((S.sel || S.list) && !right) return GM.set({ sel: null, list: null })
      this.openSpot(x, y)
    }

    // ---------- pins ----------
    radius(st) { return 10.6 * st.size * S.cfg.pinSize * this.rem }

    // Work out from which zoom each pin has room for its symbol. Below that it is a dot.
    prepare() {
      const g = GM.game()
      const t = S.track[this.gameId]
      const list = []
      const order = { large: 3, small: 1 }
      let n = 0
      for (const pin of g.pins) {
        // The tracked and the open pin always show, whatever the legend hides.
        const special = (t && t.type === 'pin' && t.id === pin.id) || (S.sel && S.sel.type === 'pin' && S.sel.id === pin.id)
        if (special ? pin.layer !== this.layerId : !GM.pinShown(pin)) continue
        const st = styleOf(g, pin)
        const cat = g.cat.get(pin.category)
        const found = g.found.has(pin.id)
        list.push({ pin, st, found, small: cat.size === 'small', color: st.color, rank: (found ? 0 : order[cat.size] || 2) + (pin.mine ? 4 : 0) + (special ? 9 : 0), r: this.radius(st), n: n++, special })
      }
      list.sort((a, b) => b.rank - a.rank || a.n - b.n)
      const room = S.cfg.tidy ? 0.98 : 0.3
      for (let i = 0; i < list.length; i++) {
        const a = list[i]
        let from = 0
        if (!a.special) for (let j = 0; j < i; j++) {
          const o = list[j]
          const du = a.pin.u - o.pin.u
          const dv = a.pin.v - o.pin.v
          const need = (a.r + o.r) * room
          const d2 = du * du + dv * dv
          if (need * need <= from * from * d2) continue
          const s = need / Math.sqrt(d2 || 1e-12)
          if (o.from < s) from = s
        }
        // The very common things, and what you found already, wait until you look closer.
        if (S.cfg.tidy && !a.special && !S.solo) {
          if (a.small) from = Math.max(from, this.w * 2.75)
          if (a.found) from = Math.max(from, this.w * 4)
        }
        a.from = from
      }
      this.list = list.reverse()
      this.stale = false
    }

    request() { if (!this.frameId && !this.dead) this.frameId = requestAnimationFrame((t) => { this.frameId = 0; this.frameAt(t) }) }

    frameAt() {
      const now = performance.now()
      let again = false
      if (this.fly) {
        const t = clamp((now - this.fly.t0) / this.fly.ms, 0, 1)
        const e = ease(t)
        const { from, to } = this.fly
        this.k = from.k * Math.pow(to.k / from.k, e)
        this.u = from.u + (to.u - from.u) * e
        this.v = from.v + (to.v - from.v) * e
        if (t < 1) again = true
        else this.fly = null
      }
      if (this.kt) {
        const k = this.k + (this.kt - this.k) * 0.34
        if (Math.abs(k / this.kt - 1) < 0.002) { this.step(this.kt); this.kt = null } else { this.step(k); again = true }
      }
      if (this.glide) {
        const dt = Math.min(32, now - this.glide.t)
        this.glide.t = now
        this.pan(this.glide.vx * dt, this.glide.vy * dt)
        const f = Math.pow(0.9935, dt)
        this.glide.vx *= f
        this.glide.vy *= f
        if (Math.hypot(this.glide.vx, this.glide.vy) < 0.02) this.glide = null
        else again = true
      }
      if (this.t !== this.tiltTo && this.tiltT0) {
        const t = calm() ? 1 : clamp((now - this.tiltT0) / 380, 0, 1)
        this.t = t >= 1 ? this.tiltTo : this.tiltFrom + (this.tiltTo - this.tiltFrom) * ease(t)
        if (!this.tiltTo) this.b = t >= 1 ? this.up : this.up + (this.bearFrom - this.up) * (1 - ease(t))
        if (t < 1) again = true
      }
      for (const p of Object.values(GM.game().people)) {
        if (p.hop) { if (now - p.hop.t0 > 460 || calm()) p.hop = null; else again = true }
        if (!p.walk) continue
        const { from, to, t0, ms } = p.walk
        const t = clamp((now - t0) / ms, 0, 1)
        p.u = from.u + (to.u - from.u) * t
        p.v = from.v + (to.v - from.v) * t
        if (t < 1) again = true
      }
      this.paint(now)
      if (again) this.request()
    }

    nice() {
      const imp = S.cfg.units !== 'metric'
      const unit = imp ? 0.3048 : 1
      const steps = imp ? [10, 25, 50, 100, 250, 500, 1000, 2500, 5280] : [5, 10, 25, 50, 100, 250, 500, 1000, 2000]
      const perPx = this.layer.meters / this.k
      const want = 62 * this.rem
      const n = steps.find((s) => (s * unit) / perPx >= want) || steps[steps.length - 1]
      return { px: (n * unit) / perPx, text: imp ? (n === 5280 ? '1 mi' : n.toLocaleString('en-US') + ' ft') : n >= 1000 ? n / 1000 + ' km' : n + ' m' }
    }

    paint(now) {
      if (!this.w) return
      if (this.stale) this.prepare()
      const x = this.ctx
      const { w, h, k } = this
      this.plane.style.transform = `translate(${w / 2}px, ${h / 2}px) rotateX(${this.t}rad) rotateZ(${this.b}rad) scale(${k / BASE}) translate(${-this.u * BASE}px, ${-this.v * BASE}px)`
      this.space.style.perspective = this.P + 'px'
      x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      x.clearRect(0, 0, w, h)
      const g = GM.game()
      const flat = this.t < 0.02
      const scale = this.nice()

      // Faint grid, lined up with the scale in the frame.
      if (flat) {
        x.strokeStyle = this.gameId === 'g2' ? 'rgba(240,245,230,.075)' : 'rgba(240,245,255,.1)'
        x.lineWidth = 1
        x.beginPath()
        const [x0, y0] = this.project(0, 0)
        const s = scale.px * 2
        for (let a = x0 - Math.floor(x0 / s) * s; a < w; a += s) { const r = Math.round(a) + 0.5; x.moveTo(r, 0); x.lineTo(r, h) }
        for (let a = y0 - Math.floor(y0 / s) * s; a < h; a += s) { const r = Math.round(a) + 0.5; x.moveTo(0, r); x.lineTo(w, r) }
        x.stroke()
      }

      const live = GM.live()
      const you = GM.me()
      this.places(now)
      if (live && S.cfg.trail && you.layer === this.layerId) this.paintTrail(x)
      if (live && S.cfg.route) this.paintRoute(x)
      this.paintPins(x, now)
      if (live) this.paintMoves(x)
      if (flat) this.paintFrame(x, scale)
      this.pinDown(now)
    }

    line(x, pts) { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))) }

    paintTrail(x) {
      const pts = this.trail().map((p) => this.project(p.u, p.v))
      x.fillStyle = GM.me().color
      let last = null
      for (let i = 2; i < pts.length; i++) {
        const p = pts[i]
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 8 * this.rem) continue
        last = p
        x.globalAlpha = 0.95 * (1 - i / pts.length)
        x.beginPath(); x.arc(p[0], p[1], 2.1 * this.rem, 0, TAU); x.fill()
      }
      x.globalAlpha = 1
    }

    route() {
      const to = GM.tracked()
      const you = GM.me()
      return to && to.layer === you.layer && you.layer === this.layerId ? GM.routeBetween(you, to) : null
    }
    paintRoute(x) {
      const pts = this.route()
      if (!pts) return
      const p = pts.map((q) => this.project(q.u, q.v))
      x.lineJoin = x.lineCap = 'round'
      this.line(x, p); x.strokeStyle = 'rgba(40,4,24,.55)'; x.lineWidth = 7.4 * this.rem; x.stroke()
      x.strokeStyle = '#fff'; x.lineWidth = 5.4 * this.rem; x.stroke()
      x.strokeStyle = '#e30f76'; x.lineWidth = 3 * this.rem; x.stroke()
    }

    // Who is on the way, and where to, in that person's colour.
    paintMoves(x) {
      const g = GM.game()
      const drawn = new Set()
      for (const [id, m] of Object.entries(S.moves)) {
        if (m.state !== 'asked' && m.state !== 'countdown' && m.state !== 'walking') continue
        const p = g.people[id]
        const to = m.dest.me ? GM.me() : m.dest
        if (p.layer !== this.layerId || to.layer !== this.layerId) continue
        const a = this.spots[id] || this.project(p.u, p.v)
        const b = m.dest.me ? this.spots[GM.me().id] : this.project(to.u, to.v)
        // One line for people who start from the same piece.
        const line = [a[0], a[1], b[0], b[1]].map(Math.round).join()
        if (drawn.has(line)) continue
        drawn.add(line)
        this.arc(x, a, b, p.color, m.state === 'walking')
      }
      const r = S.incoming
      if (r && r.to.layer === this.layerId && GM.me().layer === this.layerId && this.spots[r.from]) this.arc(x, this.spots[GM.me().id], this.spots[r.from], g.people[r.from].color)
      const d = S.drag
      if (d && d.drop) this.paintDrop(x, g.people[d.ids[0]], d.drop)
    }
    // While you drag somebody: from where they are to where they would go.
    paintDrop(x, p, drop) {
      const who = drop.me ? GM.me() : drop.person
      const icon = drop.pin && this.icons.find((i) => i.pin === drop.pin)
      const to = who ? this.spots[who.id] : icon ? [icon.x, icon.y] : this.project(drop.u, drop.v)
      if (!to) return
      if (this.spots[p.id]) this.arc(x, this.spots[p.id], to, p.color)
      const r = (who ? 27 : icon ? icon.r / this.rem + 9 : 13) * this.rem
      x.beginPath(); x.arc(to[0], to[1], r, 0, TAU)
      x.strokeStyle = 'rgba(8,14,11,.6)'; x.lineWidth = 8 * this.rem; x.stroke()
      x.strokeStyle = '#fff'; x.lineWidth = 6 * this.rem; x.stroke()
      x.strokeStyle = p.color; x.lineWidth = 3.4 * this.rem; x.stroke()
    }
    arc(x, a, b, color, straight) {
      const mx = (a[0] + b[0]) / 2
      const my = (a[1] + b[1]) / 2
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      x.beginPath(); x.moveTo(a[0], a[1])
      if (straight) x.lineTo(b[0], b[1])
      else x.quadraticCurveTo(mx, my - d * 0.22, b[0], b[1])
      x.lineCap = 'round'
      x.setLineDash([])
      x.strokeStyle = 'rgba(8,14,11,.5)'; x.lineWidth = 7 * this.rem; x.setLineDash([0.1, 11 * this.rem]); x.stroke()
      x.strokeStyle = color; x.lineWidth = 4.6 * this.rem; x.stroke()
      x.setLineDash([])
    }

    paintPins(x, now) {
      const { w, h, k, dpr } = this
      const icons = []
      const g = GM.game()
      const rem = this.rem
      const dotR = clamp(1.5 + (k / this.w) * 0.55, 2, 3.4) * rem * Math.sqrt(S.cfg.pinSize)
      // Dots first: everything that has no room for a symbol yet.
      for (const i of this.list) {
        if (k >= i.from) continue
        const [px, py] = this.project(i.pin.u, i.pin.v)
        if (px < -6 || py < -6 || px > w + 6 || py > h + 6) continue
        if (i.found) {
          // Done: a small quiet tick. The very common things only get one close by.
          if (i.small && k < this.w * 2) continue
          this.tick(x, px, py, rem * 0.7)
          icons.push({ pin: i.pin, x: px, y: py, r: 4 * rem })
          continue
        }
        x.fillStyle = 'rgba(8,14,11,.72)'
        x.beginPath(); x.arc(px, py, dotR + 1.1, 0, TAU); x.fill()
        x.fillStyle = i.color
        x.beginPath(); x.arc(px, py, dotR, 0, TAU); x.fill()
        icons.push({ pin: i.pin, x: px, y: py, r: dotR })
      }
      const names = []
      const sel = S.sel && S.sel.type === 'pin' ? S.sel.id : null
      const tr = S.track[this.gameId]
      for (const i of this.list) {
        if (k < i.from) continue
        const [px, py, f] = this.project(i.pin.u, i.pin.v)
        if (px < -40 || py < -40 || px > w + 40 || py > h + 60) continue
        const isTracked = tr && tr.type === 'pin' && tr.id === i.pin.id
        const big = i.pin.id === sel || isTracked ? S.cfg.openPinSize : S.hover && S.hover.id === i.pin.id ? 1.14 : 1
        const r = i.r * big * (this.t ? clamp(f, 0.75, 1.3) : 1)
        const sp = sprite(i.st, r, dpr, this.redraw)
        if (i.found && i.pin.id !== sel) x.globalAlpha = 0.5
        if (isTracked) { x.beginPath(); x.arc(px, py - sp.lift, r + 7 * rem, 0, TAU); x.fillStyle = '#e30f76'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke() }
        x.drawImage(sp.c, px - sp.w / 2, py - sp.lift - sp.h / 2, sp.w, sp.h)
        x.globalAlpha = 1
        if (i.found) this.tick(x, px + r * 0.8, py - sp.lift + r * 0.72, rem)
        if (S.timers[i.pin.id]) this.badge(x, px + r * 0.95, py - sp.lift - r * 0.9, S.timers[i.pin.id] + ' min', rem)
        icons.push({ pin: i.pin, x: px, y: py - sp.lift, r })
        if (S.cfg.pinNames && !i.found && i.pin.name) names.push([i, px, py - sp.lift + r + 4 + (sp.lift ? r * 0.8 : 0)])
      }
      this.icons = icons
      if (S.cfg.pinNames) this.paintNames(x, names)
    }
    tick(x, px, py, rem) {
      x.beginPath(); x.arc(px, py, 5.6 * rem, 0, TAU); x.fillStyle = '#f7f9f4'; x.fill()
      x.strokeStyle = '#1c2a23'; x.lineWidth = 1.7 * rem; x.lineCap = x.lineJoin = 'round'
      x.beginPath(); x.moveTo(px - 2.5 * rem, py); x.lineTo(px - 0.6 * rem, py + 2 * rem); x.lineTo(px + 2.6 * rem, py - 2 * rem); x.stroke()
    }
    badge(x, px, py, text, rem) {
      x.font = `650 ${12 * rem}px Commissioner, sans-serif`
      const tw = x.measureText(text).width + 8 * rem
      x.fillStyle = '#16231d'; x.beginPath(); x.roundRect(px - 4, py - 8 * rem, tw, 16 * rem, 8 * rem); x.fill()
      x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(text, px, py + 0.5)
    }
    paintNames(x, names) {
      const close = this.k / this.w
      if (close < 2.3) return
      // People stand on top, with their names.
      const taken = GM.live() ? [...this.held] : []
      const size = 13 * this.rem
      x.font = `600 ${size}px Commissioner, sans-serif`
      x.textAlign = 'center'
      x.textBaseline = 'top'
      x.lineJoin = 'round'
      const icons = this.icons
      for (let n = names.length - 1; n >= 0; n--) {
        const [i, px, py] = names[n]
        if (i.rank < 2 && close < 5) continue
        if (i.rank < 3 && close < 3.2 && !i.pin.mine) continue
        const text = i.pin.name.replace(/^Ranger Outpost: /, '')
        const tw = x.measureText(text).width
        const box = [px - tw / 2 - 4, py - 2, px + tw / 2 + 4, py + size + 3]
        if (taken.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue
        if (icons.some((c) => c.pin !== i.pin && c.r > 6 && c.x + c.r > box[0] && c.x - c.r < box[2] && c.y + c.r > box[1] && c.y - c.r < box[3])) continue
        taken.push(box)
        x.strokeStyle = 'rgba(8,14,11,.82)'; x.lineWidth = 3.6 * this.rem; x.strokeText(text, px, py)
        x.fillStyle = '#fff'; x.fillText(text, px, py)
      }
    }

    // The frame is the scale: each light or dark piece is as long as it says.
    paintFrame(x, scale) {
      const { w, h } = this
      const css = getComputedStyle(this.host)
      const ink = css.getPropertyValue('--frame-ink').trim() || '#16231d'
      const paper = css.getPropertyValue('--frame-paper').trim() || '#f4f6f1'
      const t = Math.round(5.6 * this.rem)
      const r = parseFloat(css.borderTopLeftRadius) || 0
      const s = scale.px
      const [x0, y0] = this.project(0, 0)
      x.save()
      x.beginPath()
      x.roundRect(0, 0, w, h, r)
      x.roundRect(t, t, w - t * 2, h - t * 2, Math.max(0, r - t))
      x.clip('evenodd')
      x.fillStyle = paper
      x.fillRect(0, 0, w, h)
      x.fillStyle = ink
      const i0 = Math.floor(-x0 / s)
      for (let i = i0; x0 + i * s < w; i++) if (i % 2 === 0) { x.fillRect(x0 + i * s, 0, s, t); x.fillRect(x0 + i * s, h - t, s, t) }
      const j0 = Math.floor(-y0 / s)
      for (let j = j0; y0 + j * s < h; j++) if (j % 2 === 0) { x.fillRect(0, y0 + j * s, t, s); x.fillRect(w - t, y0 + j * s, t, s) }
      x.restore()
      x.beginPath(); x.roundRect(t + 0.5, t + 0.5, w - t * 2 - 1, h - t * 2 - 1, Math.max(0, r - t)); x.strokeStyle = ink; x.lineWidth = 1; x.stroke()
      // Label the lowest whole dark piece on the left, where no panel covers it.
      let j = Math.floor((h - 26 * this.rem - y0) / s) - 1
      if (j % 2) j--
      const a = y0 + j * s
      const left = t + 5 * this.rem
      x.lineCap = 'butt'
      x.beginPath(); x.moveTo(t, a); x.lineTo(left + 6 * this.rem, a); x.moveTo(t, a + s); x.lineTo(left + 6 * this.rem, a + s)
      x.strokeStyle = 'rgba(8,14,11,.8)'; x.lineWidth = 3.6; x.stroke()
      x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.stroke()
      x.font = `650 ${13 * this.rem}px Commissioner, sans-serif`
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round'
      x.strokeStyle = 'rgba(8,14,11,.8)'; x.lineWidth = 3.6 * this.rem; x.strokeText(scale.text, left, a + s / 2)
      x.fillStyle = '#fff'; x.fillText(scale.text, left, a + s / 2)
    }

    // ---------- elements pinned to the map ----------
    at(p, now) {
      let { u, v } = p
      let lift = 0
      if (p.hop && now) {
        const t = clamp((now - p.hop.t0) / 440, 0, 1)
        if (p.hop.from.layer === p.layer) { const e = ease(t); u = p.hop.from.u + (u - p.hop.from.u) * e; v = p.hop.from.v + (v - p.hop.from.v) * e }
        lift = Math.sin(t * Math.PI)
      }
      const q = this.project(u, v)
      q[3] = lift
      return q
    }
    // Who stands alone, who is one of a crowd, and who is out of sight.
    places(now) {
      const g = GM.game()
      const R = this.rem
      const isSel = (sel, p) => !!sel && sel.type === 'person' && sel.id === p.id
      // You, who you track, who you opened and who is in your hand never disappear in a crowd.
      const apart = (p) => p.you || isSel(S.track[g.id], p) || isSel(S.sel, p) || (!!S.drag && S.drag.ids.includes(p.id))
      const seat = new Map(g.seats.map((id, i) => [id, i]))
      const list = g.order.map((id) => g.people[id]).filter((p) => p.layer === this.layerId && p.state !== 'loading' && !p.left)
        .sort((a, b) => apart(b) - apart(a) || (seat.get(a.id) ?? 99) - (seat.get(b.id) ?? 99))
        .map((p) => Object.assign(this.at(p, now), { id: p.id, ids: [p.id], name: GM.name(p), apart: apart(p) }))
      this.spots = Object.fromEntries(list.map((q) => [q.id, q]))

      const tabs = this.bounds().filter((a) => !(a.side === 'bottom' && S.list && S.list.at === 'tray'))
      const m = 8 * R
      const away = (q) => q[0] < m || q[1] < m || q[0] > this.w - m || q[1] > this.h - m || tabs.some((a) => q[0] > a.l && q[0] < a.r && q[1] > a.t && q[1] < a.b)
      const off = list.filter(away)
      const seen = list.filter((q) => !off.includes(q))
      const { groups: crowds, rest } = GM.gather(seen.filter((q) => !q.apart && !q[3]), 27 * R, 5, this.groups.crowds)
      for (const c of crowds) c.name = `${GM.name(g.people[c.ids[0]])} +${c.ids.length - 1}`
      const singles = seen.filter((q) => q.apart || q[3] || rest.includes(q))
      const pieces = [...singles.filter((q) => q.apart), ...crowds, ...singles.filter((q) => !q.apart)]
      this.spread(pieces, 38 * R)
      const edges = this.rim(off, tabs, pieces)
      this.nameSides([...pieces, ...edges], tabs)
      for (const c of crowds) for (const id of c.ids) this.spots[id] = c

      const sign = [singles.map((q) => q.id), ...[crowds, edges].map((x) => x.map((c) => c.key + c.ids.join()))].join('|')
      const changed = sign !== this.groups.sign
      const keyed = (x) => Object.fromEntries(x.map((q) => [q.key || q.id, q]))
      this.groups = { singles: singles.map((q) => q.id), crowds, edges, sign }
      this.pieces = { person: keyed(singles), crowd: keyed(crowds), edge: keyed(edges) }
      if (changed && GM.regroup) GM.regroup()
    }
    // Pieces that would cover each other are set down side by side.
    spread(list, need) {
      for (let n = 0; n < 14; n++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        if (a[3] || b[3]) continue
        let dx = b[0] - a[0]
        let dy = b[1] - a[1]
        let d = Math.hypot(dx, dy)
        if (d >= need) continue
        if (d < 0.5) { dx = 1; dy = 0.2; d = 1 }
        const push = (need - d) / 2 + 0.2
        a[0] -= (dx / d) * push; a[1] -= (dy / d) * push; b[0] += (dx / d) * push; b[1] += (dy / d) * push
      }
    }
    // Out of sight: a face on the frame, on the side where they are. Many of them share a few pieces, and
    // they make room for those inside, who stand where they really are.
    rim(off, tabs, inside) {
      const R = this.rem
      const m = 27 * R
      const r = 21 * R
      const mid = [this.w / 2, this.h / 2]
      const points = off.map((q) => {
        const d = [q[0] - mid[0] || 1, q[1] - mid[1] || 1]
        const f = [(mid[0] - m) / Math.abs(d[0]), (mid[1] - m) / Math.abs(d[1])]
        const along = f[0] < f[1] ? 1 : 0 // the direction in which it can slide along the frame
        const e = Object.assign([mid[0] + d[0] * f[1 - along], mid[1] + d[1] * f[1 - along], 1, 0], { id: q.id, ids: q.ids, apart: q.apart, along })
        // Where a tab reaches into the map, it stands before the tab.
        for (const a of [...tabs, ...tabs]) {
          if (e[0] <= a.l - r || e[0] >= a.r + r || e[1] <= a.t - r || e[1] >= a.b + r) continue
          if (a.side === 'top') e[1] = a.b + r
          else if (a.side === 'bottom') e[1] = a.t - r
          else if (a.side === 'left') e[0] = a.r + r
          else e[0] = a.l - r
        }
        return e
      })
      const few = points.length < 7
      let pieces = points
      for (let near = 42; !few && near < 400 && (near === 42 || pieces.length > 10); near *= 1.5) {
        const { groups, rest } = GM.gather(points.filter((e) => !e.apart), near * R, 2, this.groups.edges)
        for (const c of groups) c.along = points.find((e) => e.id === c.key).along
        pieces = [...points.filter((e) => e.apart), ...groups, ...rest]
      }
      for (const e of pieces) e.key = e.key || e.id
      const need = 35 * R
      for (let n = 0; n < 10; n++) {
        for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
          const [a, b] = [pieces[i], pieces[j]]
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) >= need) continue
          const x = a.along
          const push = ((need - Math.abs(b[x] - a[x])) / 2 + 0.2) * (b[x] < a[x] ? -1 : 1)
          a[x] -= push
          b[x] += push
        }
        for (const a of pieces) for (const b of inside) {
          const x = a.along
          const clear = Math.sqrt(Math.max(0, (39 * R) ** 2 - (a[1 - x] - b[1 - x]) ** 2))
          if (!b[3] && Math.abs(a[x] - b[x]) < clear) a[x] = b[x] + (a[x] < b[x] ? -clear : clear)
        }
      }
      for (const e of pieces) {
        e[0] = clamp(e[0], m, this.w - m)
        e[1] = clamp(e[1], m, this.h - m)
        e.turn = (Math.atan2(e[0] - mid[0], mid[1] - e[1]) * 180) / Math.PI
        e.inward = e.along ? (e[0] < mid[0] ? 'right' : 'left') : e[1] < mid[1] ? 'below' : 'above'
        e.name = few ? GM.name(GM.game().people[e.ids[0]]) : ''
      }
      return pieces
    }
    // A name goes where nobody stands: below, above or beside. Without room it waits for the pointer.
    nameSides(list, tabs) {
      const R = this.rem
      const hits = (a, b) => b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1]
      const taken = (this.held = list.map((a) => [a[0] - 20 * R, a[1] - 20 * R, a[0] + 20 * R, a[1] + 20 * R, a]))
      const walls = [[-1e4, -1e4, 7 * R, 1e4], [-1e4, -1e4, 1e4, 7 * R], [this.w - 7 * R, -1e4, 1e4, 1e4], [-1e4, this.h - 7 * R, 1e4, 1e4], ...tabs.map((a) => [a.l, a.t, a.r, a.b])]
      // Nor on the pin you track or have open.
      for (const p of [GM.tracked(), GM.place(S.sel)]) if (p && p.pin && p.layer === this.layerId) { const [x, y] = this.project(p.u, p.v); walls.push([x - 16 * R, y - 16 * R, x + 16 * R, y + 16 * R]) }
      for (const a of list) {
        const [x, y] = a
        const half = this.nameWidth(a.name) / 2 + 2 * R
        const side = {
          below: [x - half, y + 23 * R, x + half, y + 41 * R],
          above: [x - half, y - 41 * R, x + half, y - 23 * R],
          right: [x + 24 * R, y - 9 * R, x + 24 * R + half * 2, y + 9 * R],
          left: [x - 24 * R - half * 2, y - 9 * R, x - 24 * R, y + 9 * R],
        }
        const free = (s) => !taken.some((b) => b[4] !== a && hits(side[s], b)) && !walls.some((b) => hits(side[s], b))
        a.side = (a.name && (a.inward ? [a.inward] : Object.keys(side)).find(free)) || 'none'
        if (a.side !== 'none') taken.push(side[a.side])
      }
    }
    // A long name is cut off at this width, and whole on the card.
    nameWidth(name) {
      if (!this.names) this.names = {}
      if (!this.names[name]) { this.ctx.font = `660 ${14 * this.rem}px Commissioner, sans-serif`; this.names[name] = Math.min(150 * this.rem, this.ctx.measureText(name).width) }
      return this.names[name]
    }
    // Everybody in one crowd, as something that can be opened, or gone to.
    crowdSel(key) {
      const { ids } = this.groups.crowds.find((c) => c.key === key)
      const list = ids.map((id) => GM.game().people[id])
      const mean = (x) => list.reduce((sum, p) => sum + p[x], 0) / list.length
      return { type: 'crowd', ids, u: mean('u'), v: mean('v'), layer: this.layerId }
    }
    pinDown(now) {
      const g = GM.game()
      if (!this.pieces) return
      for (const el of this.over.querySelectorAll('[data-at]')) {
        const [kind, id] = el.dataset.at.split(':')
        let q = null
        if (this.pieces[kind]) {
          q = this.pieces[kind][id]
          if (q) { el.dataset.name = q.side; if (kind === 'edge') { el.dataset.inward = q.inward; el.style.setProperty('--turn', q.turn.toFixed(0) + 'deg') } }
        }
        else if (kind === 'area') { const a = g.areas[+id]; q = GM.known({ u: a[1], v: a[2], layer: this.layerId }) ? this.project(a[1], a[2]) : null }
        else if (kind === 'uv') { const [u, v] = id.split(','); q = this.project(+u, +v) }
        else if (kind === 'near') { const y = GM.me(); const c = g.near[+id]; q = y.layer === this.layerId ? this.project(y.u + c.du, y.v + c.dv) : null }
        else if (kind === 'hover' && S.hover) { const i = this.icons.find((c) => c.pin.id === S.hover.id); q = i && [i.x, i.y - i.r - 4] }
        if (!q || q[0] < -80 || q[1] < -80 || q[0] > this.w + 80 || q[1] > this.h + 80) { el.style.visibility = 'hidden'; continue }
        el.style.visibility = ''
        if (kind === 'area') el.classList.toggle('under', this.covered(q, el.offsetWidth / 2, el.offsetHeight / 2))
        const s = q[3] ? 1 + q[3] * 0.28 : 1
        el.style.transform = `translate(${q[0].toFixed(1)}px, ${(q[1] - (q[3] || 0) * 26 * this.rem).toFixed(1)}px) translate(-50%, ${el.dataset.foot ? '-100%' : '-50%'})${s > 1 ? ` scale(${s.toFixed(3)})` : ''}`
      }
      const zoomed = this.k / this.w
      this.over.classList.toggle('areas-off', zoomed > 4.6 || !S.cfg.areas)
      this.placeCard()
      if (GM.compass && this.t) GM.compass(this.b)
    }

    bounds() {
      if (this.avoid) return this.avoid
      const base = this.host.getBoundingClientRect()
      this.avoid = [...this.host.parentElement.querySelectorAll('[data-avoid]')].map((el) => { const r = el.getBoundingClientRect(); return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top, side: el.dataset.avoid } })
      return this.avoid
    }
    // Half a place name, cut off by a panel or the frame, reads as a mistake.
    covered([x, y], w, h) {
      const m = 10 * this.rem
      return x - w < m || x + w > this.w - m || y - h < m || y + h > this.h - m || this.bounds().some((a) => x - w < a.r && x + w > a.l && y - h < a.b && y + h > a.t)
    }
    // The card sits beside what it describes and never covers it, the tray or the title.
    placeCard() {
      const card = this.over.querySelector('[data-card]')
      if (!card) { this.side = null; return }
      const sel = S.sel
      let q
      // Somebody who isn't on this map, because they are still loading in, gets a card in the middle.
      if (sel.type === 'person') q = this.spots[sel.id] || [this.w / 2 - 210 * this.rem, this.h / 2]
      else if (sel.type === 'crowd') q = this.groups.crowds.find((c) => c.ids.some((id) => sel.ids.includes(id))) || this.project(sel.u, sel.v)
      else { const p = GM.place(sel); q = p && this.project(p.u, p.v); if (p && p.pin) { const i = this.icons.find((c) => c.pin === p.pin); if (i) q = [i.x, i.y] } }
      if (!q) { card.style.visibility = 'hidden'; return }
      const W = card.offsetWidth
      const rem = this.rem
      const gap = (sel.type === 'person' || sel.type === 'crowd' ? 36 : 30) * rem
      const m = 14 * rem
      const right = q[0] + gap + W < this.w - m
      const left = q[0] - gap - W > m
      if (!this.side || (this.side === 'right' && !right) || (this.side === 'left' && !left)) this.side = right ? 'right' : left ? 'left' : q[0] < this.w / 2 ? 'right' : 'left'
      let x = this.side === 'right' ? q[0] + gap : q[0] - gap - W
      x = clamp(x, m, this.w - W - m)
      let top = m
      let bottom = this.h - m
      for (const a of this.bounds()) {
        if (a.r < x - 6 || a.l > x + W + 6) continue
        if (a.side === 'top') top = Math.max(top, a.b + 8 * rem)
        if (a.side === 'bottom') bottom = Math.min(bottom, a.t - 8 * rem)
      }
      // With little room the picture gets smaller first, then the middle of the card scrolls.
      const room = Math.round(bottom - top) + 'px'
      if (card.style.getPropertyValue('--room') !== room) card.style.setProperty('--room', room)
      const H = card.offsetHeight
      const y = clamp(q[1] - H * 0.36, top, Math.max(top, bottom - H))
      card.style.visibility = ''
      card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      card.dataset.side = this.side
      card.style.setProperty('--notch', clamp(q[1] - y, 22 * rem, H - 22 * rem) + 'px')
      card.classList.toggle('far', q[1] < y - 4 || q[1] > y + H + 4 || q[0] < 0 || q[0] > this.w || (sel.type === 'person' && !this.spots[sel.id]))
    }
    // After opening a card, slide the map just enough to see both.
    settle() {
      const p = GM.place(S.sel)
      if (!p || p.layer !== this.layerId) return
      const [x, y] = this.project(p.u, p.v)
      const r = this.rem
      const b = this.bounds()
      const tray = b.find((a) => a.side === 'bottom')
      const low = tray ? tray.t - 34 * r : this.h - 40 * r
      let dx = 0
      let dy = 0
      if (x < 40 * r) dx = 60 * r - x
      if (x > this.w - 60 * r) dx = this.w - 90 * r - x
      if (y < 84 * r) dy = 110 * r - y
      if (y > low) dy = low - 10 * r - y
      if (!dx && !dy) return
      const c = this.unproject(this.w / 2 - dx, this.h / 2 - dy)
      this.flyTo(c, null, 260)
    }
  }
  GM.viewMemory = {}
  GM.MapView = MapView
})()
