// The app's own window: what is running on top, every other game one click away below.
;(() => {
  const { html } = window.htmPreact
  const S = GM.S
  const { Icon, Token, Many, Kbd } = GM.UI
  const cover = (id, kind) => GM.kitPath(`covers/${id}-${kind}`)
  const byKit = (kit) => GM.launcher.find((g) => g.kit === kit)

  const only = (name) => GM.aside(`This mockup has maps of Grounded 2 and Sons of the Forest. In the app, ${name} works the same way.`)

  GM.play = (id) => {
    const l = S.launcher
    if (l.starting) return
    const g = GM.launcher.find((x) => x.id === id)
    GM.set({ launcher: { ...l, starting: id } })
    setTimeout(() => {
      GM.set({ launcher: { ...S.launcher, starting: null } })
      if (!g.kit) return only(g.name)
      const inMap = S.scene === 'map'
      if (!inMap) GM.setGame(g.kit, { running: g.kit })
      else GM.set({ running: g.kit })
    }, 2200)
  }
  GM.openMap = (id) => {
    const g = GM.launcher.find((x) => x.id === id)
    if (!g.kit) return only(g.name)
    if (S.game !== g.kit) GM.setGame(g.kit)
    GM.go('map', { sel: null })
  }
  GM.download = (id) => {
    if (S.launcher.progress[id] != null) return
    const step = (n) => {
      const done = n >= 100
      GM.set({ launcher: { ...S.launcher, progress: { ...S.launcher.progress, [id]: done ? null : n }, updated: done ? { ...S.launcher.updated, [id]: true } : S.launcher.updated } })
      if (!done) setTimeout(() => step(n + 4), 90)
    }
    step(2)
  }

  // ---------- the game on top ----------
  const Hero = ({ g }) => {
    const live = S.running === g.kit
    const game = GM.games[g.kit]
    const people = live && game.order.length > 1 ? game.order.map((id) => game.people[id]) : []
    // Up to five faces. With more of you, four and how many the others are.
    const faces = people.slice(0, people.length > 5 ? 4 : 5)
    const rest = people.slice(faces.length)
    const starting = S.launcher.starting === g.id
    return html`<section class="hero" aria-label=${g.name}>
      <img class="hero-art" src=${cover(g.id, 'hero.jpg')} alt="" />
      <img class="hero-logo" src=${cover(g.id, 'logo.png')} alt=${g.name} />
      <div class="hero-tab">
        <div class="hero-text">
          <b class="flared">${live ? game.world : g.name}</b>
          ${live ? html`<span class="row"><i class="live" />Connected, day ${game.clock.day}, ${game.clock.time}</span>` : html`<span class="dim">${starting ? 'Starting, the map connects by itself' : 'Played today'}</span>`}
        </div>
        ${people.length > 0 && html`<div class="hero-people">${faces.map((p) => html`<span key=${p.id} title=${GM.name(p)}><${Token} p=${p} size=${3.6} /><span class="sr">${GM.name(p)}</span></span>`)}${rest.length > 0 && html`<span title=${`${rest.length} more`}><${Many} people=${rest} size=${3.6} /><span class="sr">more people</span></span>`}</div>`}
        ${!live && html`<button class="btn big" disabled=${starting} onClick=${() => GM.play(g.id)}><${Icon} n="play" s />${starting ? 'Starting…' : 'Play'}</button>`}
        <button class="btn solid big" onClick=${() => GM.openMap(g.id)}>Open map${live && html`<${Kbd}>${S.keys.map}<//>`}</button>
      </div>
    </section>`
  }

  // ---------- the others ----------
  const Cover = ({ g }) => {
    const l = S.launcher
    const p = l.progress[g.id]
    const loading = p != null
    const none = g.map === 'none' && !l.updated[g.id]
    const update = g.map === 'update' && !l.updated[g.id]
    const starting = l.starting === g.id
    return html`<li class=${none ? 'cover none' : 'cover'}>
      <button class="cover-art" aria-label=${none ? `Get the map of ${g.name}` : `Open the map of ${g.name}`} onClick=${() => (none ? GM.download(g.id) : GM.openMap(g.id))}>
        <img src=${cover(g.id, 'portrait.jpg')} alt="" />
        ${loading && html`<span class="loading"><i style=${`width:${p}%`} /></span>`}
      </button>
      <b class="clip">${g.name}</b>
      <span class="cover-line dim">${starting ? 'Starting…' : loading ? `Getting map, ${p}%` : update ? html`<button class="link" onClick=${() => GM.download(g.id)}>Update map</button><span>${g.size} MB</span>` : none ? `No map yet, ${g.size} MB` : l.updated[g.id] ? 'Map is up to date' : g.last}</span>
      <div class="cover-acts">
        ${none ? html`<button class="btn" disabled=${loading} onClick=${() => GM.download(g.id)}><${Icon} n="download" s />Get map</button>` : html`
          <button class="btn" onClick=${() => GM.openMap(g.id)}>Map</button>
          <button class="btn" disabled=${!!l.starting} onClick=${() => GM.play(g.id)}>Play</button>`}
      </div>
    </li>`
  }

  const Scope = () => html`<label class="scope" for="scope"><span class="dim">For</span><span class="select"><select id="scope" value=${S.launcher.scope || 'g2'} onChange=${(e) => GM.set({ launcher: { ...S.launcher, scope: e.currentTarget.value } })}>${GM.launcher.map((g) => html`<option key=${g.id} value=${g.kit || g.id}>${g.name}</option>`)}</select><${Icon} n="chevron-down" s /></span></label>`

  GM.Launcher = () => {
    const l = S.launcher
    const top = S.running ? byKit(S.running) : GM.launcher.find((g) => g.id === (l.last || 'grounded-2'))
    const rest = GM.launcher.filter((g) => g !== top)
    return html`<div class="scene desk">
      <div class="window" role="application" aria-label="Game Maps">
        <header class="bar-top">
          ${l.settings
            ? html`<button class="btn plain" onClick=${() => GM.set({ launcher: { ...l, settings: false }, find: '' })}><${Icon} n="arrow-left" s />Games</button><b class="flared grow">Settings</b>`
            : html`<img src="../kit/logo.svg" alt="" /><b class="flared grow">Game Maps</b><button class="icb" aria-label="Settings" onClick=${() => GM.set({ launcher: { ...l, settings: true } })}><${Icon} n="sliders-horizontal" /></button>`}
          <button class="icb" aria-label="Hide to the tray" onClick=${() => GM.aside('The window hides to the tray. The app keeps running, so the map is ready when you play.')}><${Icon} n="minus" /></button>
          <button class="icb" aria-label="Close" onClick=${() => GM.aside('The window closes to the tray. The app keeps running, so the map is ready when you play.')}><${Icon} n="x" /></button>
        </header>
        ${l.settings ? html`<div class="window-settings"><${GM.SettingsBody}><${Scope} /><//></div>` : html`
          <${Hero} g=${top} />
          <ul class="shelf">${rest.map((g) => html`<${Cover} key=${g.id} g=${g} />`)}</ul>`}
        <${GM.Toast} cls="window-toast" />
      </div>
      <div class="taskbar" aria-hidden="true"><i><img src="../kit/logo.svg" alt="" /></i></div>
    </div>`
  }
})()
