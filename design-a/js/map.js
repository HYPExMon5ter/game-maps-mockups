// The in-game map: a sheet of paper with the legend printed on it, the map set into it,
// and tabs cut out of its edge.
;(() => {
  const { html, useEffect, useLayoutEffect, useRef } = window.htmPreact
  const S = GM.S
  const { Icon, Pin, Switch, Slider, Seg, Kbd, ScreenPicker } = GM.UI

  const pop = (what) => GM.set({ pop: S.pop === what ? null : what })

  // ---------- title ----------
  const SKY = { sun: 'sun', moon: 'moon' }
  const Worlds = () => {
    const g = GM.game()
    const now = S.worldOf[S.game]
    const n = GM.friends().length
    return html`<div class="pop worlds" role="menu">
      ${GM.running() && html`<p class="status"><i class="live" />Connected to ${g.name}<span class="dim">${n ? `You are hosting, ${n + 1} players` : 'You play alone'}</span></p>`}
      ${g.worlds.map((w, i) => html`<button key=${w.id} class="item" role="menuitemradio" aria-checked=${String(now === w.id)} onClick=${() => GM.setWorld(w.id)}>
        <span class="grow"><b>${w.name}</b><span class="dim">${i === 0 && GM.running() ? 'Playing now' : w.note}</span></span>${now === w.id && html`<${Icon} n="check" />`}</button>`)}
      <p class="dim pop-foot">Progress and pins are kept per world.</p>
    </div>`
  }
  const Title = () => {
    const g = GM.game()
    const c = g.clock
    const w = g.worlds.find((x) => x.id === S.worldOf[S.game])
    // Who isn't on this layer is on the other one: said where you switch.
    const layer = (l) => {
      const n = GM.live() && l.id !== GM.layer() ? g.order.filter((id) => g.people[id].layer === l.id && g.people[id].state !== 'loading').length : 0
      return [l.id, n ? html`${l.name}<span class="on-layer" aria-label=${n > 1 ? `, ${n} people` : ', 1 person'}><${Icon} n="user-round" s />${n}</span>` : l.name]
    }
    return html`<div class="tab title" data-avoid="top">
      <span class="anchor"><button class="world" aria-haspopup="menu" aria-expanded=${String(S.pop === 'world')} onClick=${() => pop('world')}><i class=${GM.live() ? 'live' : 'live off'} /><b class="flared clip">${w.name}</b><${Icon} n="chevron-down" s /></button>${S.pop === 'world' && html`<${Worlds} />`}</span>
      <${Seg} label="Area" value=${GM.layer()} set=${GM.setLayer} options=${g.layers.map(layer)} />
      ${GM.live() && html`<span class="sky"><${Icon} n=${SKY[c.sky]} />Day ${c.day}, ${c.time}<span class="dim">${c.weather}</span></span>`}
    </div>`
  }

  // ---------- top right ----------
  const MiniPop = () => {
    const c = S.cfg
    return html`<div class="pop mini-pop">
      <label class="set-line" for="mini-on"><b class="grow">Mini-map while playing</b><${Switch} id="mini-on" label="Mini-map while playing" on=${c.mini} set=${(v) => GM.config({ mini: v })} /></label>
      <${ScreenPicker} />
      <label class="set-slide"><span>See-through</span><span class="val">${Math.round((1 - c.miniOpacity) * 100)}%</span><${Slider} id="mini-opacity" label="Mini-map see-through" min=${0} max=${0.7} value=${1 - c.miniOpacity} text=${Math.round((1 - c.miniOpacity) * 100) + '%'} set=${(v) => GM.config({ miniOpacity: 1 - v })} /></label>
      <label class="set-slide"><span>Size</span><span class="val">${Math.round(c.miniSize * 100)}%</span><${Slider} label="Mini-map size" min=${0.7} max=${1.6} step=${0.05} value=${c.miniSize} text=${Math.round(c.miniSize * 100) + '%'} set=${(v) => GM.config({ miniSize: v })} /></label>
      <div class="set-line"><span class="grow">Shape</span><${Seg} label="Shape" value=${c.miniShape} set=${(v) => GM.config({ miniShape: v })} options=${[['round', 'Round'], ['square', 'Square']]} /></div>
      <button class="btn wide" onClick=${() => GM.go('layout')}><${Icon} n="scaling" s /> Move things on the real screen</button>
    </div>`
  }
  const Corner = () => html`<div class="tab corner" data-avoid="top">
    ${GM.live() && html`<span class="anchor"><button class="icb" aria-label="Mini-map" data-tip="Mini-map" aria-expanded=${String(S.pop === 'mini')} onClick=${() => pop('mini')}><${Icon} n="picture-in-picture-2" /></button>${S.pop === 'mini' && html`<${MiniPop} />`}</span>`}
    <button class=${S.panel === 'settings' ? 'icb on' : 'icb'} aria-label="Settings" data-tip="Settings" aria-expanded=${String(S.panel === 'settings')} onClick=${() => GM.set({ panel: S.panel === 'settings' ? null : 'settings', pop: null, sel: null })}><${Icon} n="sliders-horizontal" /></button>
    <button class="close" aria-label="Close the map" onClick=${GM.closeMap}><${Icon} n="x" /><${Kbd}>${S.keys.map}<//></button>
  </div>`

  // ---------- view controls ----------
  const Compass = () => {
    const ref = useRef()
    // The dial turns, its letter stays upright.
    useEffect(() => {
      GM.compass = (b) => { const d = ref.current; if (d) { d.style.transform = `rotate(${b}rad)`; d.firstChild.style.transform = `rotate(${-b}rad)` } }
      return () => { GM.compass = null }
    }, [])
    const turn = (e) => {
      const r = e.currentTarget.getBoundingClientRect()
      const el = e.currentTarget
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const a0 = Math.atan2(e.clientX - cx, cy - e.clientY)
      const b0 = GM.view.b
      let moved = false
      el.setPointerCapture(e.pointerId)
      el.onpointermove = (ev) => { const a = Math.atan2(ev.clientX - cx, cy - ev.clientY); if (Math.abs(a - a0) > 0.06) moved = true; GM.view.b = b0 + a - a0; GM.view.request() }
      el.onpointerup = () => { el.onpointermove = null; if (!moved) { GM.view.b = 0; GM.view.request(); GM.compass(0) } }
    }
    return html`<button class="dial" aria-label="Turn the map. Click to face north" data-tip="Drag to turn" onPointerDown=${turn} onKeyDown=${(e) => { const d = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (d) { GM.view.b += d; GM.view.request(); e.stopPropagation() } if (e.key === 'Enter') { GM.view.b = 0; GM.view.request() } }}><span ref=${ref}><b>N</b><i /></span></button>`
  }
  const View = () => html`<div class="tab view" data-avoid="right">
    ${S.tilt && html`<${Compass} />`}
    ${GM.live() && html`<button class=${S.follow ? 'icb on' : 'icb'} aria-label=${S.follow ? 'Stop following yourself' : 'Centre on you. Click again to follow'} data-tip=${S.follow ? 'Following you' : 'Centre on you'} aria-pressed=${String(S.follow)} onClick=${GM.locate}><${Icon} n=${S.follow ? 'locate-fixed' : 'locate'} /></button>`}
    <button class=${S.tilt ? 'icb on three' : 'icb three'} aria-label="3D view" data-tip="3D view" aria-pressed=${String(S.tilt)} onClick=${() => GM.set({ tilt: !S.tilt })}>3D</button>
    <button class="icb" aria-label="Zoom in" data-tip="Zoom in" onClick=${() => GM.view.zoom(1.5)}><${Icon} n="plus" /></button>
    <button class="icb" aria-label="Zoom out" data-tip="Zoom out" onClick=${() => GM.view.zoom(1 / 1.5)}><${Icon} n="minus" /></button>
    <button class="icb" aria-label="Show the whole map" data-tip="Whole map" onClick=${() => GM.view.fit()}><${Icon} n="maximize" /></button>
  </div>`
  // First click finds you, a second one keeps you in the middle.
  GM.locate = () => {
    const v = GM.view
    const y = GM.me()
    if (S.follow) return GM.set({ follow: false })
    const near = y.layer === GM.layer() && Math.hypot((y.u - v.u) * v.k, (y.v - v.v) * v.k) < 12
    if (near) return GM.set({ follow: true })
    GM.centre()
  }

  GM.mapRems = () => GM.mapBox().w / GM.rem / 10
  // Less than this, and legend, settings and everybody in the tray no longer fit next to each other.
  const small = () => GM.mapRems() < 171
  GM.settingsRems = () => (small() ? 38 : 42)
  GM.legendShown = () => S.legend && !(S.panel === 'settings' && small())
  GM.toggleLegend = () => (S.legend && !GM.legendShown() ? GM.set({ panel: null, find: '' }) : GM.set({ legend: !S.legend }))

  // ---------- on the map ----------
  const Solo = () => {
    if (!S.solo) return null
    const g = GM.game()
    const pins = g.pins.filter((p) => S.solo.cats.includes(p.category) && (!S.solo.kind || p.name === S.solo.kind))
    const here = pins.filter((p) => p.layer === GM.layer())
    const other = !here.length && pins.length ? g.layers.find((l) => l.id === pins[0].layer) : null
    // The legend has the way back right where you clicked. Without it, it is here.
    const back = !GM.legendShown()
    return html`<div class=${back || other ? 'solo' : 'solo bare'} role="status"><span>Only <b>${S.solo.label}</b></span>${other ? html`<button class="btn small" onClick=${() => GM.setLayer(other.id)}>Show ${other.name}</button>` : null}${back && html`<button class="btn small solid" onClick=${() => GM.set({ solo: null })}><${Icon} n="undo-2" s />Back to all</button>`}</div>`
  }
  const Near = () => {
    const g = GM.game()
    const c = S.cfg
    if (!GM.live() || !c.near || c.creatures === 'off' || GM.me().layer !== GM.layer()) return null
    return g.near.filter((x) => c.creatures === 'all' || x.hostile).map((x) => html`<span key=${x.name + x.du} class=${x.hostile ? 'near hostile' : 'near'} data-at=${`near:${g.near.indexOf(x)}`} role="img" aria-label=${x.hostile ? `${x.name}, enemy` : x.name} data-tip=${x.name}><img src=${x.art} alt="" /></span>`)
  }
  const Photo = () => S.photo && html`<div class="photo" role="dialog" aria-label=${S.photo.name} onClick=${() => GM.set({ photo: null })}><figure><img src=${S.photo.src} alt=${S.photo.name} /><figcaption><span class="flared">${S.photo.name}</span><button class="btn">Close</button></figcaption></figure></div>`

  GM.Map = () => {
    const host = useRef()
    const over = useRef()
    const g = GM.game()
    useLayoutEffect(() => { const v = new GM.MapView(host.current, over.current); GM.view = v; return () => { v.destroy(); GM.view = null } }, [])
    useLayoutEffect(() => { GM.view.sync() })
    const id = S.sel && (S.sel.id || S.sel.u)
    useEffect(() => { if (S.sel && GM.view) GM.view.settle() }, [id, S.scene])
    // Wide screens keep the game in sight on both sides instead of stretching the map.
    const box = GM.mapBox()
    const sel = S.sel
    const t = GM.tracked()
    // Settings are a column of their own, so you see what they change. A small screen gives them the legend's place.
    const beside = S.panel === 'settings'
    const legend = GM.legendShown()
    const room = GM.mapRems() - (legend ? 29 : 1) - (beside ? GM.settingsRems() : 1)
    return html`<div class="scene map-scene" style=${`background-image:url(${g.mapArt})`}>
      <div class=${`sheet${legend ? '' : ' no-legend'}${beside ? ' beside' : ''}`} style=${`left:${box.left}px;top:${box.top}px;width:${box.w}px;height:${box.h}px;--settings:${GM.settingsRems()}rem;--tall:${box.h}px`}>
        ${legend && html`<${GM.Legend} />`}
        <main class=${room < 108 ? 'set-in narrow' : 'set-in'}>
          <div class="host" ref=${host} tabindex="0" role="application" aria-label=${`Map of ${g.name}. Arrow keys move it, Enter opens what is in the middle.`} />
          <div class="over" ref=${over}>
            <div class="areas" aria-hidden="true">${GM.layer() === g.layers[0].id && g.areas.map((a, i) => html`<span key=${a[0]} class="area flared" data-at=${`area:${i}`}>${a[0]}</span>`)}</div>
            <${Near} />
            ${S.pings.filter((p) => p.layer === GM.layer()).map((p) => html`<span key=${p.id} class="ping" data-at=${`uv:${p.u},${p.v}`}><i /><i /></span>`)}
            ${sel && sel.type === 'spot' && html`<span class="spot-mark" data-at=${`uv:${sel.u},${sel.v}`} />`}
            ${t && t.spot && t.layer === GM.layer() && html`<span class="spot-mark route" data-at=${`uv:${t.u},${t.v}`} />`}
            ${S.hover && !S.drag && (!sel || sel.id !== S.hover.id) && html`<span class="tip" data-at=${`hover:${S.hover.id}`} data-foot="1">${S.hover.name}</span>`}
            <${GM.MapTokens} />
            <${GM.Card} />
          </div>
          <span class="reticle" aria-hidden="true" />
          <${Title} />
          ${!beside && html`<${Corner} />`}
          <${View} />
          ${S.pick
            ? html`<div class="solo pick" role="status"><span>Click where <b>${S.pick.length > 1 ? `${S.pick.length} people` : GM.name(g.people[S.pick[0]])}</b> should go</span><button class="btn small" onClick=${() => GM.set({ pick: null })}>Cancel<${Kbd}>Esc<//></button></div>`
            : html`<${Solo} />`}
          <button class="legend-tab" data-avoid="left" aria-label=${legend ? 'Hide the legend' : 'Show the legend'} data-tip=${legend ? 'Hide legend' : 'Show legend'} onClick=${GM.toggleLegend}><${Icon} n=${legend ? 'chevron-left' : 'chevron-right'} s /></button>
          <${GM.Tray} room=${room} />
          <${Photo} />
        </main>
        ${beside && html`<${GM.Settings} />`}
      </div>
      <${GM.DragGhost} />
    </div>`
  }
})()
