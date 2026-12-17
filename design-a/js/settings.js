// Settings: five short pages beside the live map. Search on the map finds these too.
;(() => {
  const { html, useEffect, useMemo, useRef, useState } = window.htmPreact
  const S = GM.S
  const c = S.cfg
  const { Icon, Switch, Slider, Seg, Token, Everyone, Name, Kbd, ScreenPicker } = GM.UI

  const pct = (v) => Math.round(v * 100) + '%'
  const sw = (key) => ({ kind: 'switch', get: () => c[key], set: (v) => GM.config({ [key]: v }) })
  const near = (m) => (c.units === 'metric' ? Math.round(m) + ' m' : Math.round(m * 3.28084 / 5) * 5 + ' ft')
  const done = (text) => () => GM.say ? GM.say(text) : null

  GM.TABS = [['map', 'Map'], ['playing', 'Playing'], ['friends', 'Friends'], ['keys', 'Keys'], ['app', 'App']]

  const LANGUAGES = ['English', 'Русский', 'Español', 'Português (Brasil)', '简体中文']
  const SIZES = [['0.9', 'Small'], ['1', 'Normal'], ['1.12', 'Large']]

  const people = () => GM.likely().filter((p) => p.app && !p.left)
  const connected = () => {
    const list = people()
    GM.say(!list.length ? 'Nobody else here uses Game Maps' : `Everything is fine: ${list.length > 3 ? `all ${list.length} friends with Game Maps` : GM.names(list)} ${list.length > 1 ? 'are' : 'is'} connected`)
  }

  GM.settings = [
    // Map
    { id: 'pin-size', tab: 'map', group: 'Pins', label: 'Pin size', words: 'icon marker bigger smaller', kind: 'slider', min: 0.6, max: 1.6, step: 0.05, text: pct, get: () => c.pinSize, set: (v) => GM.config({ pinSize: v }) },
    { id: 'open-size', tab: 'map', group: 'Pins', label: 'Size of open and tracked pins', words: 'focus objective selected target', kind: 'slider', min: 1, max: 1.8, step: 0.05, text: pct, get: () => c.openPinSize, set: (v) => GM.config({ openPinSize: v }) },
    { id: 'pin-names', tab: 'map', group: 'Pins', label: 'Names when zoomed in', words: 'labels text', ...sw('pinNames') },
    { id: 'tidy', tab: 'map', group: 'Pins', label: 'Dots where pins overlap', hint: 'The most important pins keep their symbol', words: 'declutter clutter', ...sw('tidy') },
    { id: 'pictures', tab: 'map', group: 'Pins', label: 'Pictures on cards', words: 'photos preview image', ...sw('previews') },
    { id: 'panels', tab: 'map', group: 'Look', label: 'Panels', hint: 'Auto is light by day and dark at night in your game', words: 'theme dark light mode colour night', kind: 'seg', options: [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], get: () => c.theme, set: (v) => GM.config({ theme: v }) },
    { id: 'see-through', tab: 'map', group: 'Look', label: 'See-through map', words: 'opacity transparency', kind: 'slider', min: 0, max: 0.6, step: 0.02, text: pct, get: () => c.seeThrough, set: (v) => GM.config({ seeThrough: v }) },
    { id: 'place-names', tab: 'map', group: 'Look', label: 'Place names', hint: 'And the borders of biomes, in games that have them', words: 'areas biomes region zones', ...sw('areas') },
    { id: 'layout', tab: 'map', group: 'Look', label: 'Size and position', words: 'move resize window layout', kind: 'button', text: 'Edit on screen', icon: 'scaling', run: () => GM.go('layout') },
    { id: 'teleport', tab: 'map', group: 'Teleport', label: 'Allow teleporting', hint: 'Turn off to play without it', words: 'travel cheat jump', ...sw('teleport') },
    { id: 'close-after', tab: 'map', group: 'Teleport', label: 'Close the map after teleporting me', words: 'back to game', ...sw('closeAfter') },
    { id: 'fog', tab: 'map', group: 'Exploring', label: 'Hide places you haven’t been to', hint: 'Each world remembers where you went', words: 'fog of war spoiler explored', ...sw('fog') },
    { id: 'fog-distance', tab: 'map', group: 'Exploring', label: 'How far you see', words: 'reveal distance fog', kind: 'slider', min: 25, max: 300, step: 5, text: near, when: () => c.fog, get: () => c.fogDistance, set: (v) => GM.config({ fogDistance: v }) },
    { id: 'trail', tab: 'map', group: 'Exploring', label: 'Your trail', hint: 'Where you walked since the app started', words: 'path history breadcrumbs', ...sw('trail') },
    { id: 'forget', tab: 'map', group: 'Exploring', label: 'Start over', hint: () => `Only in ${GM.game().world}`, words: 'clear reset trail explored fog forget', kind: 'buttons', when: () => S.scene === 'map', buttons: [['Clear trail', () => { GM.clearTrail(); GM.say('Trail cleared') }], ['Forget places', () => { const was = S.forgot; GM.set({ forgot: { ...was, [S.game]: true } }); GM.say('The places you have been to are forgotten', { label: 'Undo', run: () => GM.set({ forgot: was, toast: null }) }) }]] },
    { id: 'pin-file', tab: 'map', group: 'Exploring', label: 'Your pins as a file', words: 'import export backup share json', kind: 'buttons', buttons: [['Save', done('Saved to Downloads: pins.json')], ['Add', done('Choose a pins file to add')]] },
    { id: 'orientation', tab: 'map', only: 'g2', label: 'Turn the map like the one in the game', words: 'orientation north up rotate', kind: 'switch', get: () => c.north === 'game', set: (v) => GM.config({ north: v ? 'game' : 'north' }) },

    // Playing
    { id: 'mini', tab: 'playing', group: 'Mini-map', label: 'Show the mini-map', words: 'minimap hud radar', ...sw('mini') },
    { id: 'mini-place', tab: 'playing', group: 'Mini-map', label: 'Where it sits', words: 'corner position minimap', kind: 'screen', when: () => c.mini },
    { id: 'mini-opacity', tab: 'playing', group: 'Mini-map', label: 'See-through mini-map', words: 'opacity transparency minimap', kind: 'slider', min: 0, max: 0.7, step: 0.01, text: pct, when: () => c.mini, get: () => 1 - c.miniOpacity, set: (v) => GM.config({ miniOpacity: 1 - v }) },
    { id: 'mini-size', tab: 'playing', group: 'Mini-map', label: 'Mini-map size', words: 'bigger smaller minimap', kind: 'slider', min: 0.7, max: 1.6, step: 0.05, text: pct, when: () => c.mini, get: () => c.miniSize, set: (v) => GM.config({ miniSize: v }) },
    { id: 'mini-shape', tab: 'playing', group: 'Mini-map', label: 'Shape', words: 'round square minimap', kind: 'seg', when: () => c.mini, options: [['round', 'Round'], ['square', 'Square']], get: () => c.miniShape, set: (v) => GM.config({ miniShape: v }) },
    { id: 'mini-turn', tab: 'playing', group: 'Mini-map', label: 'Turn with your view', words: 'rotate north heading', when: () => c.mini, ...sw('miniRotate') },
    { id: 'mini-clock', tab: 'playing', group: 'Mini-map', label: 'Time and weather', words: 'clock day season', when: () => c.mini, ...sw('miniClock') },
    { id: 'mini-fade', tab: 'playing', group: 'Mini-map', label: 'Fade when danger is behind it', words: 'hide alerts auto', when: () => c.mini, ...sw('miniFade') },
    { id: 'danger', tab: 'playing', group: 'Around you', label: 'Warn me about enemies', words: 'danger alert hostile', ...sw('danger') },
    { id: 'danger-distance', tab: 'playing', group: 'Around you', label: 'From this distance', words: 'danger radius range', kind: 'slider', min: 10, max: 100, step: 5, text: near, when: () => c.danger, get: () => c.dangerDistance, set: (v) => GM.config({ dangerDistance: v }) },
    { id: 'creatures', tab: 'playing', group: 'Around you', label: 'Creatures on the map', words: 'animals wildlife nearby', kind: 'seg', options: [['all', 'All'], ['foes', 'Enemies'], ['off', 'None']], get: () => c.creatures, set: (v) => GM.config({ creatures: v }) },
    { id: 'auto-found', tab: 'playing', group: 'Around you', label: 'Mark things found when I reach them', words: 'auto collected pickup', ...sw('autoFound') },
    { id: 'route', tab: 'playing', group: 'What you track', label: 'Route on the map', words: 'path navigation line', ...sw('route') },
    { id: 'waypoint', tab: 'playing', group: 'What you track', label: 'Marker in the game', hint: 'With the distance to it', words: 'waypoint compass objective', ...sw('waypoint') },
    { id: 'silver', tab: 'map', only: 'valheim', label: 'Show silver without the wishbone', words: 'ore', ...sw('silver') },
    { id: 'ores', tab: 'map', only: 'valheim', label: 'Teleport with ores and metals', hint: 'Takes what portals refuse to carry', words: 'portal restricted', ...sw('ores') },
    { id: 'regrow', tab: 'playing', only: 'valheim', label: 'Regrowth timers', hint: 'Tells you when picked berries are back', words: 'berries respawn', ...sw('regrow') },
    { id: 'death', tab: 'playing', group: 'Around you', label: 'Pin where I die', hint: 'So you can get your gear back', words: 'death grave corpse', ...sw('death') },
    { id: 'peep', tab: 'playing', only: 'g2', label: 'Track resources in PEEP.R', hint: 'Uses one free survey slot', words: 'survey', ...sw('peep') },

    // Friends
    { id: 'together', tab: 'friends', group: 'Playing together', label: 'Share with friends', hint: 'What you track, your pings and the pins you share. They need Game Maps too', words: 'multiplayer co-op play together', ...sw('together') },
    { id: 'trust', tab: 'friends', group: 'When a friend wants to teleport you', label: 'When a friend wants to teleport you', words: 'trusted always accept request', kind: 'trust' },
    { id: 'progress', tab: 'friends', group: 'Playing together', label: 'Share what you found and explored', words: 'progress found', when: () => c.together, ...sw('shareProgress') },
    { id: 'tags', tab: 'friends', group: 'Playing together', label: 'Names over the game', hint: 'Where friends are, with their distance', words: 'friend markers players', ...sw('friendTags') },
    { id: 'pings', tab: 'friends', group: 'Playing together', label: 'Pings over the game', hint: 'For 30 seconds', words: 'ping marker', ...sw('sharePings') },
    { id: 'check', tab: 'friends', group: 'Playing together', label: 'Connection to friends', words: 'network firewall check', kind: 'button', text: 'Check', run: connected },
    { id: 'host-pins', tab: 'friends', only: 'valheim', label: 'Share this world with friends', hint: 'Friends who join you get its locations, which the game doesn’t give them', words: 'host pins locations', kind: 'switch', get: () => c.hostPins !== false, set: (v) => GM.config({ hostPins: v }) },
    { id: 'game-map', tab: 'friends', only: 'g2', label: 'Use the game’s own map too', hint: 'Pins and pings also show on the in-game map', words: 'sync', ...sw('markers') },

    // Keys
    ...[
      ['map', 'Open and close the map', 'In the game'], ['back', 'Teleport back', 'In the game', 'Again to go further back'], ['bringAll', 'Bring everyone to me', 'In the game', `With more than ${GM.MANY} people, again to stop`],
      ['accept', 'Say yes to a friend', 'In the game'], ['decline', 'Say no, or cancel', 'In the game'], ['nearest', 'Track the nearest thing', 'In the game', 'Of what the map shows and you haven’t found'], ['mark', 'Pin where I stand', 'In the game'],
      ['me', 'Teleport me there', 'On the map', 'To the open card, or to what the pointer is on'], ['people', 'Find a person', 'On the map', 'When there are more than five of you'], ['track', 'Track', 'On the map'], ['found', 'Mark found', 'On the map'], ['ping', 'Ping', 'On the map'], ['search', 'Search', 'On the map'],
      ['centre', 'Centre on me, then follow', 'On the map'], ['layer', 'Next layer', 'On the map'], ['tilt', '3D view', 'On the map'], ['legend', 'Hide the legend', 'On the map'], ['zoomIn', 'Zoom in', 'On the map'], ['zoomOut', 'Zoom out', 'On the map'], ['fit', 'Whole map', 'On the map'],
    ].map(([key, label, group, hint]) => ({ id: 'key-' + key, tab: 'keys', group, label, hint, words: 'key hotkey shortcut ' + key, kind: 'key', key })),
    { id: 'numbers', tab: 'keys', group: 'On the map', label: 'Teleport by number', hint: 'The same people, in the same order, as on the open card', words: 'key people', kind: 'people' },
    { id: 'controller', tab: 'keys', group: 'Controller', label: 'Open the map', hint: 'Hold both sticks in for a moment', words: 'gamepad xbox steam deck playstation', kind: 'switch', get: () => c.pad !== false, set: (v) => GM.config({ pad: v }) },

    // App
    { id: 'language', tab: 'app', group: 'General', label: 'Language', words: 'translation', kind: 'select', options: LANGUAGES, get: () => c.language, set: (v) => { GM.config({ language: v }); if (v !== 'English') GM.aside(`The mockup is only in English. In the app, everything changes to ${v} at once.`) } },
    { id: 'units', tab: 'app', group: 'General', label: 'Distances', words: 'units metric imperial feet meters', kind: 'seg', options: [['imperial', 'Feet'], ['metric', 'Metres']], get: () => c.units, set: (v) => GM.config({ units: v }) },
    { id: 'text', tab: 'app', group: 'General', label: 'Text and buttons', words: 'interface size scale zoom font', kind: 'seg', options: SIZES, get: () => String(c.textSize), set: (v) => GM.config({ textSize: +v }) },
    { id: 'connect', tab: 'app', group: 'General', label: 'Connect when a game starts', hint: 'And get its map the first time', words: 'automatic', ...sw('connectAuto') },
    { id: 'autostart', tab: 'app', group: 'General', label: 'Start with Windows', hint: 'Waits quietly in the tray', words: 'login boot', ...sw('autostart') },
    { id: 'updates', tab: 'app', group: 'General', label: 'Install updates by itself', hint: 'Never while a game is running', words: 'version upgrade', ...sw('autoUpdate') },
    { id: 'second', tab: 'app', group: 'General', label: 'Map on another monitor', words: 'second screen window', kind: 'switch', get: () => c.second, set: (v) => { GM.config({ second: v }); if (v) GM.aside('In the app, the map now opens as a window on your other monitor and stays there while you play.') } },
    { id: 'data', tab: 'app', group: 'General', label: 'Map data', words: 'download storage tiles', kind: 'button', text: 'Check for updates', hint: () => `${GM.game().name}, 310 MB, up to date`, run: done('The map is up to date') },
    { id: 'report', tab: 'app', group: 'Help', label: 'Report a problem', hint: 'Saves one file you can read first. Nothing is sent by itself', words: 'bug support diagnostics', kind: 'button', text: 'Save report', run: done('Saved to Downloads: game-maps-report.zip') },
    { id: 'translate', tab: 'app', group: 'Help', label: 'Add a language', hint: 'Anyone can translate the app', words: 'translation translate', kind: 'button', text: 'Open the guide', run: done('Opened the guide in your browser') },
    { id: 'logs', tab: 'app', group: 'Help', label: 'For developers', words: 'logs export world data folder', kind: 'buttons', buttons: [['Log files', done('Opened the log folder')], ['World data', done('Saved to Downloads: world.json')]] },
    { id: 'analytics', tab: 'app', group: 'Help', label: 'Share anonymous usage counts', hint: 'Never your name, worlds or pins', words: 'privacy analytics telemetry', ...sw('analytics') },
  ]
  // On the map these are for the game you play; in the launcher you pick the game.
  const scope = () => (S.scene === 'launcher' ? S.launcher.scope || 'g2' : S.game)
  const here = (s) => (!s.only || s.only === scope()) && (!s.when || s.when())
  const scopeName = (id) => GM.launcher.find((g) => (g.kit || g.id) === id).name
  GM.findSettings = (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return GM.settings.filter((s) => here(s) && words.every((w) => (s.label + ' ' + (s.words || '')).toLowerCase().includes(w)))
  }

  const Key = ({ s }) => {
    const on = S.rebind === s.key
    return html`<button class=${on ? 'keycap on' : 'keycap'} aria-label=${on ? 'Press a key' : `${s.label}: ${S.keys[s.key]}. Change`} onClick=${() => GM.set({ rebind: on ? null : s.key })}>${on ? 'Press a key' : S.keys[s.key]}</button>`
  }

  // A choice per friend. A long list starts with those you already said yes to, and can be searched.
  const Trust = () => {
    const [q, find] = useState('')
    const [all, showAll] = useState(false)
    const list = people()
    const long = list.length > 8
    // The order is made once, so nobody jumps away from under the pointer.
    const order = useMemo(() => [...list].sort((a, b) => !!b.trusted - !!a.trusted), [list.length, S.game])
    const found = q.trim() ? GM.findPeople(q, order) : order
    const shown = long && !all && !q.trim() ? found.slice(0, 6) : found
    return html`<div class="trust">
      ${long && html`<label class="field"><${Icon} n="search" /><input type="text" spellcheck=${false} autocomplete="off" placeholder="Find a friend" aria-label="Find a friend" value=${q} onInput=${(e) => find(e.currentTarget.value)} />${q && html`<button class="icb small" aria-label="Clear" onClick=${() => find('')}><${Icon} n="x" s /></button>`}</label>`}
      ${shown.map((p) => html`<div class="set" key=${p.id}><${Token} p=${p} size=${3} /><span class="grow set-name clip" title=${GM.name(p)}><${Name} p=${p} /></span><${Seg} label=${`When ${GM.name(p)} asks`} value=${p.trusted ? 'yes' : 'ask'} set=${(v) => GM.setAlways(p.id, v === 'yes')} options=${[['ask', 'Ask me'], ['yes', 'Always accept']]} /></div>`)}
      ${long && !q.trim() && html`<button class="btn small" onClick=${() => showAll(!all)}>${all ? 'Show fewer' : `Show all ${list.length}`}</button>`}
      ${!list.length && html`<p class="dim set-hint">Friends who use Game Maps show up here.</p>`}
      ${list.length > 0 && !shown.length && html`<p class="dim set-hint">No friend with Game Maps is called “${q.trim()}”.</p>`}
      <p class="dim set-hint">With “Always accept” you still get 5 seconds to cancel.</p>
    </div>`
  }

  GM.Setting = ({ s }) => {
    const id = 'set-' + s.id
    const hint = typeof s.hint === 'function' ? s.hint() : s.hint
    const text = html`<span class="grow"><span class="set-name">${s.label}</span>${hint && html`<span class="dim set-hint">${hint}</span>`}</span>`
    if (s.kind === 'switch') return html`<label class="set" for=${id}>${text}<${Switch} id=${id} label=${s.label} on=${s.get()} set=${s.set} /></label>`
    if (s.kind === 'slider') return html`<div class="set set-slide"><label for=${id}>${s.label}</label><span class="val">${s.text(s.get())}</span><${Slider} id=${id} label=${s.label} min=${s.min} max=${s.max} step=${s.step} value=${s.get()} text=${s.text(s.get())} set=${s.set} /></div>`
    if (s.kind === 'seg') return html`<div class="set">${text}<${Seg} label=${s.label} value=${s.get()} set=${s.set} options=${s.options} /></div>`
    if (s.kind === 'select') return html`<label class="set" for=${id}>${text}<span class="select"><select id=${id} value=${s.get()} onChange=${(e) => s.set(e.currentTarget.value)}>${s.options.map((o) => html`<option key=${o} value=${o}>${o}</option>`)}</select><${Icon} n="chevron-down" s /></span></label>`
    if (s.kind === 'button') return html`<div class="set">${text}<button class="btn" onClick=${s.run}>${s.icon && html`<${Icon} n=${s.icon} s />`}${s.text}</button></div>`
    if (s.kind === 'buttons') return html`<div class="set">${text}<span class="row">${s.buttons.map(([t, run]) => html`<button key=${t} class="btn" onClick=${run}>${t}</button>`)}</span></div>`
    if (s.kind === 'screen') return html`<div class="set set-screen"><${ScreenPicker} /><button class="btn small plain" onClick=${() => GM.go('layout')}><${Icon} n="scaling" s />Edit on the real screen</button></div>`
    if (s.kind === 'key') return html`<div class="set">${text}<${Key} s=${s} /></div>`
    if (s.kind === 'people') {
      const list = GM.numbers()
      return html`<div class="set people-keys">${text}<span class="row">${list.map((p, i) => html`<span key=${p.id} class="pk"><${Token} p=${p} size=${2.6} /><${Kbd}>${i + 1}<//><span class="sr">${GM.name(p)}</span></span>`)}
        ${list.length > 1 && html`<span class="pk"><${Everyone} size=${2.6} n=${GM.others().filter(GM.canMove).length + 1} /><${Kbd}>${list.length + 1}<//><span class="sr">Everyone</span></span>`}</span></div>`
    }
    if (s.kind === 'trust') return html`<${Trust} />`
    return null
  }

  // Shared by the map and the launcher.
  GM.SettingsBody = ({ children }) => {
    const g = GM.game()
    const ref = useRef()
    const q = S.find.trim()
    useEffect(() => { if (ref.current) ref.current.scrollTop = 0 }, [S.tab, !!q])
    const list = q ? GM.findSettings(q) : GM.settings.filter((s) => s.tab === S.tab && here(s))
    const groups = []
    for (const s of list) {
      const name = q ? GM.TABS.find(([id]) => id === s.tab)[1] : s.only ? `Only for ${scopeName(s.only)}` : s.group
      let gr = groups.find((x) => x.name === name)
      if (!gr) groups.push((gr = { name, list: [] }))
      gr.list.push(s)
    }
    return html`
      <div class="set-top">
        <label class="field"><${Icon} n="search" /><input type="text" spellcheck=${false} placeholder="Find a setting" aria-label="Find a setting" value=${S.find} onInput=${(e) => GM.set({ find: e.currentTarget.value })} />${S.find && html`<button class="icb small" aria-label="Clear" onClick=${() => GM.set({ find: '' })}><${Icon} n="x" s /></button>`}</label>
        ${children}
      </div>
      <div class="set-tabs" role="tablist" aria-label="Settings pages">${GM.TABS.map(([id, name]) => html`<button key=${id} role="tab" aria-selected=${String(!q && S.tab === id)} onClick=${() => GM.set({ tab: id, find: '' })}>${name}</button>`)}</div>
      <div class="set-list scroll" ref=${ref} role="tabpanel">
        ${groups.map((gr) => html`<section key=${gr.name}><h3>${gr.name}</h3>${gr.list.map((s) => html`<${GM.Setting} key=${s.id} s=${s} />`)}</section>`)}
        ${!list.length && html`<div class="empty"><b>No setting called “${q}”</b><p class="dim">Try another word, such as “size” or “key”.</p></div>`}
        ${!q && S.tab === 'keys' && html`<button class="btn" onClick=${() => { Object.assign(S.keys, GM.defaultKeys); GM.set({}) }}><${Icon} n="rotate-ccw" s />Reset all keys</button>`}
      </div>`
  }
  GM.defaultKeys = { ...S.keys }

  GM.Settings = () => html`<aside class="settings" aria-label="Settings">
    <${GM.SettingsBody}><button class="icb" aria-label="Close settings" onClick=${() => GM.set({ panel: null, find: '' })}><${Icon} n="x" /></button><//>
  </aside>`
})()
