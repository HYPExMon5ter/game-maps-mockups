// Small shared pieces: icons, tokens, pin symbols, switches, sliders.
;(() => {
  const { html, useLayoutEffect, useRef, useState } = window.htmPreact
  const S = GM.S
  const UI = (GM.UI = {})

  UI.Icon = ({ n, s }) => html`<svg class=${s ? 'ic s' : 'ic'} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: window.ICONS[n] || GM.glyph(n) }} />`
  const { Icon } = UI

  UI.Kbd = ({ children }) => html`<kbd class="kbd">${children}</kbd>`

  // ---------- people ----------
  // Without a picture: the first letters of the name, dark or white, whichever reads better on the colour.
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const letters = (name, small) => {
    const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => [...w])
    const [a, b = ''] = words[0] || [...name]
    const wide = /[\u2e80-\u9fff\uac00-\ud7af]/.test(a)
    return a.toUpperCase() + (small || wide ? '' : words[1] ? words[1][0].toUpperCase() : b)
  }
  const STATES = { dead: 'skull', loading: 'hourglass', left: 'user-x' }
  UI.Token = ({ p, size, children }) => {
    const state = p.left ? 'left' : p.state
    return html`<span class=${`tok${p.photo ? ' portrait' : ''}${/SeveredHead/.test(p.art) ? ' profile' : ''}${state ? ' gone' : ''}`} style=${`--c:${p.color}${size ? `;--s:${size}rem` : ''}`}>
      ${p.art ? html`<img src=${p.art} alt="" draggable=${false} />` : html`<b class="letters" style=${`color:${state || light(p.color) > 0.19 ? '#0c1411' : '#fff'}`}>${letters(p.name, size < 3)}</b>`}
      ${p.companion && p.nth && !(size < 3) ? html`<i class="nth">${p.nth}</i>` : null}
      ${state && !(size < 3) ? html`<span class="mark quiet"><${Icon} n=${STATES[state]} /></span>` : null}
      ${children}
    </span>`
  }
  // People called the same have a number behind their name. A long one may go on after captain_ or Featherstone-.
  UI.Name = ({ p }) => html`<bdi>${p.name.split(/(?<=[_.-])/).map((part, i) => [i > 0 && html`<wbr />`, part])}</bdi>${p.nth ? ' ' + p.nth : ''}`

  const pie = (colors) => `conic-gradient(${colors.map((x, i) => `${x} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`).join(', ')})`
  // Several people as one piece: their colours around it, and how many they are.
  UI.Many = ({ people, n = people.length, size, children }) => html`<span class="tok many" style=${`--quarters:${pie([...new Set(people.map((p) => p.color))].slice(0, 8))}${size ? `;--s:${size}rem` : ''}`}><b>${n}</b>${children}</span>`
  // Everyone: the same, but up to five of you don't need counting.
  UI.Everyone = ({ size, n, children }) => {
    const people = GM.game().order.map((id) => GM.game().people[id])
    if (people.length > 5) return html`<${UI.Many} people=${people} n=${n} size=${size}>${children}<//>`
    return html`<span class="tok all" style=${`--quarters:${pie(people.map((p) => p.color))}${size ? `;--s:${size}rem` : ''}`}><${Icon} n="users" />${children}</span>`
  }
  // A few faces on top of each other stand for people you can have a look at.
  UI.Faces = ({ people, size = 2.8, max = 3 }) => html`<span class="faces" aria-hidden="true">${people.slice(0, max).map((p) => html`<${UI.Token} key=${p.id} p=${p} size=${size} />`)}</span>`

  // A ring around a token says what is going on: dots while waiting, pieces for a countdown.
  UI.Ring = ({ move, of = 5 }) => {
    if (!move || (move.state !== 'asked' && move.state !== 'countdown')) return null
    const r = 46
    const len = 2 * Math.PI * r
    return html`<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r=${r} fill="none" stroke="var(--dark-edge)" stroke-width="8.5" opacity=${move.state === 'asked' ? 0 : 0.28} />
      <circle cx="50" cy="50" r=${r} fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap=${move.state === 'asked' ? 'round' : 'butt'}
        stroke-dasharray=${move.state === 'asked' ? `0.1 ${len / 18 - 0.1}` : Array.from({ length: move.left }, () => `${(len / of) * 0.88} ${(len / of) * 0.12}`).join(' ') + ` 0 ${len}`} />
    </svg>`
  }
  UI.Mark = ({ move, there }) => {
    if (move && move.state === 'countdown') return html`<span class="mark">${move.left}</span>`
    if (move && (move.state === 'declined' || move.state === 'noanswer')) return html`<span class="mark no"><${Icon} n=${move.state === 'declined' ? 'x' : 'minus'} /></span>`
    if (there || (move && move.state === 'arrived')) return html`<span class="mark"><${Icon} n="check" /></span>`
    return null
  }

  // On one face, or on a piece for several when one of them needs help.
  UI.Help = ({ people }) => (people.some(GM.hurt) ? html`<span class="mark help"><${Icon} n="heart" /></span>` : null)

  // ---------- pins ----------
  const catStyles = new Map()
  UI.catStyle = (cat) => {
    const g = GM.game()
    const key = g.id + cat.id
    if (catStyles.has(key)) return catStyles.get(key)
    const sample = g.pins.find((p) => p.category === cat.id)
    let st = sample && GM.pinStyle(g, sample)
    if (!sample || !(st.kind === 'symbol' && !st.round) && cat.id !== 'cave') st = { kind: 'badge', shape: cat.id === 'custom' ? 'flag' : cat.shape, color: cat.color, glyph: cat.icon.replace('builtin:', ''), size: cat.size === 'large' ? 1.22 : 1 }
    catStyles.set(key, st)
    return st
  }
  // Drawn with the same code as the map, so the legend is always right.
  UI.Pin = ({ pin, cat, r = 9.5 }) => {
    const ref = useRef()
    const [n, bump] = useState(0)
    const rem = GM.rem || 1
    const st = pin ? GM.pinStyle(GM.game(), pin) : UI.catStyle(cat)
    const key = [st.src, st.glyph, st.color, st.shape, r, rem, n, S.game].join('|')
    useLayoutEffect(() => {
      const dpr = Math.max(1, window.devicePixelRatio || 1)
      // A pin with a point is taller, so it is drawn smaller and moved up to look centred.
      const tall = st.shape === 'flag'
      const size = r * rem * (st.kind === 'symbol' ? 1.12 : tall ? 0.78 : 1)
      const sp = GM.sprite(st, size, dpr, () => bump((x) => x + 1))
      const c = ref.current
      c.width = sp.c.width
      c.height = sp.c.height
      c.style.width = sp.w + 'px'
      c.style.height = sp.h + 'px'
      c.style.marginTop = tall ? -size * 0.36 + 'px' : ''
      c.getContext('2d').drawImage(sp.c, 0, 0)
    }, [key])
    return html`<span class="pin" style=${`width:${(r * 2.7) / 10}rem;height:${(r * 2.7) / 10}rem`}><canvas ref=${ref} /></span>`
  }

  // ---------- controls ----------
  // A button with nothing left to do, such as "Bring" for somebody who is with you, isn't disabled: that
  // would drop the focus, and the next arrow key would move the map. Goes after onClick, which it takes away.
  UI.off = (off) => (off ? { 'aria-disabled': 'true', onClick: null } : {})
  GM.READY = 'button:not(:disabled, [aria-disabled])'

  UI.Switch =({ on, set, label, id }) => html`<button id=${id} class="switch" role="switch" aria-checked=${String(!!on)} aria-label=${label} onClick=${() => set(!on)}><i /></button>`

  UI.Slider = ({ value, set, min = 0, max = 1, step = 0.01, label, text, id }) => html`
    <input id=${id} class="slider" type="range" min=${min} max=${max} step=${step} value=${value} aria-label=${label} aria-valuetext=${text}
      style=${`--p:${(((value - min) / (max - min)) * 100).toFixed(2)}%`} onInput=${(e) => set(+e.currentTarget.value)} />`

  UI.Seg = ({ value, set, options, label, fill }) => html`
    <div class=${fill ? 'seg fill' : 'seg'} role="group" aria-label=${label}>
      ${options.map(([v, text]) => html`<button key=${v} aria-pressed=${String(v === value)} onClick=${() => set(v)}>${text}</button>`)}
    </div>`

  GM.Toast = ({ cls = '' }) => S.toast && html`<div class=${`toast ${cls}`} role="status" key=${S.toast.id}>${S.toast.text}${S.toast.action && html`<button class="link" onClick=${S.toast.action.run}>${S.toast.action.label}</button>`}</div>`

  // A picture of your screen: put the mini-map where you want it.
  UI.ScreenPicker = () => {
    const c = S.cfg
    const ref = useRef()
    const spots = [[0, 0, 'top left'], [1, 0, 'top right'], [0, 1, 'bottom left'], [1, 1, 'bottom right']]
    const here = (x, y) => Math.abs(c.miniPos.x - x) < 0.02 && Math.abs(c.miniPos.y - y) < 0.02
    const drag = (e) => {
      const el = ref.current
      const r = el.getBoundingClientRect()
      const move = (ev) => {
        const x = Math.min(1, Math.max(0, (ev.clientX - r.left - 30) / (r.width - 60)))
        const y = Math.min(1, Math.max(0, (ev.clientY - r.top - 30) / (r.height - 60)))
        const snap = (n) => (n < 0.14 ? 0 : n > 0.86 ? 1 : n)
        GM.config({ miniPos: { x: snap(x), y: snap(y) } })
      }
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.onpointermove = move
      e.currentTarget.onpointerup = (ev) => { ev.currentTarget.onpointermove = null }
    }
    return html`
      <div class="screen" ref=${ref} style=${`background-image:url(${GM.game().hudArt})`}>
        ${spots.map(([x, y, name]) => html`<button key=${name} class="spot-pick" aria-label=${`Mini-map ${name}`} aria-pressed=${String(here(x, y))} style=${`left:${x * 50}%;top:${y * 50}%`} onClick=${() => GM.config({ miniPos: { x, y } })} />`)}
        <span class=${`mini-dot ${c.miniShape}`} style=${`left:calc(3rem + (100% - 6rem) * ${c.miniPos.x});top:calc(3rem + (100% - 6rem) * ${c.miniPos.y});opacity:${c.miniOpacity}`} onPointerDown=${drag} />
      </div>`
  }
})()
