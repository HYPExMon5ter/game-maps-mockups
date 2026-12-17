// The legend: what each symbol means, whether it shows, how much is left, and search.
;(() => {
  const { html, useEffect, useRef, useState } = window.htmPreact
  const S = GM.S
  const { Icon, Pin, Switch, Slider, Token, Name, Ring, Mark, Help, Kbd, off } = GM.UI

  // ---------- kinds inside a category ----------
  const kindCache = new Map()
  GM.kinds = (cat) => {
    const g = GM.game()
    const key = g.id + cat.id
    if (kindCache.has(key)) return kindCache.get(key)
    const by = new Map()
    for (const p of g.pins) if (p.category === cat.id) { if (!by.has(p.name)) by.set(p.name, []); by.get(p.name).push(p) }
    const list = [...by].map(([name, pins]) => ({ name, pins })).sort((a, b) => b.pins.length - a.pins.length || a.name.localeCompare(b.name))
    const n = list.reduce((t, k) => t + k.pins.length, 0)
    const out = list.length > 1 && n / list.length >= 2.1 ? list : []
    kindCache.set(key, out)
    return out
  }
  GM.progress = (cat) => {
    const g = GM.game()
    let n = 0
    let m = 0
    for (const p of g.pins) if (p.category === cat.id) { m++; if (g.found.has(p.id)) n++ }
    return { found: m < cat.total ? Math.round((n / m) * cat.total) : n, total: cat.total }
  }
  const num = (n) => n.toLocaleString('en-US')

  // ---------- search ----------
  GM.search = (q) => {
    const g = GM.game()
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return null
    const score = (name) => {
      const n = name.toLowerCase()
      let s = 0
      for (const w of words) { const i = n.indexOf(w); if (i < 0) return -1; s += i === 0 ? 4 : /[\s:(]/.test(n[i - 1]) ? 3 : 1 }
      return s - n.length / 400
    }
    const kinds = new Map()
    for (const p of g.pins) {
      if (!GM.known(p)) continue
      const s = score(p.name)
      if (s < 0) continue
      const key = GM.kindKey(p)
      if (!kinds.has(key)) kinds.set(key, { key, name: p.name, cat: g.cat.get(p.category), pins: [], score: s + (g.cat.get(p.category).visible ? 0.3 : 0) })
      kinds.get(key).pins.push(p)
    }
    const things = [...kinds.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    const inside = things.length < 3 ? g.pins.filter((p) => p.description && GM.known(p) && score(p.name) < 0 && score(p.description) >= 0).slice(0, 4).map((p) => ({ key: p.id, name: p.name, cat: g.cat.get(p.category), pins: [p], why: p.description.split('\n').find((l) => words.every((w) => l.toLowerCase().includes(w))) || p.description.split('\n')[0] })) : []
    return {
      people: GM.live() ? GM.findPeople(q) : [],
      cats: g.categories.filter((c) => score(c.name) >= 0 && c.total),
      things: things.slice(0, 9),
      more: Math.max(0, things.length - 9),
      inside,
      settings: q.length > 2 && GM.findSettings ? GM.findSettings(q).slice(0, 4) : [],
    }
  }

  const left = (pins) => pins.filter((p) => !GM.game().found.has(p.id))

  const Result = ({ t, first }) => {
    const open = left(t.pins)
    const near = GM.nearest((p) => t.pins.includes(p))
    const tracked = S.track[S.game]
    const on = tracked && tracked.type === 'pin' && t.pins.some((p) => p.id === tracked.id)
    const show = () => {
      const p = near || t.pins[0]
      if (p.layer !== GM.layer()) GM.setLayer(p.layer)
      GM.game().visible[p.category] = true
      GM.set({ sel: { type: 'pin', id: p.id }, solo: S.solo && !S.solo.cats.includes(p.category) ? null : S.solo })
      if (GM.view) GM.view.flyTo(p, Math.max(GM.view.k, GM.view.w * 3))
    }
    const kind = GM.shortKind(t.cat.id, t.cat.name)
    const what = t.why || (t.pins.length > 1 ? (open.length ? `${open.length} left` : 'All found') : open.length ? kind : `${kind}, found`)
    return html`<li class=${first ? 'result first' : 'result'}>
      <button class="result-main" onClick=${show}>
        <${Pin} pin=${t.pins[0]} r=${11} />
        <span class="grow">
          <b>${t.name}</b>
          <span class="dim">${what}${near && GM.live() ? `, ${t.pins.length > 1 ? 'nearest ' : ''}${GM.fromMe(near)}` : near && near.layer !== GM.layer() ? `, ${GM.fromMe(near)}` : ''}</span>
        </span>
      </button>
      <div class="result-acts">
        ${near && html`<button class=${on ? 'btn small on' : first ? 'btn small solid' : 'btn small'} onClick=${() => GM.trackNearest((p) => t.pins.includes(p), true)}>${on ? 'Tracking' : t.pins.length > 1 ? 'Track nearest' : 'Track'}${first && !on ? html`<kbd class="kbd" aria-label="Enter"><${Icon} n="corner-down-left" s /></kbd>` : null}</button>`}
        ${t.pins.length > 1 && html`<button class="btn small" aria-pressed=${String(S.solo && S.solo.kind === t.name)} onClick=${() => GM.soloKind(t.cat.id, t.name)}>Only these</button>`}
      </div>
    </li>`
  }

  const Person = ({ p }) => {
    const d = GM.deal(p, GM.HERE)
    const name = GM.name(p)
    return html`<li class="result">
      <button class="result-main" aria-label=${`Show ${name} on the map`} onClick=${() => GM.show(p.id)}><${Token} p=${p} size=${3}><${Ring} move=${S.moves[p.id]} /><${Mark} move=${S.moves[p.id]} /><${Help} people=${[p]} /><//><span class="grow"><b class="clip"><${Name} p=${p} /></b><span class=${d.tone}>${d.text}</span></span></button>
      <div class="result-acts">${d.act && d.act.label !== 'Go to' && html`<button class="btn small" aria-label=${d.act.name} onClick=${d.act.run} ...${off(d.act.off)}>${d.act.label}</button>`}<button class="btn small" aria-label=${`Go to ${name}`} onClick=${() => GM.goTo(p.id)} ...${off(GM.isAt(p, GM.me()))}>Go to</button></div>
    </li>`
  }

  const Results = () => {
    const r = GM.search(S.search)
    if (!r) return null
    const none = !r.people.length && !r.cats.length && !r.things.length && !r.inside.length && !r.settings.length
    let first = true
    const isFirst = () => (first ? !(first = false) : false)
    return html`<div class="results scroll">
      ${none && html`<div class="empty"><b>Nothing called “${S.search}”</b><p class="dim">${S.cfg.fog ? 'Places you haven’t been to are hidden, also here.' : 'Try a shorter word, or part of the name.'}</p></div>`}
      ${r.people.length > 0 && html`<ul>${r.people.slice(0, GM.hasList() ? 3 : 4).map((p) => html`<${Person} key=${p.id} p=${p} />`)}</ul>`}
      ${r.people.length > 3 && GM.hasList() && html`<button class="btn small all-people" onClick=${() => GM.openList('tray', { q: S.search })}><${Icon} n="users" s />All ${r.people.length} people</button>`}
      ${r.things.length > 0 && html`<ul>${r.things.map((t) => html`<${Result} key=${t.key} t=${t} first=${isFirst()} />`)}</ul>`}
      ${r.more > 0 && html`<p class="dim more">${r.more} more. Type a bit more to narrow it down.</p>`}
      ${r.inside.length > 0 && html`<h3 class="res-head">Mentioned at</h3><ul>${r.inside.map((t) => html`<${Result} key=${t.key} t=${t} />`)}</ul>`}
      ${r.cats.length > 0 && html`<h3 class="res-head">Categories</h3><ul>${r.cats.map((c) => html`<${Cat} key=${c.id} c=${c} />`)}</ul>`}
      ${r.settings.length > 0 && html`<h3 class="res-head">Settings</h3><div class="res-settings">${r.settings.map((s) => html`<${GM.Setting} key=${s.id} s=${s} />`)}</div>`}
    </div>`
  }

  // ---------- rows ----------
  // The whole row is the target; the small buttons on it act alone.
  const alone = (fn) => (e) => { e.stopPropagation(); fn(e) }
  const Cat = ({ c }) => {
    const kinds = GM.kinds(c)
    const shown = GM.catShown(c.id)
    const only = S.solo && S.solo.cats[0] === c.id && S.solo.cats.length === 1 && !S.solo.kind && !S.solo.view
    const open = S.openCat[S.game + c.id]
    const p = GM.progress(c)
    return html`<li class=${`cat${shown ? '' : ' off'}${only ? ' only' : ''}`}>
      <div class="cat-row" onClick=${() => GM.soloCat(c.id)}>
        <button class="cat-main" aria-pressed=${String(!!only)} aria-label=${only ? `Only ${c.name}. Back to what was shown before` : `Show only ${c.name}`}><${Pin} cat=${c} /><span class="nm">${c.name}</span></button>
        ${kinds.length > 0 && html`<button class="kinds-btn" aria-expanded=${String(!!open)} aria-label=${`Kinds of ${c.name}`} onClick=${alone(() => GM.set({ openCat: { ...S.openCat, [S.game + c.id]: !open } }))}><${Icon} n=${open ? 'chevron-up' : 'chevron-down'} s /></button>`}
        <span class="ct">${p.found ? html`<b>${num(p.found)}</b>/${num(p.total)}` : num(p.total)}</span><span class="only-hint" aria-hidden="true">Only</span>
        <button class="icb small eye" aria-pressed=${String(!!shown)} aria-label=${`Show ${c.name}`} onClick=${alone(() => GM.toggleCat(c.id))}><${Icon} n=${shown ? 'eye' : 'eye-off'} s /></button>
      </div>
      ${open && html`<ul class="kinds">${kinds.map((k) => html`<${Kind} key=${k.name} c=${c} k=${k} />`)}</ul>`}
    </li>`
  }

  const Kind = ({ c, k }) => {
    const only = S.solo && S.solo.kind === k.name
    const n = left(k.pins).length
    const thin = k.pins.length < c.total && c.total > 600
    return html`<li class=${only ? 'cat-row only' : 'cat-row'} onClick=${() => GM.soloKind(c.id, k.name)}>
      <button class="cat-main" aria-pressed=${String(!!only)} aria-label=${only ? `Only ${k.name}. Back to what was shown before` : `Show only ${k.name}`}><${Pin} pin=${k.pins[0]} r=${8} /><span class="nm">${k.name}</span></button>
      <span class="ct">${thin ? '' : n}</span><span class="only-hint" aria-hidden="true">Only</span>
      ${GM.live() && html`<button class="icb small" aria-label=${`Track the nearest ${k.name}`} data-tip="Track nearest" onClick=${alone(() => GM.trackNearest((p) => p.category === c.id && p.name === k.name))}><${Icon} n="navigation" s /></button>`}
    </li>`
  }

  const KeyItems = () => {
    const g = GM.game()
    const open = S.openCat[S.game + 'list']
    const done = g.checklist.filter((c) => c.done).length
    return html`<li class="cat">
      <div class="cat-row plain-row" onClick=${() => GM.set({ openCat: { ...S.openCat, [S.game + 'list']: !open } })}>
        <button class="cat-main" aria-expanded=${String(!!open)}><span class="pin" style="width:2.56rem;height:2.56rem"><${Icon} n="list-checks" /></span><span class="nm">Key items checklist</span></button>
        <span class="ct"><b>${done}</b>/${g.checklist.length}</span><span class="icb small" aria-hidden="true"><${Icon} n=${open ? 'chevron-up' : 'chevron-down'} s /></span>
      </div>
      ${open && html`<ul class="kinds checks">${g.checklist.map((c) => html`<li class=${c.done ? 'cat-row done' : 'cat-row'} key=${c.name}>
        <button class="cat-main" role="checkbox" aria-checked=${String(!!c.done)} onClick=${() => { c.done = !c.done; GM.set({}) }}><span class="box">${c.done && html`<${Icon} n="check" s />`}</span><span class="nm">${c.name}</span></button>
        <button class="icb small" aria-label=${`Track ${c.name}`} data-tip="Track" onClick=${() => GM.trackNearest((p) => c.pins.includes(p.name), true)}><${Icon} n="navigation" s /></button>
      </li>`)}</ul>`}
    </li>`
  }

  const Extra = ({ name, icon, on, set }) => html`<li class=${on ? 'cat' : 'cat off'}><div class="cat-row plain-row" onClick=${() => set(!on)}>
    <span class="cat-main"><span class="pin" style="width:2.56rem;height:2.56rem"><${Icon} n=${icon} /></span><span class="nm">${name}</span></span>
    <button class="icb small eye" aria-pressed=${String(!!on)} aria-label=${`Show ${name}`}><${Icon} n=${on ? 'eye' : 'eye-off'} s /></button>
  </div></li>`

  const Cats = () => {
    const g = GM.game()
    const c = S.cfg
    return html`<div class="cats scroll">
      ${g.groups.map((gr) => {
        const shut = S.closedGroup[S.game + gr.id]
        const any = gr.categories.some((id) => GM.catShown(id))
        return html`<section key=${gr.id} class=${S.solo ? 'group soloing' : 'group'}>
          <header>
            <button class="group-name" aria-expanded=${String(!shut)} onClick=${() => GM.set({ closedGroup: { ...S.closedGroup, [S.game + gr.id]: !shut } })}>${gr.name}<${Icon} n=${shut ? 'chevron-right' : 'chevron-down'} s /></button>
            <button class="group-all" onClick=${() => GM.toggleGroup(gr)}>${any ? 'Hide' : 'Show'}<span class="sr"> everything in ${gr.name}</span></button>
          </header>
          ${!shut && html`<ul>
            ${gr.categories.map((id) => g.cat.get(id)).filter((x) => x && (x.total || x.id === 'custom')).map((x) => html`<${Cat} key=${x.id} c=${x} />`)}
            ${gr.id === 'mine' && g.checklist.length > 0 && html`<${KeyItems} />`}
            ${gr.id === 'mine' && GM.live() && html`<${Extra} name="Your trail" icon="footprints" on=${c.trail} set=${(v) => GM.config({ trail: v })} /><${Extra} name="Creatures near you" icon="paw-print" on=${c.near} set=${(v) => GM.config({ near: v })} />`}
          </ul>`}
        </section>`
      })}
    </div>`
  }

  // ---------- the column ----------
  const Views = () => {
    const list = S.views.filter((v) => v.game === S.game)
    return html`<div class="pop views" role="menu">
      <p class="pop-title">Saved views</p>
      ${list.map((v) => html`<button key=${v.id} class="item" role="menuitem" onClick=${() => { GM.applyView(v); GM.set({ pop: null }) }}><${Icon} n="bookmark" /><span class="grow clip">${v.name}</span>${S.solo && S.solo.view === v.id && html`<${Icon} n="check" s />`}</button>`)}
      ${!list.length && html`<p class="dim">Save what is shown now, and get it back with one click.</p>`}
      <button class="btn wide" onClick=${() => { GM.saveView(); GM.set({ pop: null }) }}><${Icon} n="plus" s /> Save what is shown now</button>
    </div>`
  }

  GM.focusSearch = () => {
    if (!GM.legendShown()) GM.set({ legend: true, panel: null })
    setTimeout(() => { const el = document.querySelector('.legend .field input'); if (el) { el.focus(); el.select() } }, 0)
  }

  GM.Legend = () => {
    const g = GM.game()
    const box = useRef()
    const enter = (e) => {
      if (e.key === 'Enter') {
        const r = GM.search(S.search)
        const t = r && (r.things[0] || r.inside[0])
        if (t) { GM.trackNearest((p) => t.pins.includes(p), true); box.current.blur() }
        else if (r && r.people[0]) GM.show(r.people[0].id)
      }
      if (e.key === 'ArrowDown') { const el = document.querySelector('.results button'); if (el) { el.focus(); e.preventDefault() } }
    }
    // While only some things show, the count is about those.
    const some = S.solo && S.solo.cats.some((id) => id !== 'custom')
    const findable = g.categories.filter((c) => c.id !== 'custom' && (some ? S.solo.cats.includes(c.id) : c.visible))
    const kind = some && S.solo.kind && GM.kinds(g.cat.get(S.solo.cats[0])).find((k) => k.name === S.solo.kind)
    const sum = kind
      ? { found: kind.pins.length - left(kind.pins).length, total: kind.pins.length }
      : findable.map((c) => GM.progress(c)).reduce((a, b) => ({ found: a.found + b.found, total: a.total + b.total }), { found: 0, total: 0 })
    return html`<aside class="legend" aria-label="Legend">
      <div class="legend-top">
        <label class="field"><${Icon} n="search" /><input ref=${box} type="text" spellcheck=${false} autocomplete="off" placeholder="Find anything" aria-label="Find anything on this map" value=${S.search} onInput=${(e) => GM.set({ search: e.currentTarget.value })} onKeyDown=${enter} />
          ${S.search ? html`<button class="icb small" aria-label="Clear the search" onClick=${() => { GM.set({ search: '' }); box.current.focus() }}><${Icon} n="x" s /></button>` : html`<${Kbd}>/<//>`}</label>
        ${!S.search && html`<div class="legend-bar">
          ${S.solo
            ? html`<button class="btn small solid" onClick=${() => GM.set({ solo: null })}><${Icon} n="undo-2" s />Back to all</button><span class="grow" />`
            : html`<button class="btn small plain" onClick=${() => GM.showAll(true)}>Show all</button><button class="btn small plain" onClick=${() => GM.showAll(false)}>Hide all</button><span class="grow" />`}
          <span class="anchor"><button class="btn small plain" aria-haspopup="menu" aria-expanded=${String(S.pop === 'views')} onClick=${() => GM.set({ pop: S.pop === 'views' ? null : 'views' })}>Views<${Icon} n="chevron-down" s /></button>${S.pop === 'views' && html`<${Views} />`}</span>
        </div>`}
      </div>
      ${S.search ? html`<${Results} />` : html`<${Cats} />`}
      <div class="legend-foot">
        <div class="found-line"><span><b>${num(sum.found)}</b> of ${num(sum.total)} found</span><label class="row hide-found" for="hide-found">Hide found<${Switch} id="hide-found" label="Hide found" on=${S.cfg.hideFound} set=${(v) => GM.config({ hideFound: v })} /></label></div>
        <div class="bar" role="presentation"><i style=${`width:${(sum.found / sum.total) * 100}%`} /></div>
        <label class="size-line"><span>Pin size</span><${Slider} label="Pin size" min=${0.6} max=${1.6} step=${0.05} value=${S.cfg.pinSize} text=${Math.round(S.cfg.pinSize * 100) + '%'} set=${(v) => GM.config({ pinSize: v })} /></label>
      </div>
    </aside>`
  }
})()
