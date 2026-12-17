// Who goes where. Every place ends with the same row of people; the tray is that row for the one
// place that is always there: where you are. With more people than fit, a row keeps the ones you
// most likely want, and the others fold away into the list (list.js).
;(() => {
  const { html, useEffect, useLayoutEffect, useRef, useState } = window.htmPreact
  const S = GM.S
  const { Icon, Token, Many, Everyone, Faces, Name, Ring, Mark, Help, Switch, Kbd, off } = GM.UI
  const HERE = GM.HERE

  // From here on, finding somebody and picking several is worth a list.
  GM.hasList = () => GM.others().length > 4

  const DeepText = () => html`<span><b>The Abyss can kill you in seconds.</b> Go down only with gear that takes the pressure.</span>`
  const Sure = () => {
    // With the keyboard you start on the answer that changes nothing.
    const stay = useRef()
    useEffect(() => { if (GM.byKeys) stay.current.focus() }, [])
    return html`<div class="row"><button class="btn solid" onClick=${GM.sure}>${S.confirmDeep.ids ? 'Everyone goes anyway' : 'Teleport anyway'}</button><button ref=${stay} class="btn" onClick=${() => GM.set({ confirmDeep: null })}>Stay here</button></div>`
  }

  const hintFor = (p, move, there, place) => {
    if (move) {
      if (move.state === 'asked') return 'waiting'
      if (move.state === 'countdown') return `in ${move.left} s`
      if (move.state === 'declined') return 'said no'
      if (move.state === 'noanswer') return 'no answer'
      if (move.state === 'walking') return 'on the way'
    }
    if (there) return 'here'
    if (p.you) return ''
    if (p.companion) return 'walks'
    if (!p.app) return 'right away'
    return GM.asksFirst(p, place) ? 'asks first' : 'in 5 s'
  }
  // How it goes when you move many, before you do it.
  const outlook = (GM.outlook = (w) => [w.now && `${w.now} right away`, w.ask && `${w.ask} asked first`, w.cant && `${w.cant} can’t be moved`].filter(Boolean).join(', '))

  const PlayButton = () => {
    const g = GM.game()
    const starting = S.launcher.starting === g.app
    return html`<button class="btn small solid" disabled=${starting} onClick=${() => GM.play(g.app)}><${Icon} n="play" s />${starting ? 'Starting…' : 'Play'}</button>`
  }
  const isHere = (dest, place) => dest.u === place.u && dest.v === place.v
  // The warning shows where you clicked: on the open card, or else above the tray.
  const askedHere = () => {
    const open = S.confirmDeep && S.sel && S.sel.type !== 'person' && GM.place(S.sel)
    return !!open && isHere(S.confirmDeep.dest, open)
  }

  // ---------- the strip on every place ----------
  const Slot = ({ p, place }) => {
    const m = S.moves[p.id]
    const mine = m && !m.dest.me && isHere(m.dest, place) ? m : null
    const busy = mine && (mine.state === 'asked' || mine.state === 'countdown')
    const there = !busy && GM.isAt(p, place)
    const hint = hintFor(p, mine, there, place)
    const name = GM.name(p)
    return html`<button class=${there ? 'slot there' : 'slot'} title=${name}
      aria-label=${busy ? `${name}: ${hint}. Cancel` : there ? `${p.you ? 'You are' : name + ' is'} here` : `Teleport ${p.you ? 'yourself' : name} here${hint ? ', ' + hint : ''}`}
      onClick=${(e) => (e.ctrlKey && !p.you && GM.hasList() ? GM.pick(p.id) : busy ? GM.cancelMove(p.id) : GM.move(p.id, place))} ...${off(there)}>
      <${Token} p=${p} size=${4.6}><${Ring} move=${mine} /><${Mark} move=${mine} there=${there} /><${Help} people=${[p]} /><//>
      <b class="clip"><${Name} p=${p} /></b>
      <span class=${mine && (mine.state === 'declined' || mine.state === 'noanswer') ? 'hint no' : 'hint'}>${p.you && !there ? html`<${Kbd}>${S.keys.me}<//>` : hint}</span>
    </button>`
  }
  const FoldSlot = ({ id, people, name, label, hint, only = 'all' }) => html`<button id=${id} class="slot" aria-label=${`${name}. Open the list`} onClick=${() => GM.openList('card', { only })}>
    ${people.length ? html`<${Faces} people=${people} size=${2.9} />` :html`<span class="faces"><${Icon} n="list-checks" /></span>`}<b class="clip">${label}</b><span class="hint clip">${hint}</span>
  </button>`

  // You, the likely ones, a way to the others, and everyone. rows: how many lines of five it may take.
  let onStrip = null
  const stripPeople = (order, rows, except) => {
    const friends = order.map((id) => GM.game().people[id]).filter((p) => p && p.id !== except && GM.canMove(p))
    const herd = GM.herd().filter(GM.canMove)
    const space = 5 * rows - 2 - (GM.hasList() ? 1 : 0) - (S.picked.length ? 1 : 0)
    if (!GM.hasList() || friends.length + herd.length <= space) return { people: [...friends, ...herd], herd: [], more: [] }
    const fold = herd.length > 1
    const n = space - (herd.length ? 1 : 0)
    return { people: [...friends.slice(0, n), ...(fold ? [] : herd)], herd: fold ? herd : [], more: friends.slice(n) }
  }
  // The number keys follow what the open card shows: 1 is you, the number after the last is everyone.
  GM.numbers = () => [GM.me(), ...(onStrip || stripPeople(GM.likely().map((p) => p.id), 2).people)]

  GM.Strip = ({ place, title = 'Teleport here', except, rows = 2 }) => {
    const g = GM.game()
    // Nobody changes places on an open card, whoever you move.
    const order = useRef([])
    useEffect(() => () => { onStrip = null }, [])
    onStrip = null
    if (!S.cfg.teleport) return null
    if (!GM.running()) return html`<section class="strip"><p class="strip-off">Start ${g.name} to teleport here.</p><${PlayButton} /></section>`
    if (!GM.live()) return html`<section class="strip"><p class="strip-off">You can teleport in the world you play, ${g.world}.</p><button class="btn small" onClick=${() => GM.setWorld('a')}>Show ${g.world}</button></section>`
    if (askedHere()) return html`<section class="strip warn" role="alert"><p><${DeepText} /></p><${Sure} /></section>`
    const you = GM.me()
    const others = GM.others().filter((p) => p.id !== except)
    if (!others.length) {
      const there = GM.isAt(you, place)
      return html`<section class="strip"><button class="btn solid wide" onClick=${() => GM.move(you.id, place)} ...${off(there)}>${there ? 'You’re here' : title}${!there && html`<${Kbd}>${S.keys.me}<//>`}</button></section>`
    }
    for (const p of GM.likely()) if (!order.current.includes(p.id)) order.current.push(p.id)
    const { people, herd, more } = stripPeople(order.current, rows, except)
    onStrip = people
    const many = GM.hasList()
    const cannot = others.filter((p) => !GM.canMove(p))
    const w = GM.who(others, place)
    const all = w.go.length + (GM.isAt(you, place) ? 0 : 1)
    const soon = S.soon && !S.soon.dest.me && isHere(S.soon.dest, place) && S.soon
    const picked = S.picked.map((id) => g.people[id]).filter((p) => p && p.id !== except)
    const noApp = cannot.every((p) => GM.cant(p) === 'app')
    return html`<section class="strip">
      <h3>${title}${many && w.go.length > 0 && html`<span class="dim">${outlook({ now: w.now.length, ask: w.ask.length })}</span>`}</h3>
      <div class=${many ? 'slots many' : 'slots'}>
        ${[you, ...people].map((p) => html`<${Slot} key=${p.id} p=${p} place=${place} />`)}
        ${herd.length > 0 && html`<${FoldSlot} people=${herd} name=${`${herd.length} ${herd[0].name}s`} label=${`${herd.length} ${herd[0].name}s`} hint="walk" only="herd" />`}
        ${many && html`<${FoldSlot} id="card-more" people=${more} name=${more.length ? `${more.length} more people` : 'Pick several people'} label=${more.length ? `${more.length} more` : 'Pick'} hint=${more.length ? 'see all' : 'several'} />`}
        ${picked.length > 0 && html`<button class="slot" aria-label=${`Teleport ${GM.names(picked)} here`} onClick=${() => GM.moveSome(S.picked, place)}><${Many} people=${picked} size=${4.6} /><b class="clip">${picked.length} picked</b><span class="hint" /></button>`}
        ${soon
          ? html`<button class="slot everyone" aria-label="Stop, nobody has moved yet" onClick=${GM.stopSoon}><${Everyone} n=${soon.left} size=${4.6}><${Ring} move=${{ state: 'countdown', left: soon.left }} of=${3} /><//><b class="clip">Stop</b><span class="hint" /></button>`
          : w.there.length + w.go.length > 0 && html`<button class="slot everyone" aria-label=${!all ? 'Everyone is here' : many ? `Teleport everyone here: ${outlook({ now: w.now.length, ask: w.ask.length })}` : 'Teleport everyone here'} onClick=${() => GM.moveAll(place)} ...${off(!all)}><${Everyone} n=${all} size=${4.6} /><b class="clip">Everyone</b><span class="hint" /></button>`}
      </div>
      ${cannot.length > 0 && html`<p class="strip-note">${noApp && cannot.length < 4
        ? `${GM.names(cannot)} can’t be moved: this game needs Game Maps on ${cannot.length > 1 ? 'their computers' : 'the other computer'} too.`
        : html`${cannot.length} can’t be moved now. <button class="link" onClick=${() => GM.openList('card', { only: 'cannot' })}>See why</button>`}</p>`}
    </section>`
  }

  // ---------- the tray ----------
  const YouChip = () => {
    const y = GM.me()
    const t = GM.tracked()
    const past = S.history[S.game]
    const last = past[past.length - 1]
    const sel = { type: 'person', id: y.id }
    return html`<div class="chip you">
      <button class="chip-tok" data-drag=${y.id} aria-label="Show yourself on the map" onPointerDown=${(e) => GM.startDrag(e, y.id)} onClick=${() => { GM.centre(); GM.set({ sel }) }}><${Token} p=${y} /></button>
      <div class="chip-body">
        <div class="chip-name"><b class="clip">${y.name}</b><span class="dim clip">${GM.placeName(y)}</span></div>
        <div class="chip-acts">
          ${t && html`<button class=${t.layer === y.layer ? 'target' : 'target away'} aria-label=${`Tracking ${GM.shortName(t)}, ${GM.fromMe(t)}. Show it`} onClick=${() => { if (t.layer !== GM.layer()) GM.setLayer(t.layer); GM.set({ sel: t.sel }); GM.view && GM.view.reveal(t) }}><i class="dot" /><span class="clip">${GM.shortName(t)}</span><span class="far">${GM.fromMe(t)}</span></button>`}
          ${last && html`<button class="btn small back" aria-label=${`Go back to ${last.label}`} title=${`Back to ${last.label} (Backspace)`} onClick=${GM.back}><${Icon} n="undo-2" s /><span class="clip">${t ? 'Back' : `Back to ${last.label}`}</span>${!t && html`<${Kbd}>⌫<//>`}</button>`}
          ${!t && !last && html`<span class="dim">Nothing tracked</span>`}
        </div>
      </div>
    </div>`
  }

  const Friend = ({ p }) => {
    const m = S.moves[p.id]
    const d = GM.deal(p, HERE)
    const name = GM.name(p)
    const can = GM.canMove(p)
    const at = GM.isAt(p, GM.me())
    return html`<div class=${p.companion ? 'chip companion' : 'chip'}>
      <button class="chip-tok" aria-label=${`Show ${name} on the map`} title=${name} onPointerDown=${(e) => can && GM.startDrag(e, p.id)} onClick=${(e) => (e.ctrlKey && GM.hasList() && can ? GM.pick(p.id) : GM.show(p.id))}>
        <${Token} p=${p}><${Ring} move=${m} /><${Mark} move=${m} /><${Help} people=${[p]} /><//>
      </button>
      <div class="chip-body">
        <div class="chip-name"><b class="clip"><${Name} p=${p} /></b><span class=${d.tone} aria-live="polite">${d.text}</span></div>
        <div class="chip-acts">
          ${d.act && html`<button class=${d.act.main ? 'btn small bring' : 'btn small'} aria-label=${d.act.name} aria-pressed=${d.act.on == null ? undefined : String(d.act.on)} onClick=${d.act.run} ...${off(d.act.off)}>${d.act.icon && html`<${Icon} n=${d.act.icon} s />`}<span class="clip">${d.act.label}</span></button>`}
          ${d.tone === 'state no' && m && html`<button class="icb small plain" aria-label=${`Dismiss, ${name} stays there`} onClick=${() => GM.cancelMove(p.id)}><${Icon} n="x" s /></button>`}
          ${p.companion && html`<button class="btn small plain" aria-label=${`Orders for ${name}`} onClick=${() => GM.show(p.id)}>Orders</button>`}
          ${d.act && d.act.main && html`<button class="btn small plain" aria-label=${`Go to ${name}`} onClick=${() => GM.goTo(p.id)} ...${off(at)}>Go to</button>`}
        </div>
      </div>
    </div>`
  }

  // Faces that fold up into the list: the others, or all Kelvins together.
  const Fold = ({ id, people, name, label, only = 'all', bad }) => {
    const open = !!S.list && S.list.at === 'tray' && (S.list.only === 'herd') === (only === 'herd')
    return html`<button id=${id} class=${open ? 'fold on' : 'fold'} aria-expanded=${String(open)} aria-label=${`${name}. ${open ? 'Close' : 'Open'} the list of people`} title=${`Find a person (${S.keys.people})`} onClick=${() => (open ? GM.closeList() : GM.openList('tray', { only }))}>
      ${people.length ? html`<${Faces} people=${people} />` : html`<span class="faces"><${Icon} n="list-checks" /></span>`}
      <span class=${bad ? 'fold-text bad' : 'fold-text'}>${bad && html`<${Icon} n="heart" s />`}${label}<${Icon} n=${open ? 'chevron-down' : 'chevron-up'} s /></span>
    </button>`
  }

  const BringAll = ({ many }) => {
    const { soon } = S
    const look = many ? 'bring-all counted' : 'bring-all'
    if (soon && soon.dest.me) return html`<button class=${look} aria-label="Stop, nobody has moved yet" onClick=${GM.stopSoon}><${Everyone} n=${soon.left}><${Ring} move=${{ state: 'countdown', left: soon.left }} of=${3} /><//><span>Stop</span></button>`
    const w = GM.who(GM.others(), HERE)
    const asked = w.ask.length
    return html`<button class=${look} aria-label=${many ? `Bring everyone: ${outlook({ now: w.now.length, ask: asked, cant: w.cant.length }) || 'all here'}` : 'Bring everyone'} onClick=${GM.bringAll} ...${off(!w.go.length)}>
      <${Everyone} n=${w.go.length} />${many ? html`<span>Bring all${asked > 0 && html`<small class="dim">${asked} asked first</small>`}</span>` : html`<span>Bring<br />everyone</span>`}</button>`
  }

  // ---------- above the row ----------
  // What a friend wants, in words. Used here and over the game.
  GM.asking = (r) => {
    const name = GM.name(GM.game().people[r.from])
    return {
      title: r.kind === 'auto' ? `${name} is bringing you over in ${r.left}` : `${name} asks you to come`,
      where: `To ${r.to.label}${GM.from(GM.me(), r.to) == null ? '' : `, ${GM.fromMe(r.to)} from here`}`,
    }
  }
  GM.Incoming = () => {
    const r = S.incoming
    if (!r) return null
    const p = GM.game().people[r.from]
    const name = GM.name(p)
    const auto = r.kind === 'auto'
    const text = GM.asking(r)
    const behind = S.waiting.map((x) => GM.game().people[x.from])
    return html`<div class="ask" role="alertdialog" aria-label="Teleport request">
      <${Token} p=${p} size=${4.8}><${Ring} move=${auto ? { state: 'countdown', left: r.left } : null} /><//>
      <div class="ask-text"><b>${text.title}</b><span class="dim">${text.where}</span></div>
      <div class="row">
        <button class="btn solid" onClick=${() => GM.answer(true)}>${auto ? 'Go now' : 'Go'}<${Kbd}>${S.keys.accept}<//></button>
        <button class="btn" onClick=${() => GM.answer(false)}>${auto ? 'Stay here' : 'Not now'}<${Kbd}>${S.keys.decline}<//></button>
      </div>
      ${!auto && html`<label class="row ask-always" for="ask-always"><${Switch} id="ask-always" label=${`Always accept from ${name}`} on=${p.trusted} set=${(v) => GM.setAlways(p.id, v)} />Always accept</label>`}
      ${behind.length > 0 && html`<div class="ask-behind"><${Faces} people=${behind} size=${2.4} /><span class="grow clip">${GM.names(behind)} ${behind.length > 1 ? 'are' : 'is'} waiting too</span><button class="btn small plain" onClick=${GM.noToAll}>No to all ${behind.length + 1}</button></div>`}
    </div>`
  }

  const Deep = () => {
    if (!S.confirmDeep || askedHere()) return null
    return html`<div class="ask deep" role="alertdialog" aria-label="Before you go">
      <span class="ask-sign"><${Icon} n="triangle-alert" /></span><p class="ask-text"><${DeepText} /></p><${Sure} />
    </div>`
  }

  // How a group is doing, in numbers. Used here and over the game.
  GM.Tally = ({ trip }) => {
    const n = GM.tally(trip)
    const parts = [
      ['check', n.in, trip.back ? 'back' : trip.dest.me ? 'with you' : 'there'],
      ['hourglass', n.wait, 'waiting'],
      ['x', n.no, 'said no', true],
      ['minus', n.none, 'no answer', true],
      ['user-x', n.left, 'left'],
    ].filter(([, count]) => count)
    return html`<span class="tally" role="status">${parts.map(([icon, count, text, bad]) => html`<span key=${icon} class=${bad ? 'bad' : ''}><${Icon} n=${icon} s /><b>${count}</b> ${text}</span>`)}</span>`
  }
  // Waits a moment before it moves many, then counts how it goes.
  const Answers = ({ row }) => {
    const { soon, trip, list } = S
    const inList = !!list && list.at === 'tray'
    if (soon) return html`<div class="ask answers">
      <${Many} people=${soon.ids.map((id) => GM.game().people[id])} size=${3.6} />
      <div class="ask-text" role="status"><b>${soon.dest.me ? `Bringing ${soon.ids.length} people` : `Sending ${soon.ids.length} people to ${GM.shortName(soon.dest)}`} in ${soon.left}</b><span class="dim">${outlook(soon)}</span></div>
      <button class="btn solid" onClick=${GM.stopSoon}>Stop<${Kbd}>Esc<//></button>
    </div>`
    if (!trip || (trip.folded && !inList)) return null
    const ids = Object.keys(trip.at)
    // In a small group everybody in the row shows how it went for them.
    if (!ids.length || (!GM.hasList() && ids.every((id) => row.includes(id)))) return null
    const n = GM.tally(trip)
    const again = n.no + n.none
    const back = ids.some((id) => trip.at[id] === 'arrived' && S.sendBack[id])
    return html`<div class="ask answers" role="group" aria-label="How it went">
      <div class="ask-text"><${GM.Tally} trip=${trip} />${!trip.back && !trip.dest.me && html`<span class="dim clip">${GM.shortName(trip.dest)}</span>`}</div>
      ${again > 0 && !n.wait && html`<button class="btn" onClick=${GM.askAgain}>Ask ${again} again</button>`}
      ${!(inList && list.only === 'answers') && html`<button class="btn" onClick=${() => GM.openList('tray', { only: 'answers' })}>See who</button>`}
      ${!trip.back && (back || n.wait > 0) && html`<button class="btn" aria-label=${trip.you ? 'Send everyone back, and you too' : 'Send everyone back'} onClick=${GM.tripBack}><${Icon} n="undo-2" s />Send all back</button>`}
      <button class="icb" aria-label="Close" onClick=${() => GM.set({ trip: null, ...(inList && list.only === 'answers' && { list: null }) }, true)}><${Icon} n="x" /></button>
    </div>`
  }

  // What fits in the row. room: how wide the map is, in rem; the numbers are the widths in people.css.
  // First the distances go, then the second buttons, and then the people you use least.
  const fit = (room) => {
    const friends = GM.likely()
    const herd = GM.herd()
    const n = friends.length + herd.length
    const list = GM.hasList()
    const everyone = friends.filter(GM.canMove).length > 1
    const all = { friends, herd, kelvins: [], more: [], list, everyone }
    const last = !everyone ? 0 : list ? 15.6 : 13.5
    const sides = 9.8 + (list ? 9.6 : 0) + last
    if (sides + 40.5 + n * 23.3 + herd.length * 2.8 <= room) return { ...all, size: '' }
    if (sides + 22.6 + n * 16.5 + herd.length * 1.5 <= room) return { ...all, size: ' tight' }
    if (sides + 22 + n * 14.6 <= room) return { ...all, size: ' tight many' }
    if (!n) return { ...all, size: ' tight many bare' }
    // "Bring all" gets smaller before fewer than four friends are left.
    const fold = herd.length > 1
    const count = (all, you, kelvins) => Math.floor((room - 9.8 - 9.6 - (everyone ? all : 0) - you - kelvins) / 14.6)
    const [wide, brief] = [15.6, 9.6].map((all) => count(all, 22, fold ? 13.2 : herd.length * 14.6))
    const k = wide > 3 ? wide : brief
    if (k > 0) return { friends: friends.slice(0, k), herd: fold ? [] : herd, kelvins: fold ? herd : [], more: friends.slice(k), list: true, everyone, size: wide < k ? ' tight many brief' : ' tight many' }
    // On a map made very small you are only your piece, and Kelvin is in the list too.
    const few = Math.max(0, count(9.6, 6.6, 0))
    return { friends: friends.slice(0, few), herd: [], kelvins: [], more: [...friends.slice(few), ...herd], list: true, everyone, size: ' tight many brief bare' }
  }

  GM.Tray = ({ room }) => {
    const g = GM.game()
    GM.useLive()
    if (!GM.running()) return html`<div class="tab tray idle" data-avoid="bottom"><p><b>${g.name} isn’t running.</b> <span class="dim">You can look around and plan. Teleport and players appear while you play.</span></p><${PlayButton} /><${GM.Toast} /></div>`
    if (!GM.live()) return html`<div class="tab tray idle" data-avoid="bottom"><p><b>This isn’t the world you are playing.</b> <span class="dim">Players and teleport are in ${g.world}.</span></p><button class="btn small solid" onClick=${() => GM.setWorld('a')}>Show ${g.world}</button><${GM.Toast} /></div>`
    const { friends, herd, kelvins, more, list, everyone, size } = fit(room)
    GM.rowSize = friends.length
    const open = !!S.list && S.list.at === 'tray'
    const asking = S.incoming || (S.confirmDeep && !askedHere())
    const picking = S.picked.length > 0 && !(S.list && S.list.at === 'card' && S.sel.type !== 'crowd')
    const help = kelvins.filter(GM.hurt).length
    return html`<div class=${`tab tray${size}${open ? ' open' : ''}${asking ? ' asking' : ''}`} data-avoid="bottom" role="region" aria-label="Players">
      ${open && html`<${GM.People} dest=${HERE} />`}
      <${GM.Incoming} /><${Deep} />
      ${picking && !S.soon ? html`<${GM.Picks} dest=${HERE} />` : html`<${Answers} row=${[...friends, ...herd].map((p) => p.id)} />`}
      <div class="chips">
        <${YouChip} />
        ${[...friends, ...herd].map((p) => html`<${Friend} key=${p.id} p=${p} />`)}
        ${kelvins.length > 0 && html`<${Fold} id="kelvins" people=${kelvins} only="herd" bad=${help > 0} name=${`${kelvins.length} ${kelvins[0].name}s${help ? `, ${help} need${help > 1 ? '' : 's'} help` : ''}`} label=${help ? (help > 1 ? `${help} need help` : 'Needs help') : `${kelvins.length} ${kelvins[0].name}s`} />`}
        ${list && html`<${Fold} id="more-people" people=${more} bad=${more.some(GM.hurt)} name=${more.length ? `${more.length} more people` : 'Pick several people'} label=${more.length ? `${more.length} more` : 'Pick'} />`}
        ${everyone && html`<${BringAll} many=${list} />`}
      </div>
      <${GM.Toast} />
    </div>`
  }

  // ---------- people on the map ----------
  GM.startDrag = (e, id) => {
    if (e.button > 0) return
    const x0 = e.clientX
    const y0 = e.clientY
    const el = e.currentTarget
    // Somebody you picked takes the others along.
    const ids = S.picked.includes(id) ? S.picked : [id]
    el.setPointerCapture(e.pointerId)
    let on = false
    const move = (ev) => {
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return
      on = true
      const over = document.elementsFromPoint(ev.clientX, ev.clientY)
      const find = (what) => over.map((n) => n.closest && n.closest(what)).find(Boolean)
      const person = find('[data-person]')
      const crowd = find('[data-crowd]')
      const inMap = GM.view && over.includes(GM.view.canvas)
      const [x, y] = GM.view.local(ev)
      let drop = null
      if (find('.chip.you') || (person && person.dataset.person === GM.game().you)) drop = id === GM.game().you ? null : HERE
      else if (person) drop = ids.includes(person.dataset.person) ? null : GM.place({ type: 'person', id: person.dataset.person })
      else if (crowd) drop = GM.place(GM.view.crowdSel(crowd.dataset.crowd))
      else if (inMap) { const pin = GM.view.hit(x, y); drop = GM.place(pin ? { type: 'pin', id: pin.id } : { type: 'spot', ...GM.view.unproject(x, y), layer: GM.layer() }) }
      GM.set({ drag: { ids, x: ev.clientX, y: ev.clientY, drop } }, true)
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      const d = S.drag
      if (!on) return
      // The click that follows a drag is not a click.
      const eat = (ev) => { ev.stopPropagation(); ev.preventDefault() }
      addEventListener('click', eat, true)
      setTimeout(() => { removeEventListener('click', eat, true); GM.set({ drag: null }) }, 0)
      if (d && d.drop) ids.length > 1 ? GM.moveSome(ids, d.drop) : GM.move(id, d.drop)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  // The map works out who stands alone, who is in a crowd and who is out of sight (mapview.js).
  GM.MapTokens = () => {
    const [, bump] = useState(0)
    const [stop, setStop] = useState(null)
    useLayoutEffect(() => { GM.regroup = () => bump((n) => n + 1); return () => { GM.regroup = null } }, [])
    useLayoutEffect(() => { if (GM.view) GM.view.pinDown() })
    const v = GM.view
    if (!v || !GM.live()) return null
    const g = GM.game()
    const { singles, crowds, edges } = v.groups
    const people = (ids) => ids.map((id) => g.people[id]).filter(Boolean)
    const many = GM.hasList()
    const keys = [...singles, ...crowds.map((c) => c.key), ...edges.map((e) => e.key)]
    // With many people, Tab stops at one of them and the arrow keys go on from there.
    const tab = (key) => ({ tabindex: many && key !== (keys.includes(stop) ? stop : g.you) ? -1 : 0, onFocus: () => setStop(key) })
    const go = (place) => { const who = S.pick; GM.set({ pick: null }); GM.moveSome(who, place) }

    const single = (p) => {
      const m = S.moves[p.id]
      const on = S.sel && S.sel.type === 'person' && S.sel.id === p.id
      const name = GM.name(p)
      return html`<button key=${p.id} ...${tab(p.id)} class=${`map-tok${p.you ? ' you' : ''}${on ? ' on' : ''}${S.picked.includes(p.id) ? ' picked' : ''}`} data-at=${`person:${p.id}`} data-person=${p.id} aria-label=${p.you ? 'You' : `${name}, ${GM.away(p)}`}
        onPointerDown=${(e) => GM.canMove(p) && GM.startDrag(e, p.id)}
        onClick=${(e) => {
          if (S.pick && !S.pick.includes(p.id)) return go(p.you ? HERE : GM.place({ type: 'person', id: p.id }))
          if (e.ctrlKey && many && !p.you && GM.canMove(p)) return GM.pick(p.id)
          GM.set({ sel: on ? null : { type: 'person', id: p.id }, list: null, pop: null })
        }}>
        ${p.heading != null && !p.state && html`<i class="cone" style=${`transform:rotate(${p.heading}deg);--c:${p.color}`} />`}
        <${Token} p=${p} size=${p.you ? 4.2 : 3.8}><${Ring} move=${m} /><${Mark} move=${m && m.state !== 'arrived' ? m : null} /><${Help} people=${[p]} /><//>
        <span class="map-name"><${Name} p=${p} /></span>
      </button>`
    }
    const crowd = (c) => {
      const list = people(c.ids)
      if (!list.length) return null
      const on = S.sel && S.sel.type === 'crowd' && c.ids.some((id) => S.sel.ids.includes(id))
      const picked = c.ids.some((id) => S.picked.includes(id))
      return html`<button key=${c.key} ...${tab(c.key)} class=${`map-tok crowd${on ? ' on' : ''}${picked ? ' picked' : ''}`} data-at=${`crowd:${c.key}`} data-crowd=${c.key} aria-label=${`${list.length} people close together: ${GM.names(list)}. Open the list`}
        onClick=${() => {
          const sel = v.crowdSel(c.key)
          if (S.pick) return go(GM.place(sel))
          GM.set(on ? { sel: null } : { sel, list: { at: 'card', q: '', only: 'all' }, pop: null })
        }}>
        <${Many} people=${list} size=${4.2}><${Help} people=${list} /><//>
        <span class="map-name"><${Name} p=${list[0]} /> +${list.length - 1}</span>
      </button>`
    }
    const edge = (e) => {
      const list = people(e.ids)
      if (!list.length) return null
      const [p] = list
      const one = list.length === 1
      return html`<button key=${e.key} ...${tab(e.key)} class="map-tok edge" data-at=${`edge:${e.key}`} aria-label=${`${one ? `${GM.name(p)}, ${GM.away(p)}` : `${list.length} people`}, out of sight. Show ${one ? GM.name(p) : 'them'}`}
        onClick=${() => (one ? GM.show(p.id) : v.frame(list))}>
        <i class="cone" />
        ${one ? html`<${Token} p=${p} size=${3}><${Help} people=${list} /><//>` : html`<${Many} people=${list} size=${3.2}><${Help} people=${list} /><//>`}
        <span class="map-name">${one && html`<${Name} p=${p} />`}</span>
      </button>`
    }
    return html`${edges.map(edge)}${people(singles).reverse().map(single)}${crowds.map(crowd)}`
  }

  GM.DragGhost = () => {
    const d = S.drag
    if (!d) return null
    const people = d.ids.map((id) => GM.game().people[id])
    const [p] = people
    const who = people.length > 1 ? `${people.length} people` : GM.name(p)
    const verb = p.you ? 'Teleport' : d.drop && d.drop.me ? `Bring ${who}` : `Send ${who}`
    const where = d.drop ? (d.drop.me ? 'to you' : d.drop.person || d.drop.pin ? `to ${d.drop.label || 'your pin'}` : 'here') : ''
    return html`<div class="ghost" style=${`left:${d.x}px;top:${d.y}px`}>${people.length > 1 ? html`<${Many} people=${people} size=${4.6} />` : html`<${Token} p=${p} size=${4.6} />`}${d.drop && html`<span class="ghost-label">${verb} ${where}</span>`}</div>`
  }

  // ---------- cards for people ----------
  const Bars = ({ bars }) => html`<dl class="bars">${bars.map(([name, v, icon]) => html`<div key=${name} class=${v < 40 ? 'low' : ''}><dt><${Icon} n=${icon} s />${name}</dt><dd><i style=${`width:${v}%`} /></dd><dd class="n">${v}</dd></div>`)}</dl>`

  const GET = ['Sticks', 'Rocks', 'Logs', 'Fish', 'Berries', 'Arrows']
  const Kelvin = ({ p }) => {
    const orders = [['follow', 'Follow me', 'footprints'], ['stay', 'Stay here', 'hand'], ['rest', 'Take a break', 'coffee'], ['clear', 'Clear trees', 'tree-pine'], ['build', 'Finish building', 'hammer']]
    const getting = p.order && p.order.startsWith('get ')
    const who = GM.name(p)
    return html`
      <${Bars} bars=${p.bars} />
      <div class="orders" role="group" aria-label=${`Orders for ${who}`}>
        ${orders.map(([id, name, icon]) => html`<button key=${id} class="btn" aria-label=${`${who}, ${name.toLowerCase()}`} aria-pressed=${String(p.order === id)} onClick=${() => GM.order(p.id, id)}><${Icon} n=${icon} s /><span class="clip">${name}</span></button>`)}
        <button class="btn" aria-label=${`${who}, ${getting ? p.order.replace('get ', 'getting ') : 'get items'}`} aria-pressed=${String(!!getting)} aria-expanded=${String(S.edit === 'get')} onClick=${() => GM.set({ edit: S.edit === 'get' ? null : 'get' })}><${Icon} n="package" s /><span class="clip">${getting ? p.order.replace('get ', 'Getting ') : 'Get items'}</span></button>
      </div>
      ${S.edit === 'get' && html`<div class="get"><p class="dim">Get this and bring it to you</p><div class="chipset">${GET.map((n) => html`<button key=${n} class="btn small" aria-label=${`${who}, get ${n.toLowerCase()}`} aria-pressed=${String(p.order === 'get ' + n.toLowerCase())} onClick=${() => { GM.order(p.id, 'get ' + n.toLowerCase()); GM.set({ edit: null }) }}>${n}</button>`)}</div></div>`}
      <div class="duo"><button class="btn solid" aria-label=${`Send ${who} to a place`} onClick=${() => GM.sendTo([p.id])}><${Icon} n="map-pin" s />Send to…</button><button class="btn" onClick=${() => GM.goTo(p.id)} ...${off(GM.isAt(p, GM.me()))}><span class="clip">Go to ${who}</span></button></div>`
  }

  GM.PersonCard = ({ id }) => {
    GM.useLive()
    const g = GM.game()
    const p = g.people[id]
    if (!p) return null
    const name = GM.name(p)
    const place = GM.place({ type: 'person', id })
    const tracked = GM.sameSel(S.track[S.game], { type: 'person', id })
    const m = S.moves[id]
    const at = GM.isAt(p, GM.me())
    const why = GM.cant(p)
    const busy = !!(m && ['asked', 'countdown'].includes(m.state))
    const past = S.history[S.game]
    const away = at ? 'With you' : `${GM.away(p)}, near ${GM.areaNear(g, p.u, p.v, p.layer)}`
    const sub = p.you ? GM.placeName(p) : why === 'left' ? 'Left the game' : why === 'loading' ? 'Still loading in' : why === 'dead' ? `Dead, ${away[0].toLowerCase() + away.slice(1)}` : p.companion ? (GM.hurt(p) ? html`<b class="bad">Needs help</b>, ${GM.orderText(p).toLowerCase()}` : GM.orderText(p)) : away
    const close = html`<button class="icb" aria-label="Close" onClick=${() => GM.set({ sel: null })}><${Icon} n="x" /></button>`
    const head = html`<header class="card-head"><${Token} p=${p} size=${4.8}><${Ring} move=${m} /><${Help} people=${[p]} /><//><div class="grow"><h2 class="flared"><${Name} p=${p} /></h2><p class="dim">${sub}</p></div>${close}</header>`
    if (S.list && S.list.at === 'card') return html`<article class="card person listing" data-card aria-label=${`Who goes to ${name}`}>${head}<${GM.People} dest=${place} except=${id} /><${GM.Picks} dest=${place} /></article>`
    if (why === 'left' || why === 'loading') return html`<article class="card person" data-card aria-label=${name}>${head}<div class="card-body"><p class="dim">${why === 'left' ? `${name} is no longer in this game.` : `${name} can be moved when the game has loaded.`}</p></div></article>`
    const fine = why === 'dead' ? `${name} can be moved again after coming back to life.` : !p.app ? (g.moveWithoutApp ? `Plays without Game Maps, so ${name} is moved right away.` : `Can’t be moved: this game needs Game Maps on ${name}’s computer too. You can still go to ${name}.`) : p.always ? `Always accepts from you. ${name} gets 5 seconds to cancel.` : `Uses Game Maps, so ${name} is asked first.`
    // Only worth deciding when there isn't room for everybody.
    const keeps = !p.companion && GM.rowSize < GM.friends().length
    return html`<article class="card person" data-card aria-label=${name}>
      ${head}
      ${p.companion ? html`<div class="card-body"><${Kelvin} p=${p} /></div>` : p.you ? html`<div class="card-body">
          ${past.length > 0 ? html`<p class="pop-title">Go back to</p><ol class="past">${past.slice(-4).reverse().map((h, i) => html`<li key=${i}><button class="item" onClick=${() => { for (let n = 0; n <= i; n++) GM.back() }}><${Icon} n="undo-2" s /><span class="grow clip">${h.label}</span>${i === 0 && html`<${Kbd}>⌫<//>`}</button></li>`)}</ol>` : html`<p class="dim">Places you teleport from are kept here, so you can always go back.</p>`}
          <div class="duo"><button class="btn" aria-pressed=${String(S.follow)} onClick=${() => { GM.set({ follow: !S.follow }) }}><${Icon} n="locate-fixed" s />${S.follow ? 'Following' : 'Keep centred'}</button><button class="btn" onClick=${() => { GM.addPin(place) }}><${Icon} n="map-pin-plus" s />Pin this spot</button></div>
        </div>` : html`<div class="card-body">
          <div class="tiles">
            ${!why && html`<button class="tile main" aria-label=${`Bring ${name} to me`} onClick=${() => GM.bring(id)} ...${off(at || busy)}><${Icon} n="arrow-down-to-dot" /><span>Bring to me</span></button>
            <button class="tile" aria-label=${`Send ${name} to a place`} onClick=${() => GM.sendTo([id])}><${Icon} n="map-pin" /><span>Send to…</span></button>`}
            <button class="tile track" aria-pressed=${String(tracked)} aria-label=${`Track ${name}`} onClick=${() => GM.toggleTrack({ type: 'person', id })}><${Icon} n="navigation" /><span>${tracked ? 'Tracking' : 'Track'}</span></button>
          </div>
          ${S.sendBack[id] && !busy && html`<button class="btn wide" aria-label=${`Send ${name} back to ${S.sendBack[id].label}`} onClick=${() => GM.sendBack(id)}><${Icon} n="undo-2" s /><span class="clip">Send back to ${S.sendBack[id].label}</span></button>`}
          <p class="dim fine">${fine}</p>
          ${p.app && html`<label class="set-line" for="trust-card"><span class="grow">When ${name} asks me, always accept</span><${Switch} id="trust-card" label=${`Always accept from ${name}`} on=${p.trusted} set=${(v) => GM.setAlways(id, v)} /></label>`}
          ${keeps && html`<label class="set-line" for="keep-card"><span class="grow">Keep in the bottom row</span><${Switch} id="keep-card" label=${`Keep ${name} in the bottom row`} on=${!!p.keep} set=${(v) => GM.keep(id, v)} /></label>`}
        </div>`}
      ${!p.you && !p.companion && html`<${GM.Strip} place=${place} title=${`Teleport to ${name}`} except=${id} rows=${1} />`}
    </article>`
  }

  // A crowd on the map, opened: everybody in it, with the same things to do as anywhere else.
  GM.CrowdCard = ({ sel }) => {
    const people = sel.ids.map((id) => GM.game().people[id]).filter((p) => p && !p.left)
    const w = GM.who(people, HERE)
    const go = w.go.length || people.length
    const place = GM.place(sel)
    return html`<article class="card person listing" data-card aria-label=${`${people.length} people`}>
      <header class="card-head"><${Many} people=${people} size=${4.8}><${Help} people=${people} /><//><div class="grow"><h2 class="flared">${people.length} people</h2><p class="dim">${place.label[0].toUpperCase() + place.label.slice(1)}, ${GM.away(place)}</p></div><button class="icb" aria-label="Close" onClick=${() => GM.set({ sel: null })}><${Icon} n="x" /></button></header>
      <div class="card-body"><div class="tiles">
        <button class="tile main" onClick=${() => GM.moveSome(sel.ids, HERE)} ...${off(!w.go.length)}><${Icon} n="arrow-down-to-dot" /><span>Bring ${go === people.length ? 'all ' : ''}${go}</span></button>
        <button class="tile" aria-label=${`Send these ${people.length} people to a place`} onClick=${() => GM.sendTo(sel.ids)}><${Icon} n="map-pin" /><span>Send to…</span></button>
        <button class="tile" onClick=${() => { GM.set({ sel: null }); GM.view.frame(people) }}><${Icon} n="maximize-2" /><span>Zoom in</span></button>
      </div></div>
      <${GM.People} dest=${HERE} ids=${sel.ids} />
    </article>`
  }
})()
