// Everybody in one list, for when there are more people than fit in a row. It unfolds from where
// you needed somebody: out of the row at the bottom, or on the card of a place.
;(() => {
  const { html, useEffect, useLayoutEffect, useMemo, useRef, useState } = window.htmPreact
  const S = GM.S
  const { Icon, Token, Many, Name, Ring, Mark, Help, Seg, Kbd, off } = GM.UI

  // ---------- finding somebody ----------
  // Soren finds Søren, and mila finds Мила: not everybody has those letters on the keyboard.
  const SOUNDS = {
    ø: 'o', ł: 'l', đ: 'd', ð: 'd', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th', ı: 'i',
    а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'i', і: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  }
  const plain = (text) => text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\x00-\x7f]/g, (c) => SOUNDS[c] ?? c)
  // The start of a name counts most, then the start of a word. Between equals the likely person stays first.
  GM.findPeople = (q, people = [...GM.likely(), ...GM.herd()]) => {
    const words = plain(q).split(/\s+/).filter(Boolean)
    const fit = (p) => {
      const name = plain(GM.name(p))
      let s = GM.canMove(p) ? 0.5 : 0.1
      for (const w of words) {
        const i = name.indexOf(w)
        if (i < 0) return 0
        s += i === 0 ? 3 : /[^\p{L}\p{N}]/u.test(name[i - 1]) ? 2 : 1
      }
      return s
    }
    return people.map((p) => [fit(p), p]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, p]) => p)
  }

  // ---------- what to do with somebody ----------
  const WHY = { left: 'Left the game', loading: 'Still loading in', dead: 'Dead', app: 'No Game Maps' }
  GM.orderText = (p) => ({ follow: 'Following you', stay: 'Waiting here', rest: 'Taking a break', clear: 'Clearing trees', build: 'Building', spot: 'Going where you pointed' })[p.order] || p.order.replace('get ', 'Getting ')

  // What to say about somebody, and the one thing to do with them now. The same in the row and in the list.
  GM.deal = (p, dest) => {
    const name = GM.name(p)
    const why = GM.cant(p)
    const at = GM.isAt(p, dest.me ? GM.me() : dest)
    const far = GM.fromMe(p)
    const m = S.moves[p.id]
    const verb = dest.me ? 'Bring' : 'Send'
    if (why) return { text: WHY[why], tone: 'dim', act: dest.me && why !== 'left' && why !== 'loading' ? { label: 'Go to', name: `Go to ${name}`, off: at, run: () => GM.goTo(p.id) } : null }
    const busy = !!m && (m.state === 'asked' || m.state === 'countdown')
    if (m && (busy || dest.me || GM.sameDest(m.dest, dest))) {
      const no = m.state === 'declined' || m.state === 'noanswer'
      const text = { asked: 'Asked', countdown: `${m.dest.me ? 'Coming' : 'Going'} in ${m.left}`, declined: 'Said no', noanswer: 'No answer', walking: 'On the way', arrived: m.dest.me ? 'With you' : m.dest.back ? 'Back there' : 'Arrived' }[m.state]
      const said = { text, tone: no ? 'state no' : 'state', busy }
      if (busy) return { ...said, act: { label: 'Cancel', name: `Cancel, leave ${name} there`, run: () => GM.cancelMove(p.id) } }
      if (no) return { ...said, act: { label: 'Ask again', name: `Ask ${name} again`, run: () => GM.move(p.id, m.dest) } }
      if (m.state === 'arrived' && S.sendBack[p.id] && !p.companion) return { ...said, act: { label: 'Send back', icon: 'undo-2', name: `Send ${name} back`, run: () => GM.sendBack(p.id) } }
      if (!dest.me) return { ...said, act: { label: verb, name: `${verb} ${name}`, off: true } }
      if (!p.companion) return { ...said, act: { label: verb, name: `${verb} ${name}`, off: at, run: () => GM.bring(p.id) } }
      return { ...said, act: follow(p) }
    }
    const text = at ? (dest.me ? 'With you' : 'There already') : far
    if (p.companion) {
      const act = dest.me ? follow(p) : { label: verb, name: `${verb} ${name}`, off: at, run: () => GM.move(p.id, dest) }
      if (GM.hurt(p)) return { text: `Health ${p.bars[0][1]}`, more: 'needs help', tone: 'state no', act }
      return { text, more: p.order === 'follow' ? '' : GM.orderText(p).toLowerCase(), tone: 'dim', act }
    }
    return { text, more: at ? '' : GM.areaNear(GM.game(), p.u, p.v, p.layer), tone: 'dim', act: { label: verb, name: `${verb} ${name}`, main: true, off: at, run: () => GM.move(p.id, dest) } }
  }
  const follow = (p) => ({ label: p.order === 'follow' ? 'Following' : 'Follow me', name: `${GM.name(p)}, follow me`, on: p.order === 'follow', run: () => GM.order(p.id, 'follow') })

  // ---------- the order ----------
  // Who you moved lately comes first, then everybody by name. Made once when the list opens, so nobody
  // changes places while you look.
  const arrange = (only, people) => {
    const out = []
    const add = (title, list) => { if (list.length) out.push({ title, ids: list.map((p) => p.id) }) }
    const herd = people.filter((p) => p.companion).sort((a, b) => GM.hurt(b) - GM.hurt(a))
    if (only === 'answers') {
      const by = (...states) => people.filter((p) => states.includes(S.trip.at[p.id]))
      add('Waiting', by('asked', 'countdown', 'walking'))
      add('Said no', by('declined'))
      add('No answer', by('noanswer'))
      add(S.trip.back ? 'Went back' : 'Arrived', by('arrived'))
      return out
    }
    const friends = people.filter((p) => !p.companion)
    const can = friends.filter(GM.canMove)
    const cannot = friends.filter((p) => !GM.canMove(p))
    if (only === 'herd') add('', herd)
    else if (only === 'cannot') add('Can’t be moved', cannot)
    else {
      const recent = people.length > 9 ? can.filter((p) => p.last || p.keep).slice(0, 6) : []
      if (people.length <= 9) add('', [...can, ...herd, ...cannot])
      else {
        add('Recent', recent)
        add(recent.length ? 'Everyone else' : '', can.filter((p) => !recent.includes(p)).sort(GM.byName))
        add(`${herd.length} Kelvins`, herd)
        add('Can’t be moved', cannot)
      }
    }
    return out
  }

  // ---------- one person ----------
  const Row = ({ p, dest, stop, first }) => {
    const d = GM.deal(p, dest)
    const name = GM.name(p)
    const can = GM.canMove(p)
    const picked = S.picked.includes(p.id)
    const tab = stop ? 0 : -1
    return html`<div class=${`who${picked ? ' picked' : ''}${can ? '' : ' cannot'}`} role="row" data-id=${p.id}>
      <span role="gridcell" class="who-main"><button class="who-pick" role="checkbox" aria-checked=${String(picked)} aria-label=${`Pick ${name}`} aria-describedby=${'who-' + p.id} tabindex=${tab} title=${name}
        onPointerDown=${(e) => can && e.pointerType === 'mouse' && GM.startDrag(e, p.id)} onClick=${() => GM.pick(p.id)} ...${off(!can)}>
        <i class="box">${picked && html`<${Icon} n="check" s />`}</i>
        <${Token} p=${p} size=${3.4}><${Ring} move=${S.moves[p.id]} /><${Mark} move=${S.moves[p.id]} /><${Help} people=${[p]} /><//>
        <span class="who-text"><b class="clip"><${Name} p=${p} /></b><span id=${'who-' + p.id} class=${`who-now ${d.tone}`}><span>${d.text}</span>${d.more && html`<span class="clip">, ${d.more}</span>`}</span></span>
      </button></span>
      ${d.act && html`<span role="gridcell"><button class=${d.act.main ? 'btn small bring' : 'btn small'} tabindex=${tab} aria-label=${d.act.name} aria-pressed=${d.act.on == null ? undefined : String(d.act.on)} onClick=${d.act.run} ...${off(d.act.off)}><span class="clip">${d.act.label}</span>${first && d.act.main && !d.act.off && html`<kbd class="kbd" aria-label="Enter"><${Icon} n="corner-down-left" s /></kbd>`}</button></span>`}
      <span role="gridcell"><button class="icb small" tabindex=${tab} aria-label=${`Show ${name} on the map`} onClick=${() => GM.show(p.id)} ...${off(p.state === 'loading' || p.left)}><${Icon} n="crosshair" s /></button></span>
    </div>`
  }

  // ---------- the list ----------
  // dest: where they would go. ids: only these people. except: somebody who is the place themselves.
  GM.People = ({ dest, ids, except }) => {
    GM.useLive()
    const l = S.list
    const onCard = l.at === 'card'
    const box = useRef()
    const field = useRef()
    const [below, setBelow] = useState(0)
    const [at, setAt] = useState(null)
    const { people } = GM.game()
    const everybody = (ids ? ids.map((id) => people[id]).filter(Boolean) : [...GM.likely(), ...GM.herd()]).filter((p) => p.id !== except)
    const plan = useMemo(() => arrange(l.only, everybody), [l.only, S.trip && S.trip.id])
    const known = plan.flatMap((s) => s.ids)
    const late = l.only === 'all' ? everybody.filter((p) => !known.includes(p.id)).map((p) => p.id) : []
    const q = l.q.trim()
    const sections = q
      ? [{ title: '', ids: GM.findPeople(q, [...known, ...late].map((id) => people[id]).filter(Boolean)).map((p) => p.id) }]
      : [...plan, ...(late.length ? [{ title: 'Just joined', ids: late }] : [])]
    const shown = sections.flatMap((s) => s.ids).map((id) => people[id]).filter(Boolean)
    const movable = shown.filter(GM.canMove).map((p) => p.id)
    const all = movable.length > 0 && movable.every((id) => S.picked.includes(id))
    const herd = GM.herd()
    const tab = shown.some((p) => p.id === at) ? at : shown[0] && shown[0].id
    const searching = !ids || everybody.length > 9

    const from = useMemo(() => document.activeElement, [])
    useEffect(() => {
      (field.current || box.current.querySelector(GM.READY)).focus()
      // Closed with the keyboard, you are back where you opened it, unless something else opened meanwhile.
      return () => GM.byKeys && setTimeout(() => {
        const back = from.isConnected ? from : from.id && document.getElementById(from.id)
        if (back && document.activeElement === document.body) back.focus()
      }, 60)
    }, [])
    useEffect(() => { box.current.scrollTop = 0 }, [q, l.only])
    // How many are further down, said in words: a scrollbar alone is easy to miss.
    const look = () => { const el = box.current; const end = el.scrollTop + el.clientHeight; setBelow([...el.querySelectorAll('.who')].filter((r) => r.offsetTop + r.offsetHeight * 0.6 > end).length) }
    useLayoutEffect(look)
    useEffect(() => { const size = new ResizeObserver(look); size.observe(box.current); return () => size.disconnect() }, [])

    const type = (value) => GM.set({ list: { ...S.list, q: value } }, true)
    const enter = (e) => {
      if (e.key === 'ArrowDown') { const el = box.current.querySelector('.who ' + GM.READY); if (el) { e.preventDefault(); el.focus() } }
      if (e.key !== 'Enter' || !shown.length) return
      const d = GM.deal(shown[0], dest)
      if (!d.act || d.act.off || d.busy) return GM.show(shown[0].id)
      d.act.run()
      if (!ids) GM.closeList()
    }
    // Typing a name works from anywhere in the list.
    const keys = (e) => {
      if (!field.current || e.target === field.current || e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.altKey || e.metaKey) return
      e.stopPropagation()
      field.current.focus()
    }
    const pickAll = () => GM.set({ picked: all ? S.picked.filter((id) => !movable.includes(id)) : [...new Set([...S.picked, ...movable])] }, true)
    return html`<section class=${onCard ? 'people on-card' : 'people'} aria-label="People" onKeyDown=${keys}>
      <header class="people-top">
        ${onCard && !ids && html`<button class="icb" aria-label="Back to the card" onClick=${GM.closeList}><${Icon} n="arrow-left" /></button>`}
        ${searching && html`<label class="field"><${Icon} n="search" /><input ref=${field} type="text" spellcheck=${false} autocomplete="off" placeholder="Find a person" aria-label="Find a person" value=${l.q} onInput=${(e) => type(e.currentTarget.value)} onKeyDown=${enter} />
          ${l.q && html`<button class="icb small" aria-label="Clear" onClick=${() => { type(''); field.current.focus() }}><${Icon} n="x" s /></button>`}</label>`}
        ${!onCard && (herd.length > 1 || S.trip) && html`<${Seg} label="Who to show" value=${l.only} set=${(only) => GM.set({ list: { ...S.list, only, q: '' } }, true)} options=${[['all', 'Everyone'], herd.length > 1 && ['herd', `${herd.length} Kelvins`], S.trip && ['answers', 'Answers']].filter(Boolean)} />`}
        ${!onCard && html`<span class="grow" />`}
        ${l.only === 'herd' && !onCard
          ? html`<button class="btn small" aria-label=${`All follow me, ${herd.length} ${herd[0].name}s`} onClick=${() => herd.forEach((p) => GM.order(p.id, 'follow'))}>All follow me</button><button class="btn small" aria-label=${`All stay here, ${herd.length} ${herd[0].name}s`} onClick=${() => herd.forEach((p) => GM.order(p.id, 'stay'))}>All stay here</button>`
          : movable.length > 1 && html`<button class="btn small plain" onClick=${pickAll}>${all ? 'Pick nobody' : q ? `Pick these ${movable.length}` : `Pick all ${movable.length}`}</button>`}
        ${!onCard && html`<button class="icb" aria-label="Close the list" onClick=${GM.closeList}><${Icon} n="x" /></button>`}
      </header>
      <div class="people-list scroll" ref=${box} role="grid" aria-label="People. Arrow keys move between them" onScroll=${look} onFocusIn=${(e) => { const r = e.target.closest('.who'); if (r) setAt(r.dataset.id) }}>
        ${sections.map((s) => html`<div class=${q ? 'people-group found' : 'people-group'} role="rowgroup" key=${s.title || 'all'} aria-label=${s.title || undefined}>
          ${s.title && html`<h3>${s.title}</h3>`}
          ${s.ids.map((id) => people[id]).filter(Boolean).map((p) => html`<${Row} key=${p.id} p=${p} dest=${dest} stop=${p.id === tab} first=${q && p === shown[0]} />`)}
        </div>`)}
        ${!shown.length && html`<div class="empty"><b>Nobody called “${q}”</b><p class="dim">Try a shorter part of the name.</p></div>`}
      </div>
      ${below > 0 && html`<div class="people-more"><button tabindex="-1" onClick=${() => box.current.scrollBy({ top: box.current.clientHeight * 0.8, behavior: GM.calm() ? 'auto' : 'smooth' })}>${below} more below<${Icon} n="chevron-down" s /></button></div>`}
    </section>`
  }

  // ---------- picked people ----------
  // They stay picked until they go somewhere, so you can look for a place first.
  GM.Picks = ({ dest }) => {
    const people = S.picked.map((id) => GM.game().people[id]).filter(Boolean)
    if (!people.length) return null
    const n = people.length
    const w = GM.who(people, dest)
    return html`<div class="ask picks" role="group" aria-label="Picked people">
      <${Many} people=${people} size=${3.6} />
      <div class="ask-text"><b>${n} picked</b><span class="dim clip">${GM.names(people)}</span></div>
      <button class="btn plain" onClick=${() => GM.set({ picked: [] }, true)}>Pick nobody</button>
      ${dest.me && html`<button class="btn" aria-label=${`Send ${GM.names(people)} to a place`} onClick=${() => GM.sendTo(S.picked)}><${Icon} n="map-pin" s />Send to…</button>`}
      <button class="btn solid" aria-label=${`${dest.me ? 'Bring' : 'Send'} ${GM.names(people)}`} onClick=${() => { GM.moveSome(S.picked, dest); if (S.list && S.list.at === 'tray') GM.closeList() }} ...${off(!w.go.length)}>${dest.me ? `Bring ${n}` : `Send ${n} here`}</button>
    </div>`
  }
})()
