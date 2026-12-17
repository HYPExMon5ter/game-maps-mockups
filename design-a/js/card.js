// What you clicked on the map: one card with everything to do with that place.
;(() => {
  const { html, useEffect, useRef } = window.htmPreact
  const S = GM.S
  const { Icon, Pin, Switch, Kbd } = GM.UI

  const COLORS = ['#f4f6f1', '#ffd23f', '#ff8a3d', '#ff5d5d', '#f58ad0', '#a98bff', '#58a8ff', '#35c9b4', '#9fd356']
  const COLOR_NAMES = ['White', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Teal', 'Green']
  const GLYPHS = ['pin', 'house', 'flag', 'star', 'chest', 'tent', 'skull', 'pickaxe', 'fish', 'tree-deciduous']

  const open = (what) => S.edit === what
  const toggle = (what) => GM.set({ edit: open(what) ? null : what })

  const Tile = ({ icon, label, on, onClick, cls = '', expanded }) => html`<button class=${`tile ${cls}`} aria-pressed=${on == null ? undefined : String(!!on)} aria-expanded=${expanded == null ? undefined : String(!!expanded)} onClick=${onClick}><${Icon} n=${icon} /><span>${label}</span></button>`

  const Note = ({ id }) => {
    const ref = useRef()
    useEffect(() => { if (ref.current && !S.notes[id]) ref.current.focus() }, [])
    const times = [5, 15, 30, 60]
    return html`<div class="note-edit">
      <textarea ref=${ref} rows="2" placeholder="Write a note" aria-label="Note" value=${S.notes[id] || ''} onInput=${(e) => GM.set({ notes: { ...S.notes, [id]: e.currentTarget.value } })} />
      <div class="row timer"><span class="dim grow"><${Icon} n="timer" s />Remind me in</span>${times.map((t) => html`<button key=${t} class="btn small" aria-pressed=${String(S.timers[id] === t)} aria-label=${`Remind me in ${t} minutes`} onClick=${() => GM.set({ timers: { ...S.timers, [id]: S.timers[id] === t ? null : t } })}>${t}</button>`)}<span class="dim">min</span></div>
    </div>`
  }

  // Own pins are edited in place, without a separate window.
  const Edit = ({ pin }) => html`<div class="pin-edit">
    <div class="swatches" role="group" aria-label="Colour">${COLORS.map((c, i) => html`<button key=${c} class="swatch" aria-label=${COLOR_NAMES[i]} aria-pressed=${String(pin.color === c)} style=${`--c:${c}`} onClick=${() => GM.editPin(pin.id, { color: c })} />`)}</div>
    <div class="glyphs" role="group" aria-label="Symbol">${GLYPHS.map((n) => html`<button key=${n} class="icb small" aria-label=${n.replace('-deciduous', '')} aria-pressed=${String(pin.glyph === n)} onClick=${() => GM.editPin(pin.id, { glyph: n })}><${Icon} n=${n} /></button>`)}</div>
  </div>`

  GM.PinCard = ({ sel }) => {
    const g = GM.game()
    const pin = g.byId.get(sel.id)
    const name = useRef()
    useEffect(() => { if (sel.fresh && name.current) name.current.focus() }, [sel.id])
    if (!pin) return null
    const place = GM.place(sel)
    const cat = g.cat.get(pin.category)
    const found = g.found.has(pin.id)
    const tracked = GM.sameSel(S.track[S.game], sel)
    const app = GM.friends().some((p) => p.app)
    const photo = S.cfg.previews && pin.photo && GM.kitPath(pin.photo)
    const note = S.notes[pin.id]
    const lines = (pin.description || '').split('\n').filter(Boolean)
    const otherLayer = pin.layer !== GM.me().layer
    const where = GM.live() ? (otherLayer ? GM.fromMe(pin) : GM.isAt(GM.me(), place) ? 'you’re here' : GM.fromMe(pin) + ' away') : g.layers.find((l) => l.id === pin.layer).name
    const listing = S.list && S.list.at === 'card'
    const head = html`<button class=${photo && !listing ? 'icb card-close on-photo' : 'icb card-close'} aria-label="Close" onClick=${() => GM.set({ sel: null })}><${Icon} n="x" /></button>
      <header class="card-head"><${Pin} pin=${pin} r=${13} />
        <div class="grow">
          ${pin.mine ? html`<input ref=${name} class="name-edit flared" value=${pin.name} placeholder="Name this pin" aria-label="Name" spellcheck=${false} onInput=${(e) => GM.editPin(pin.id, { name: e.currentTarget.value })} onKeyDown=${(e) => e.key === 'Enter' && e.currentTarget.blur()} />` : html`<h2 class="flared">${pin.name}</h2>`}
          <p class="dim">${pin.by ? `Shared by ${pin.by}` : GM.shortKind(cat.id, cat.name)}, ${where}</p>
        </div>
      </header>`
    // Looking for somebody to send here: the card is theirs until you found them.
    if (listing) return html`<article class="card listing" data-card aria-label=${`Who goes to ${pin.name || 'your pin'}`}>${head}<${GM.People} dest=${place} /><${GM.Picks} dest=${place} /></article>`
    return html`<article class=${photo ? 'card has-photo' : 'card'} data-card aria-label=${pin.name || 'New pin'}>
      ${photo && html`<button class="card-photo" aria-label="Enlarge the picture" onClick=${() => GM.set({ photo: { src: photo, name: pin.name } })}><img src=${photo} alt=${pin.name} /><span class="zoom"><${Icon} n="maximize-2" s /></span></button>`}
      ${head}
      <div class="card-body">
        ${lines.length > 0 && html`<p class="desc">${lines.slice(0, 2).map((l) => html`<span key=${l}>${l}</span>`)}</p>`}
        <div class="tiles">
          <${Tile} icon="navigation" label=${tracked ? 'Tracking' : 'Track'} on=${tracked} cls="track" onClick=${() => GM.toggleTrack(sel)} />
          ${!pin.mine && html`<${Tile} icon="check" label="Found" on=${found} cls="found" onClick=${() => GM.toggleFound(pin.id)} />`}
          ${GM.live() && GM.friends().length > 0 && html`<${Tile} icon="radio" label="Ping" onClick=${() => GM.ping(pin)} />`}
          ${app && html`<${Tile} icon="share-2" label=${S.shared[pin.id] ? 'Shared' : 'Share'} on=${S.shared[pin.id]} onClick=${() => GM.share(pin.id)} />`}
          <${Tile} icon="notebook-pen" label="Note" expanded=${open('note')} onClick=${() => toggle('note')} />
          ${pin.mine && !pin.by && html`<${Tile} icon="palette" label="Look" expanded=${open('look')} onClick=${() => toggle('look')} />`}
        </div>
        ${open('note') ? html`<${Note} id=${pin.id} />` : (note || S.timers[pin.id]) && html`<button class="note" onClick=${() => toggle('note')}>${note && html`<span>${note}</span>`}${S.timers[pin.id] && html`<span class="row"><${Icon} n="timer" s />${S.timers[pin.id]} min left</span>`}</button>`}
        ${open('look') && html`<${Edit} pin=${pin} /><button class="btn small plain danger" onClick=${() => GM.deletePin(pin.id)}><${Icon} n="trash-2" s />Delete pin</button>`}
      </div>
      <${GM.Strip} place=${place} />
    </article>`
  }

  GM.SpotCard = ({ sel }) => {
    const place = GM.place(sel)
    const g = GM.game()
    const tracked = GM.sameSel(S.track[S.game], sel)
    const title = GM.areaNear(g, sel.u, sel.v, sel.layer)
    const head = html`<header class="card-head">
        <div class="grow"><h2 class="flared">Near ${title}</h2><p class="dim">${!GM.live() || sel.layer !== GM.me().layer ? g.layers.find((l) => l.id === sel.layer).name : GM.isAt(GM.me(), place) ? 'You’re here' : GM.fromMe(place) + ' away'}</p></div>
        <button class="icb" aria-label="Close" onClick=${() => GM.set({ sel: null })}><${Icon} n="x" /></button>
      </header>`
    if (S.list && S.list.at === 'card') return html`<article class="card spot listing" data-card aria-label="Who goes here">${head}<${GM.People} dest=${place} /><${GM.Picks} dest=${place} /></article>`
    return html`<article class="card spot" data-card aria-label=${`Near ${title}`}>
      ${head}
      <div class="card-body"><div class="tiles">
        <${Tile} icon="map-pin-plus" label="Add pin" onClick=${() => GM.addPin(sel)} />
        ${GM.live() && html`<${Tile} icon="navigation" label=${tracked ? 'Tracking' : 'Track'} on=${tracked} cls="track" onClick=${() => GM.toggleTrack(sel)} />`}
        ${GM.live() && GM.friends().length > 0 && html`<${Tile} icon="radio" label="Ping" onClick=${() => GM.ping(place)} />`}
      </div></div>
      <${GM.Strip} place=${place} />
    </article>`
  }

  GM.Card = () => {
    const sel = S.sel
    const key = sel && (sel.type === 'person' ? 'p' + sel.id : sel.id || sel.u + ',' + sel.v)
    // Opened with the keyboard or a controller, the card is where you go on.
    useEffect(() => { const el = key && GM.byKeys && !(S.list && S.list.at === 'card') && document.querySelector('[data-card] .tile, [data-card] .btn'); if (el) el.focus() }, [key])
    if (!sel) return null
    if (sel.type === 'pin') return html`<${GM.PinCard} key=${key} sel=${sel} />`
    if (sel.type === 'person') return html`<${GM.PersonCard} key=${key} id=${sel.id} />`
    if (sel.type === 'crowd') return html`<${GM.CrowdCard} key=${key} sel=${sel} />`
    return html`<${GM.SpotCard} key=${key} sel=${sel} />`
  }
})()
