// While playing: the mini-map, what you track, danger, friends and their requests.
// Also the screen where the map and mini-map are put in their place.
;(() => {
  const { html, useEffect, useLayoutEffect, useRef, useState } = window.htmPreact
  const S = GM.S
  const { Icon, Token, Many, Faces, Name, Ring, Mark, Help, Kbd, Slider, Seg, Switch } = GM.UI
  const TAU = Math.PI * 2
  const aroundYou = () => GM.others().filter((p) => p.layer === GM.me().layer && p.state !== 'loading' && !p.left)
  const isTracked = (p) => GM.sameSel(S.track[S.game], { type: 'person', id: p.id })

  // ---------- mini-map ----------
  const full = new Map()
  const mapImage = (src, again) => {
    let e = full.get(src)
    if (!e) { e = new Image(); e.src = src; full.set(src, e) }
    if (!e.complete || !e.naturalWidth) e.addEventListener('load', again, { once: true })
    return e
  }

  // The people on it are drawn apart from the map below them: they move about, it doesn't.
  // With many, those close together become one piece with their number, also on the rim.
  const MiniPeople = ({ spot, rim, at }) => {
    GM.useLive()
    const rem = GM.rem
    const { people } = GM.game()
    const points = aroundYou().map((p) => Object.assign(spot(p), { id: p.id, ids: [p.id] }))
    const apart = (q) => !GM.hasList() || isTracked(people[q.id])
    const pieces = points.filter(apart)
    for (const far of [false, true]) {
      const { groups, rest } = GM.gather(points.filter((q) => !apart(q) && q[2] === far), (far ? 36 : 23) * rem, 2)
      pieces.push(...rest, ...groups.map((c) => Object.assign(far ? rim(c) : [c[0], c[1], false], { id: c.key, ids: c.ids })))
    }
    return pieces.map((q) => {
      // Your own arrow in the middle stays clear.
      const out = Math.max(1, (25 * rem) / (Math.hypot(q[0], q[1]) || 1))
      const list = q.ids.map((id) => people[id])
      return html`<span key=${q.id} class=${q[2] ? 'mini-tok edge' : 'mini-tok'} style=${at([q[0] * out, q[1] * out])}>${list.length > 1 ? html`<${Many} people=${list} size=${2.5}><${Help} people=${list} /><//>` : html`<${Token} p=${list[0]} size=${q[2] ? 2.1 : 2.5}><${Help} people=${list} /><//>`}</span>`
    })
  }

  GM.MiniMap = ({ children }) => {
    const ref = useRef()
    const [, bump] = useState(0)
    const g = GM.game()
    const c = S.cfg
    const rem = GM.rem
    const y = GM.me()
    const D = Math.round(240 * c.miniSize * rem)
    const R = D / 2
    const round = c.miniShape === 'round'
    const turn = c.miniRotate ? (-y.heading * Math.PI) / 180 : 0
    const layer = g.layers.find((l) => l.id === y.layer)
    const k = (layer.meters / 1.18) * rem * S.miniZoom
    const inner = R - 11 * rem
    const rel = (p) => {
      const x = (p.u - y.u) * k
      const z = (p.v - y.v) * k
      return [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]
    }
    const clampTo = ([x, z], pad) => {
      const lim = inner - pad
      if (round) { const d = Math.hypot(x, z); return d > lim ? [(x / d) * lim, (z / d) * lim, true] : [x, z, false] }
      const m = Math.max(Math.abs(x), Math.abs(z))
      return m > lim ? [(x / m) * lim, (z / m) * lim, true] : [x, z, false]
    }

    useLayoutEffect(() => {
      const again = () => bump((n) => n + 1)
      const dpr = Math.max(1, window.devicePixelRatio || 1)
      const cv = ref.current
      cv.width = cv.height = D * dpr
      const x = cv.getContext('2d')
      const css = getComputedStyle(cv)
      const ink = css.getPropertyValue('--frame-ink').trim()
      const paper = css.getPropertyValue('--paper').trim()
      const pale = css.getPropertyValue('--frame-paper').trim()
      x.scale(dpr, dpr)
      x.translate(R, R)
      const path = (r) => { x.beginPath(); if (round) x.arc(0, 0, r, 0, TAU); else x.roundRect(-r, -r, r * 2, r * 2, Math.max(2, r * 0.16)) }
      // frame
      path(R - 1); x.fillStyle = paper; x.fill()
      x.save()
      path(R - 4.5 * rem); x.clip()
      x.fillStyle = pale; x.fillRect(-R, -R, D, D)
      x.fillStyle = ink
      const n = 24
      for (let i = 0; i < n; i += 2) { const a = turn + ((i - 0.5) / n) * TAU; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R * 1.5, a - Math.PI / 2, a - Math.PI / 2 + TAU / n); x.closePath(); x.fill() }
      x.restore()
      path(inner + 1); x.fillStyle = ink; x.fill()
      x.save()
      path(inner); x.clip()
      x.fillStyle = g.background
      x.fillRect(-R, -R, D, D)
      x.save()
      x.rotate(turn)
      x.imageSmoothingQuality = 'high'
      const img = mapImage(layer.full, again)
      if (img.naturalWidth) x.drawImage(img, -y.u * k, -y.v * k, k, k)
      if (c.fog) x.drawImage(GM.clouds(y.layer), -y.u * k, -y.v * k, k, k)
      x.restore()
      // trail and route
      if (c.route) {
        const t = GM.tracked()
        if (t && t.layer === y.layer) {
          const pts = GM.routeBetween(y, t).map(rel)
          x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])))
          x.lineJoin = x.lineCap = 'round'
          x.strokeStyle = 'rgba(40,4,24,.55)'; x.lineWidth = 7 * rem; x.stroke()
          x.strokeStyle = '#fff'; x.lineWidth = 5.2 * rem; x.stroke()
          x.strokeStyle = '#e30f76'; x.lineWidth = 3 * rem; x.stroke()
        }
      }
      const placed = []
      const near = g.pins.filter((p) => p.layer === y.layer && GM.pinShownAt(p, y.layer) && !g.found.has(p.id)).map((p) => [p, rel(p)]).filter(([, q]) => Math.max(Math.abs(q[0]), Math.abs(q[1])) < R + 10)
      near.sort((a, b) => (g.cat.get(b[0].category).size === 'small' ? 0 : 1) - (g.cat.get(a[0].category).size === 'small' ? 0 : 1))
      for (const [p, q] of near) {
        const r = 8.4 * rem
        if (Math.hypot(...q) < 20 * rem || placed.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < r * 2)) continue
        placed.push(q)
        const sp = GM.sprite(GM.pinStyle(g, p), r, dpr, again)
        x.drawImage(sp.c, q[0] - sp.w / 2, q[1] - sp.lift - sp.h / 2, sp.w, sp.h)
      }
      x.restore()
    })

    const foes = c.creatures === 'off' ? [] : g.near.filter((n) => n.hostile)
    const t = GM.tracked()
    const goal = t && t.layer === y.layer ? clampTo(rel(t), 11 * rem) : null
    const north = [Math.sin(turn), -Math.cos(turn)]
    const nr = round ? R - 8 * rem : (R - 8 * rem) / Math.max(Math.abs(north[0]), Math.abs(north[1]))
    const at = ([x, z]) => `left:${(R + x).toFixed(1)}px;top:${(R + z).toFixed(1)}px`
    return html`<div class=${`mini ${c.miniShape}`} style=${`width:${D}px;height:${D}px`}>
      <canvas ref=${ref} style=${`width:${D}px;height:${D}px`} />
      <b class="north" style=${at([north[0] * nr, north[1] * nr])}>N</b>
      ${foes.map((f) => { const q = clampTo(rel({ u: y.u + f.du, v: y.v + f.dv }), 12 * rem); return q[2] ? null : html`<i class="foe-dot" style=${at(q)}><img src=${f.art} alt="" /></i>` })}
      ${goal && html`<i class=${goal[2] ? 'goal edge' : 'goal'} style=${at(goal)} />`}
      <${MiniPeople} spot=${(p) => clampTo(rel(p), 5 * rem)} rim=${([x, z]) => clampTo([x * 9, z * 9], 5 * rem)} at=${at} />
      <i class="self" style=${`transform:translate(-50%,-50%) rotate(${(y.heading * Math.PI) / 180 + turn}rad)`} />
      ${children}
    </div>`
  }

  // Where the mini-map goes, from the place chosen on the picture of the screen.
  const miniBox = () => {
    const c = S.cfg
    const st = GM.stageSize
    const D = 240 * c.miniSize * GM.rem
    const m = 24 * GM.rem
    const low = c.miniPos.y > 0.5
    return { D, left: m + (st.w - D - m * 2) * c.miniPos.x, top: m + (st.h - D - m * 2) * c.miniPos.y, low, right: c.miniPos.x > 0.5 }
  }
  GM.miniBox = miniBox

  // ---------- over the game ----------
  // Places in the picture, so markers sit on what they mean at any screen shape.
  const inPicture = (x, y) => {
    const { w, h } = GM.stageSize
    const k = Math.max(w / 1920, h / 1080)
    return [w / 2 + (x - 960) * k, h / 2 + (y - 540) * k]
  }
  const PICTURE = {
    g2: { target: [905, 372], foe: [668, 545], mates: [[1192, 566], [1262, 492]], far: { willow: [975, 474], hoops: [1118, 436], pete: [486, 470] } },
    sotf: { target: [1180, 372], foe: [828, 428], mates: [[1330, 560], [560, 560]], far: { kelvin: [1390, 545], robin: [1010, 470], ash: [610, 428], juno: [880, 520], mika: [390, 486], nils: [1270, 424], tara: [1440, 498], oskar: [1650, 452] } },
  }
  const at = ([x, y]) => `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px`

  // Names over the game. Up to five of you all have one. With more, only the few that matter now do: who
  // you track, who needs help, who is on the way, then the nearest. The others are faces, or a number
  // where they stand together, and nothing covers anything else.
  const NAMES = 5
  const pen = document.createElement('canvas').getContext('2d')
  const wide = (text) => { pen.font = `600 ${14 * GM.rem}px Commissioner, sans-serif`; return pen.measureText(text).width }
  const Tags = ({ taken }) => {
    GM.useLive()
    const g = GM.game()
    const y = GM.me()
    const { mates, far } = PICTURE[g.id]
    const R = GM.rem
    const metres = (p) => (p.layer === y.layer ? GM.metersBetween(g, p, y) : Infinity)
    // What you see in front of you: the direction gives the place from left to right, the distance the height.
    const ahead = (p) => {
      const turn = ((((Math.atan2(p.u - y.u, y.v - p.v) * 180) / Math.PI - y.heading + 540) % 360) + 360) % 360 - 180
      return Math.abs(turn) > 47 ? null : inPicture(960 + (Math.tan((turn * Math.PI) / 180) / Math.tan((49 * Math.PI) / 180)) * 960, metres(p) < 45 ? 560 : 492 - Math.min(60, metres(p) / 25))
    }
    const tag = (p, spot) => {
      const close = metres(p) < 45
      return html`<div key=${p.id} class=${close ? 'tag close' : 'tag'} style=${at(spot)}><${Token} p=${p} size=${close ? 2.4 : 2} /><b class="clip"><${Name} p=${p} /></b>${GM.hurt(p) ? html`<span class="tag-help"><${Icon} n="heart" s />Needs help</span>` : !close && html`<span>${GM.fromMe(p)}</span>`}</div>`
    }
    let seat = 0
    const stands = (p, known) => (metres(p) < 45 && seat < mates.length ? inPicture(...mates[seat++]) : known ? inPicture(...known) : ahead(p))
    if (!GM.hasList()) return GM.others().filter((p) => p.state !== 'loading' && !p.left).map((p) => { const spot = stands(p, far[p.id]); return spot && tag(p, spot) })

    const boxes = [...taken]
    const put = ([x, y0], w, h) => {
      const cx = Math.min(GM.stageSize.w - w / 2 - 8, Math.max(w / 2 + 8, x))
      for (const up of [0, 1, 2, 3]) {
        const bottom = y0 - up * (h + 4 * R)
        const b = [cx - w / 2, bottom - h, cx + w / 2, bottom]
        if (boxes.some((t) => t[0] < b[2] && t[2] > b[0] && t[1] < b[3] && t[3] > b[1])) continue
        boxes.push(b)
        return [cx, bottom]
      }
      return null
    }
    const worth = (p) => (isTracked(p) ? 4 : 0) + (GM.hurt(p) ? 2 : 0) + (S.moves[p.id] ? 1 : 0)
    const seen = aroundYou().sort((a, b) => worth(b) - worth(a) || metres(a) - metres(b)).map((p) => ({ p, spot: stands(p) })).filter((q) => q.spot)
    const named = []
    const others = []
    for (const q of seen) {
      const { p } = q
      const spot = named.length < NAMES && put(q.spot, Math.min(150 * R, wide(GM.name(p))) + (metres(p) < 45 && !GM.hurt(p) ? 48 * R : wide(GM.hurt(p) ? 'Needs help' : GM.fromMe(p)) + 66 * R), 28 * R)
      if (spot) named.push(tag(p, spot))
      else others.push(Object.assign([...q.spot], { id: p.id, ids: [p.id] }))
    }
    const { groups, rest } = GM.gather(others, 44 * R, 2)
    return [named, [...groups, ...rest].map((q) => {
      const list = q.ids.map((id) => g.people[id])
      const spot = put([q[0], q[1]], (list.length > 1 ? 100 : 28) * R, 30 * R)
      return spot && (list.length > 1
        ? html`<div key=${'n' + q.key} class="tag" style=${at(spot)}><${Many} people=${list} size=${2.6}><${Help} people=${list} /><//><span>${GM.fromMe(list.reduce((a, b) => (metres(b) < metres(a) ? b : a)))}</span></div>`
        : html`<div key=${q.id} class="tag bare" style=${at(spot)}><${Token} p=${list[0]} size=${2.2}><${Help} people=${list} /><//></div>`)
    })]
  }

  const Request = () => {
    const r = S.incoming
    if (!r) return null
    const { people } = GM.game()
    const p = people[r.from]
    const auto = r.kind === 'auto'
    const text = GM.asking(r)
    const behind = S.waiting.map((x) => people[x.from])
    return html`<div class="notice" role="alertdialog" aria-label="Teleport request" key=${r.from + r.kind}>
      <${Token} p=${p} size=${5.2}><${Ring} move=${auto ? { state: 'countdown', left: r.left } : null} /><//>
      <div class="ask-text"><b class="clip">${text.title}</b><span class="dim">${text.where}</span></div>
      <button class="btn solid" onClick=${() => GM.answer(true)}><${Kbd}>${S.keys.accept}<//>${auto ? 'Go now' : 'Go'}</button>
      <button class="btn" onClick=${() => GM.answer(false)}><${Kbd}>${S.keys.decline}<//>${auto ? 'Stay here' : 'Not now'}</button>
      ${behind.length > 0 && html`<div class="ask-behind"><${Faces} people=${behind} size=${2.4} /><span class="clip">${GM.names(behind)} ${behind.length > 1 ? 'are' : 'is'} waiting too</span></div>`}
    </div>`
  }

  // Right after a teleport: look around, then bring the others or leave again. Up to four on the way have
  // their own face here, more are counted.
  const STATES = { asked: 'asked', arrived: 'with you', declined: 'said no', noanswer: 'no answer', walking: 'on the way' }
  const Arrived = () => {
    const { arrivedHint: a, soon, trip } = S
    const { people } = GM.game()
    if (soon) return html`<div class="notice low" role="status"><${Many} people=${soon.ids.map((id) => people[id])} size=${4.6} /><div class="ask-text"><b>${soon.dest.me ? 'Bringing' : 'Sending'} ${soon.ids.length} people in ${soon.left}</b><span class="dim">${GM.outlook(soon)}</span></div><button class="btn solid" onClick=${GM.stopSoon}><${Kbd}>${S.keys.bringAll}<//>Stop</button></div>`
    const moving = GM.others().filter((p) => S.moves[p.id])
    const group = trip && !trip.folded && Object.keys(trip.at).length > 4 ? trip : moving.length > 4 && { dest: GM.HERE, at: Object.fromEntries(moving.map((p) => [p.id, S.moves[p.id].state])) }
    if (!a && !moving.length && !group) return null
    const others = GM.friends().filter(GM.canMove)
    return html`<div class="notice low" role="status">
      ${group ? html`<${GM.Tally} trip=${group} />`
        : moving.length > 0
        ? moving.map((p) => { const m = S.moves[p.id]; return html`<span class="mate" key=${p.id}><${Token} p=${p} size=${4}><${Ring} move=${m} /><${Mark} move=${m} /><//><span><b class="clip"><${Name} p=${p} /></b><span class="dim">${m.state === 'countdown' ? `in ${m.left}` : STATES[m.state]}</span></span></span>` })
        : html`<div class="ask-text"><b>You’re ${a.with ? 'with ' + a.label : /^near /.test(a.label) ? a.label : 'at ' + a.label}</b>${!a.with && html`<span class="dim">Is it safe here?</span>`}</div>
          ${others.length > 0 && html`<button class="btn solid" onClick=${GM.bringAll}><${Kbd}>${S.keys.bringAll}<//>${others.length > 1 ? 'Bring everyone' : 'Bring ' + GM.name(others[0])}</button>`}
          <button class="btn" onClick=${GM.back}><${Kbd}>⌫<//>Go back</button>`}
    </div>`
  }

  GM.Playing = () => {
    const g = GM.game()
    const c = S.cfg
    const pic = PICTURE[g.id]
    const t = GM.tracked()
    const y = GM.me()
    const box = miniBox()
    const hintShown = !!S.arrivedHint
    useEffect(() => { if (!hintShown) return; const id = setTimeout(() => GM.set({ arrivedHint: null }), 12000); return () => clearTimeout(id) }, [hintShown])
    const foe = g.danger
    const showFoe = c.danger && foe.distance <= c.dangerDistance
    // What you track is named once: at its marker, or under the mini-map when there is no marker.
    const marked = c.waypoint && t && t.sel.type !== 'person' && t.layer === y.layer
    const around = ([x, z], left, top, right, bottom) => [x - left * GM.rem, z - top * GM.rem, x + right * GM.rem, z + bottom * GM.rem]
    const taken = [
      marked && around(inPicture(...pic.target), 160, 64, 160, 4),
      showFoe && around(inPicture(...pic.foe), 100, 46, 100, 12),
      showFoe && around([0, GM.stageSize.h * 0.56], 0, 4, 150, 70),
      c.mini && around([box.left, box.top], 8, box.low ? 80 : 8, box.D / GM.rem + 8, box.D / GM.rem + 80),
    ].filter(Boolean)
    return html`<div class="scene play" style=${`background-image:url(${g.hudArt})`}>
      ${marked && html`<div class="way" style=${at(inPicture(...pic.target))}><span class="way-label"><b class="clip">${GM.shortName(t)}</b>${GM.fromMe(t)}</span><i /></div>`}
      ${c.friendTags && html`<${Tags} taken=${taken} />`}
      ${showFoe && html`<div class="foe" style=${at(inPicture(...pic.foe))}><img src=${foe.art} alt="" /><span><b>${foe.name}</b>${GM.dist(foe.distance)}</span></div>
        <div class="edge-foe" aria-label="Enemy behind you, to the left"><svg viewBox="0 0 24 60" aria-hidden="true"><path d="M21 3 5 30l16 27" /></svg><b>${GM.dist(foe.distance + 9)}</b></div>`}
      ${c.mini && html`<div class=${`mini-set${box.low ? ' low' : ''}${box.right ? ' right' : ''}`} style=${`left:${box.left}px;${box.low ? `bottom:${GM.stageSize.h - box.top - box.D}px` : `top:${box.top}px`};width:${box.D}px;opacity:${c.miniOpacity}`}>
        <${GM.MiniMap} />
        ${(c.miniClock || (t && !marked)) && html`<div class="plate">
          ${c.miniClock && html`<span class="sky"><${Icon} n=${g.clock.sky} s />${g.clock.time}<span class="dim">${g.clock.weather}</span></span>`}
          ${t && !marked && html`<span class="aim"><i /><b class="clip">${GM.shortName(t)}</b><span>${GM.fromMe(t)}</span></span>`}
        </div>`}
      </div>`}
      <${Request} />
      <${Arrived} />
      <${GM.Toast} cls="hud-toast" />
      <div class="rv-hint"><span>You are playing.</span><button onClick=${() => GM.go('map')}>Press ${S.keys.map} for the map</button><button onClick=${() => GM.go('launcher')}>Alt+Tab to the app</button></div>
    </div>`
  }

  // ---------- edit layout ----------
  const mapBox = (GM.mapBox = () => {
    const st = GM.stageSize
    const c = S.cfg
    const h = Math.round(st.h * c.size)
    const w = Math.round(c.fill ? st.w * c.size : Math.min(st.w * c.size, h * 1.86))
    const p = c.mapPos || { x: 0.5, y: 0.5 }
    return { w, h, left: Math.round((st.w - w) * p.x), top: Math.round((st.h - h) * p.y) }
  })

  const dragging = (e, fn, end) => {
    if (e.target.closest('.tools') || e.button > 0) return
    e.preventDefault()
    const el = e.currentTarget
    const x0 = e.clientX
    const y0 = e.clientY
    el.setPointerCapture(e.pointerId)
    const move = (ev) => fn(ev.clientX - x0, ev.clientY - y0, ev)
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); end && end() }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  const snap = (v, to, by = 0.035) => { for (const t of to) if (Math.abs(v - t) < by) return t; return Math.min(1, Math.max(0, v)) }

  GM.Layout = () => {
    const g = GM.game()
    const c = S.cfg
    const st = GM.stageSize
    const m = mapBox()
    const box = miniBox()
    const [held, hold] = useState(null)
    const moveMap = (e) => { const p = c.mapPos || { x: 0.5, y: 0.5 }; hold('map'); const fx = st.w - m.w; const fy = st.h - m.h; dragging(e, (dx, dy) => GM.config({ mapPos: { x: fx > 4 ? snap(p.x + dx / fx, [0, 0.5, 1]) : 0.5, y: fy > 4 ? snap(p.y + dy / fy, [0, 0.5, 1], 0.08) : 0.5 } }), () => hold(null)) }
    const sizeMap = (sx, sy) => (e) => { e.stopPropagation(); hold('map'); const s0 = c.size; dragging(e, (dx, dy) => { const by = Math.max((sx * dx) / m.w, (sy * dy) / m.h) * 1.6; GM.config({ size: Math.min(1, Math.max(0.55, +(s0 * (1 + by)).toFixed(3))) }) }, () => hold(null)) }
    const moveMini = (e) => { hold('mini'); const p = { ...c.miniPos }; const gap = 24 * GM.rem; dragging(e, (dx, dy) => GM.config({ miniPos: { x: snap(p.x + dx / (st.w - box.D - gap * 2), [0, 0.5, 1]), y: snap(p.y + dy / (st.h - box.D - gap * 2), [0, 0.5, 1]) } }), () => hold(null)) }
    const sizeMini = (e) => { e.stopPropagation(); hold('mini'); const s0 = c.miniSize; const dir = box.right ? -1 : 1; const down = box.low ? -1 : 1; dragging(e, (dx, dy) => GM.config({ miniSize: Math.min(1.6, Math.max(0.7, +(s0 * (1 + Math.max(dir * dx, down * dy) / box.D)).toFixed(2))) }), () => hold(null)) }
    const keys = (fn) => (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && e.target === e.currentTarget) { e.preventDefault(); e.stopPropagation(); fn(...d) } }
    return html`<div class="scene play arrange" style=${`background-image:url(${g.hudArt})`}>
      <div class=${held === 'map' ? 'frame map-frame held' : 'frame map-frame'} role="group" aria-label="Map. Arrow keys move it" tabindex="0" style=${`left:${m.left}px;top:${m.top}px;width:${m.w}px;height:${m.h}px`} onPointerDown=${moveMap}
        onKeyDown=${keys((x, y) => { const p = c.mapPos || { x: 0.5, y: 0.5 }; GM.config({ mapPos: { x: Math.min(1, Math.max(0, p.x + x * 0.1)), y: Math.min(1, Math.max(0, p.y + y * 0.25)) } }) })}>
        <span class="frame-map" style=${`background-image:url(${g.layers[0].full});background-color:${g.background};opacity:${1 - c.seeThrough}`} />
        ${[['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]].map(([n, sx, sy]) => html`<i key=${n} class=${`grip ${n}`} onPointerDown=${sizeMap(sx, sy)} />`)}
        <div class="tools">
          <b class="flared">Map</b>
          <label class="tool-slide"><span>Size</span><${Slider} label="Map size" min=${0.55} max=${1} value=${c.size} text=${Math.round(c.size * 100) + '%'} set=${(v) => GM.config({ size: v })} /></label>
          <label class="tool-slide"><span>See-through</span><${Slider} label="Map see-through" min=${0} max=${0.6} value=${c.seeThrough} text=${Math.round(c.seeThrough * 100) + '%'} set=${(v) => GM.config({ seeThrough: v })} /></label>
          <label class="row" for="fill">Use the full width<${Switch} id="fill" label="Use the full width" on=${c.fill} set=${(v) => GM.config({ fill: v })} /></label>
        </div>
      </div>
      <div class=${`frame mini-frame${held === 'mini' ? ' held' : ''}${box.low ? ' low' : ''}${box.right ? ' right' : ''}`} role="group" aria-label="Mini-map. Arrow keys move it" tabindex="0" style=${`left:${box.left}px;top:${box.top}px;width:${box.D}px;height:${box.D}px`} onPointerDown=${moveMini}
        onKeyDown=${keys((x, y) => GM.config({ miniPos: { x: Math.min(1, Math.max(0, c.miniPos.x + x * 0.05)), y: Math.min(1, Math.max(0, c.miniPos.y + y * 0.05)) } }))}>
        <span style=${`opacity:${c.mini ? c.miniOpacity : 0.3}`}><${GM.MiniMap} /></span>
        <i class=${`grip ${box.low ? 'n' : 's'}${box.right ? 'w' : 'e'}`} onPointerDown=${sizeMini} />
        <div class="tools">
          <label class="row" for="mini-show"><b class="flared grow">Mini-map</b><${Switch} id="mini-show" label="Show the mini-map" on=${c.mini} set=${(v) => GM.config({ mini: v })} /></label>
          <label class="tool-slide"><span>Size</span><${Slider} label="Mini-map size" min=${0.7} max=${1.6} value=${c.miniSize} text=${Math.round(c.miniSize * 100) + '%'} set=${(v) => GM.config({ miniSize: v })} /></label>
          <label class="tool-slide"><span>See-through</span><${Slider} label="Mini-map see-through" min=${0} max=${0.7} value=${1 - c.miniOpacity} text=${Math.round((1 - c.miniOpacity) * 100) + '%'} set=${(v) => GM.config({ miniOpacity: 1 - v })} /></label>
          <${Seg} fill label="Shape" value=${c.miniShape} set=${(v) => GM.config({ miniShape: v })} options=${[['round', 'Round'], ['square', 'Square']]} />
          <label class="row" for="mini-rot"><span class="grow">Turn with your view</span><${Switch} id="mini-rot" label="Turn with your view" on=${c.miniRotate} set=${(v) => GM.config({ miniRotate: v })} /></label>
        </div>
      </div>
      <div class="notice layout-bar"><div class="ask-text"><b>Drag things where you want them</b><span class="dim">${g.name} remembers its own places</span></div>
        <button class="btn" onClick=${() => GM.config({ size: 0.94, fill: false, seeThrough: 0, mapPos: { x: 0.5, y: 0.5 }, miniPos: { x: 1, y: 0 }, miniSize: 1, miniOpacity: 0.92, miniShape: 'round', miniRotate: true, mini: true })}><${Icon} n="rotate-ccw" s />Reset</button>
        <button class="btn solid" onClick=${() => GM.go('map')}>Done</button></div>
    </div>`
  }
})()
