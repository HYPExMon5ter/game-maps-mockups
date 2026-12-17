// The review bar. It is not part of the design: it only jumps between scenes, sets how many of you
// there are, and fakes what other players do.
;(() => {
  const { html } = window.htmPreact
  const S = GM.S

  const SCENES = [['launcher', 'Launcher'], ['map', 'In-game map'], ['teleport', 'Teleport'], ['settings', 'Settings'], ['playing', 'While playing'], ['layout', 'Edit layout']]
  const now = () => (S.scene === 'map' ? (S.panel === 'settings' ? 'settings' : GM.sceneTag || 'map') : S.scene)

  const Group = ({ label, value, set, options, children }) => html`<span class="rv-group" role="group" aria-label=${label}>${children}${options.map(([v, t]) => html`<button key=${v} aria-pressed=${String(v === value)} onClick=${() => set(v)}>${t}</button>`)}</span>`

  // Everybody to the open card, or to you, with time standing still.
  const still = (answer) => {
    if (S.scene !== 'map' && S.scene !== 'playing') GM.go('map')
    const place = S.sel && S.sel.type === 'pin' ? GM.place(S.sel) : null
    GM.hold(answer, place || GM.HERE)
    GM.set({ tries: false, incoming: null })
  }

  const Tries = () => {
    const friends = GM.likely().filter((p) => p.app && !p.state && !p.left)
    const [first] = friends
    const auto = friends.find((p) => p.trusted) || friends[1]
    const [kelvin] = GM.herd()
    const { robin } = GM.games.sotf.people
    const ask = (...requests) => { if (S.scene !== 'map' && S.scene !== 'playing') GM.go('playing'); for (const [p, kind] of requests) GM.request(p.id, kind); GM.set({ tries: false }) }
    return html`<div class="rv-menu">
      ${first && html`
        <p>When you ask somebody, the answer is</p>
        <${Group} label="Answer" value=${S.reply} set=${(v) => GM.set({ reply: v })} options=${[['mixed', 'Mixed'], ['yes', 'Yes'], ['no', 'No'], ['none', 'No answer']]} />
        <p>Requests to you</p>
        <button onClick=${() => ask([first, 'ask'])}>${GM.name(first)} asks you to come</button>
        ${friends.length > 2 && html`<button onClick=${() => ask(...friends.slice(0, 3).map((p) => [p, 'ask']))}>Three friends ask at once</button>`}
        ${auto && html`<button onClick=${() => ask([auto, 'auto'])}>${GM.name(auto)} brings you over (always accepted)</button>`}
        <p>Hold still to look at</p>
        <button onClick=${() => still('asked')}>Arrived, waiting and counting down</button>
        <button onClick=${() => still('declined')}>Everybody you ask said no</button>`}
      <p>The others</p>
      <button onClick=${() => { GM.join(); GM.set({ tries: false }) }}>Somebody joins</button>
      ${GM.friends().length > 0 && html`<button onClick=${() => { GM.leave(); GM.set({ tries: false }) }}>Somebody leaves</button>`}
      ${kelvin && html`<button aria-pressed=${String(GM.hurt(kelvin))} onClick=${() => { kelvin.bars[0][1] = GM.hurt(kelvin) ? 71 : 12; GM.set({}) }}>${GM.name(kelvin)} is hurt</button>`}
      ${S.game === 'sotf' && robin && html`<button aria-pressed=${String(!robin.app)} onClick=${() => { robin.app = !robin.app; GM.cancelMove('robin') }}>Robin plays without Game Maps</button>`}
      <button aria-pressed=${String(S.still)} onClick=${() => GM.set({ still: !S.still })}>Everybody stands still</button>
      <p>The game</p>
      <button aria-pressed=${String(!S.running)} onClick=${() => { const off = !!S.running; GM.set({ running: off ? null : S.game, moves: {}, trip: null, soon: null, incoming: null, waiting: [], tries: false }); if (off) GM.go('launcher') }}>No game is running</button>
    </div>`
  }

  // Other people or another game, in the scene you are looking at.
  const again = (change) => { const scene = now(); change(); if (scene === 'teleport' || scene === 'playing') GM.jump(scene) }

  GM.Review = () => {
    if (!S.bar) return html`<button class="rv-open" onClick=${() => GM.set({ bar: true })}>Review bar</button>`
    return html`<nav class="rv" aria-label="Review bar, not part of the design">
      <span class="rv-title">Mockup</span>
      <${Group} label="Scene" value=${now()} set=${(v) => { GM.jump(v) }} options=${SCENES} />
      <span class="rv-sp" />
      <${Group} label="People, counting you" value=${S.people} set=${(n) => again(() => GM.setPeople(n))} options=${GM.COUNTS.map((n) => [n, n])}><span class="rv-label">People</span><//>
      <${Group} label="Game" value=${S.game} set=${(v) => again(() => GM.setGame(v, { running: v, panel: S.panel }))} options=${[['g2', 'Grounded 2'], ['sotf', 'Sons of the Forest']]} />
      <${Group} label="Panels" value=${S.cfg.theme} set=${(v) => GM.config({ theme: v })} options=${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} />
      <span class="rv-anchor"><button class="rv-btn" aria-expanded=${String(S.tries)} onClick=${() => GM.set({ tries: !S.tries })}>Simulate</button>${S.tries && html`<${Tries} />`}</span>
      <button class="rv-btn" aria-label="Hide the review bar" onClick=${() => GM.set({ bar: false, tries: false })}>Hide</button>
    </nav>`
  }

  // Said in the bar's own style and right below it, because the real app would simply do it.
  GM.aside = (text) => { GM.set({ asideText: text }); clearTimeout(GM.asideTimer); GM.asideTimer = setTimeout(() => GM.set({ asideText: null }), 5200) }
  GM.Aside = () => S.asideText && html`<div class="rv-aside" role="status">${S.asideText}</div>`
})()
