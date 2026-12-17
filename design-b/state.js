'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const fmt = n => n.toLocaleString('en-US');
const src = path => '../kit/' + path;
const art = (id, kind = 'hero') => src('covers/' + id + '-' + kind + (kind === 'logo' ? '.png' : '.jpg'));
const keycap = key => '<kbd>' + esc(key) + '</kbd>';
const a11y = name => 'aria-label="' + esc(name) + '" title="' + esc(name) + '"';
const pressed = on => 'aria-pressed="' + Boolean(on) + '"';
function ico(name, size = 18, cls = '') {
  const svg = name?.startsWith('builtin:') ? GLYPHS[name.slice(8)] : ICONS[name];
  return `<svg class="ico ${cls}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">${svg || ICONS['map-pin']}</svg>`;
}
function b(act, label, icon, cls = '', attr = '') {
  return `<button type="button" class="btn ${cls}" data-act="${esc(act)}" ${attr}>${icon ? ico(icon) : ''}${label}</button>`;
}
function ib(act, name, icon, cls = '', attr = '') {
  return b(act, '', icon, 'iconbtn ' + cls, a11y(name) + ' ' + attr);
}
const liveDot = '<span class="live-dot"></span>';
const scenes = { launcher:'Launcher', map:'In-game map', teleport:'Teleport', settings:'Settings', playing:'While playing', layout:'Edit layout' };
const gameList = [
  {id:'grounded-2', name:'Grounded 2', kit:'g2', size:428},
  {id:'sons-of-the-forest', name:'Sons of the Forest', kit:'sotf', size:612},
  {id:'valheim', name:'Valheim', generated:true},
  {id:'sunkenland', name:'Sunkenland', size:184, update:true},
  {id:'stranded-deep', name:'Stranded Deep', generated:true},
  {id:'enshrouded', name:'Enshrouded', size:736},
  {id:'subnautica-2', name:'Subnautica 2', size:296, missing:true}
];
const defaults = {
  pinSize:100, miniOpacity:94, opacity:100, focusSize:120, hideFound:false,
  mini:true, rotate:false, autoHide:true, clock:true, follow:false, teleport:true,
  declutter:true, previews:true, labels:true, route:true, waypoint:true, metric:true,
  fog:false, fogPins:false, reveal:200, trail:false, autoScale:true, screen:false,
  language:'English', startup:true, autoUpdate:true, autoConnect:true, analytics:false,
  controller:true, mapKey:'M', back:'Backspace', mark:'F6', nearest:'F7', accept:'F8',
  decline:'F9', zoomIn:'=', zoomOut:'-', heading:true
};
const gameDefaults = {
  death:true, autoFound:true, creatures:true, animals:false, danger:true, radius:30,
  sync:true, shareProgress:false, friends:true, native:true, peep:false, pings:true, connect:true
};
const prefs = {...defaults};
const byGame = {g2:{...gameDefaults}, sotf:{...gameDefaults}};
const games = {
  g2: {
    worlds:['Brookhollow Park','Backyard camp','Solo run'], center:[.512, .389], scale:2.75,
    track:'Statue Checkpoint', find:'Mega Milk Molar', bg:'g2-tree', hud:'g2-scorpion',
    party:[
      ['Max', .478, .425, '#d8fb55', 'host'],
      ['Willow', .418, .357, '#ffac78', 'instant'],
      ['Hoops', .552, .481, '#7bdffa', 'ask'],
      ['Pete', .614, .407, '#c7adff', 'auto']
    ]
  },
  sotf: {
    worlds:['Puffton Island','Coastal base','Hard survival'], center:[.303,.394], scale:2.45,
    track:'Bunker A', find:'Rebreather', bg:'sotf-waterfall', hud:'sotf-shore',
    party:[
      ['You', .287, .436, '#d8fb55', 'host'],
      ['Robin', .202, .373, '#7bdffa', 'ask'],
      ['Kelvin', .366, .466, '#ffbc77', 'companion']
    ]
  }
};
let game = 'g2', running = 'grounded-2', scene = 'map', returnScene = 'map';
let S, data, spec, options, worldIndex = 0;
const saves = {}, trust = new Set(['g2-4']);
const reviewCounts = [1,2,4,8,16,40];
let peopleCount = 4;
let collapsed = false, mode = '', pop = '', modal = '', minimised = false;
let activeGame = '', settingsTab = 'display', settingsSearch = '', layoutFrom = 'map';
let mapRect = null;
const initialMini = () => ({x:.975, y:.04, size:1});
const miniRects = {g2:initialMini(), sotf:initialMini()};
const kitGame = () => gameList.find(x => x.kit === game);
const live = () => worldIndex === 0 && running === data.id && !activeGame;
const player = id => S.party.find(p => p.id === id);
const companions = () => S.party.filter(p => p.kind==='companion');
const me = () => S.party[0];
const friends = () => S.party.slice(1).filter(p => p.kind !== 'companion');
const layers = () => Object.keys(data.layers);
const layerName = layer => ({park:'Park', abyss:'Abyss', surface:'Surface', caves:'Caves'})[layer];
const isMap = () => scene === 'map' || scene === 'teleport';
const allPins = () => S.pins;
const pinById = id => S.lookup.get(id);
const catById = id => S.categories.get(id);
const worldName = () => spec.worlds[worldIndex];
const same = (p, q) => p && q && p.id === q.id;
const locationOf = p => ({u:p.u, v:p.v, layer:p.layer});
const meters = layer => data.layerMetersAcross?.[layer] || data.metersAcross;
const distance = (p, from = me()) => Math.round(Math.hypot(from.u-p.u, from.v-p.v)*meters(p.layer));
function units(m) {
  if (!prefs.metric) return fmt(Math.round(m*3.28084)) + ' ft';
  return m >= 1000 ? (m/1000).toFixed(2) + ' km' : fmt(m) + ' m';
}
function away(p) {
  if (!live()) return layerName(p.layer);
  if (p.layer !== me().layer && (p.kind || game === 'g2')) return layerName(p.layer);
  return units(distance(p));
}
const sum = ids => ids.reduce((n,id) => n + (catById(id)?.total || 0), 0);
const palette = {
  landmark:'#ffcb70', outpost:'#c4aaff', lab:'#92ddff', mixr:'#ffb785', teleporter:'#84e2e6',
  burgl:'#b3e2c6', analyzer:'#ffd28d', 'comm-array':'#94caf8', science:'#ffa8d6', milk:'#f9eab2',
  note:'#e7d9c7', boss:'#ff8d79', key:'#ffe598', resource:'#acdd8b', cache:'#f7bc73',
  cave:'#dbc2ff', bunker:'#81d9ff', gps:'#ffcb70', weapon:'#fda38c', ammo:'#fcce8d',
  custom:'#dafe60', disk:'#b7b8ff', tool:'#8ae7da', upgrade:'#82dac9', food:'#bbdf95'
};
const color = id => palette[id] || '#d6ddeb';
function categoryIcon(id, size = 18) {
  const icon = catById(id)?.icon;
  if (icon && !icon.startsWith('builtin:')) return `<img class="item-art" width="${size}" height="${size}" src="${src(icon)}" alt="">`;
  return ico(icon || 'map-pin', size);
}
function itemArt(p, size = 28) {
  if (p.kind) return avatar(p);
  const img = p.icon && !p.icon.startsWith('builtin:') && !p.icon.includes('Marker_POI');
  if (img) return `<img alt="" width="${size}" height="${size}" class="item-art" src="${src(p.icon)}">`;
  return categoryIcon(p.category, size*.8);
}
function avatar(p, cls = '') {
  const artPath = KIT[game].playerArt['T_UI_PlayerIcon_'+p.name+'.png'];
  const initials=p.name.split(/[ _-]+/).slice(0,2).map(part=>[...part][0]).join('').toLocaleUpperCase();
  const mark=p.kind==='companion'?ico('axe',18)+(p.number?`<b>${p.number}</b>`:''):esc(p.tag||initials);
  return `<span aria-hidden="true" class="avatar ${cls} ${p.kind} ${!artPath?'initials':''}" style="--person:${p.color}">${artPath ? `<img alt="" src="${src(artPath)}">` : mark}</span>`;
}
function newSave() {
  const layer = layers()[0], party = createParty(game,peopleCount);
  const pins = [...data.pins];
  const categories = new Map(data.categories.map(c => [c.id,c]));
  categories.set('custom',{id:'custom',name:'My pins',icon:'builtin:pin',total:0});
  const tracked = pins.find(p => p.name === spec.track);
  const found = new Set();
  if (worldIndex === 0) pins.forEach((p,i) => {
    if (i % 9 === 3 && p.name !== spec.find && p !== tracked && p.category !== 'resource') found.add(p.id);
  });
  return {
    party,pins,categories,lookup:new Map(pins.map(p=>[p.id,p])),layer, tracked, found,
    hidden:new Set(data.categories.filter(c => !c.visible && c.id !== 'custom').map(c => c.id)),
    solo:null,expanded:new Set(['places']), savedViews:[],tab:'filters',progress:'', query:'', recent:[spec.find],
    selected:null, follow:null, history:[], notes:{}, timers:{}, ping:null,
    roster:emptyRoster(), batch:null, inbox:[],
    left:true, right:true, camera:{u:spec.center[0], v:spec.center[1], zoom:1, tilted:false},
    statuses:{}, requests:0, incoming:null, showSearch:false, path:[], customIndex:0
  };
}
function useGame(id, index = 0) {
  game=id; data=KIT[id]; spec=games[id]; options=byGame[id]; worldIndex=index;
  S = saves[id+index] ||= newSave();
  if (S.party.length!==peopleCount) resizeParty(peopleCount);
  activeGame=''; mode=''; pop='';
}
function setScene(next, review = false) {
  if (!scenes[next]) next='map';
  if (modal) closeModal();
  if (review) {
    activeGame=''; minimised=false;
    if (next !== 'launcher') { useGame(game); running=data.id; }
    S.left=true; S.right=true; S.selected=null; S.showSearch=false; S.query=''; S.tab='filters'; S.follow=null;
    S.layer=layers()[0]; S.roster=emptyRoster(); S.batch=null;
    S.camera={u:spec.center[0], v:spec.center[1], zoom:1, tilted:false};
    if (next === 'teleport') S.selected=allPins().find(p=>p.name===spec.track);
    if (next === 'playing') incomingRequest();
  }
  if (S) rankFriends();
  if (next === 'settings') {
    settingsTab='display'; settingsSearch='';
    returnScene=review ? 'map' : scene;
  }
  if (next === 'layout') {
    layoutFrom=review ? 'map' : scene;
    beginLayout();
  }
  if (next === 'playing' && !review && !S.incoming && !S.seenIncoming && live()) incomingRequest();
  scene=next; mode=''; pop='';
  writeReviewHash();
  $('#notices').replaceChildren();
  render();
}
function reviewBar() {
  document.body.classList.toggle('clean',collapsed);
  $('#review').innerHTML=collapsed ? ib('review','Show review bar','panel-top-open','restore-review') : `
    <div class="review-brand">${ico('panels-top-left',16)} Design B <span>/</span> Review</div>
    <div class="scene-tabs">${Object.entries(scenes).map(([id,name])=>b('jump:'+id,name,'',scene===id?'on':'',pressed(scene===id))).join('')}</div>
    <div class="review-end"><label class="flex">People<select id="people-count">${reviewCounts.map(n=>`<option ${n===peopleCount?'selected':''}>${n}</option>`).join('')}</select></label>
    <select aria-label="Review game" id="game-switch">${Object.keys(games).map(id=>`<option value="${id}" ${id===game?'selected':''}>${KIT[id].name}</option>`).join('')}</select>
    ${ib('review','Hide review bar','chevron-up')}</div>`;
}
function writeReviewHash() {
  const hash='#'+scene+(peopleCount!==4?'&people='+peopleCount:'')+(game!=='g2'?'&game='+game:'');
  if (location.hash!==hash) history.replaceState(null,'',hash);
}
function readReviewHash() {
  const [next,...params]=location.hash.slice(1).split('&');
  const query=new URLSearchParams(params.join('&'));
  const n=Number(query.get('people'));
  peopleCount=reviewCounts.includes(n)?n:4;
  useGame(query.get('game')==='sotf'?'sotf':'g2');
  running=data.id;
  setScene(next||'map',true);
}
function render() {
  reviewBar();
  const stage=$('#stage');
  stage.className=scene + (activeGame?' extra':'');
  stage.style.backgroundImage = scene==='launcher' ? '' : 'url("'+(activeGame ? art(activeGame) : src('backgrounds/'+ (scene==='playing'||scene==='layout'?spec.hud:spec.bg)+'.jpg'))+'")';
  if (scene==='launcher') renderHome();
  else if (scene==='settings') renderSettings();
  else if (scene==='layout') renderLayout();
  else if (scene==='playing') renderPlaying();
  else if (activeGame) renderExtra();
  else renderAtlas();
}
let noticeHandle;
function toast(text, icon = 'check', action = '', ms = 3100) {
  clearTimeout(noticeHandle);
  $('#notices').innerHTML=`<div class="toast">${ico(icon,19)}<span>${esc(text)}</span>${action}</div>`;
  noticeHandle=setTimeout(()=>$('#notices').replaceChildren(),ms);
}
function showModal(title, body, type = 'info') {
  const dlg=$('#dialog');
  modal=type;
  dlg.innerHTML=`<div class="dialog-head"><h2 id="modal-title">${esc(title)}</h2>${ib('cancel','Close dialog','x','ghost')}</div>${body}`;
  dlg.setAttribute('aria-labelledby','modal-title');
  if (!dlg.open) dlg.showModal();
  watchDirectory(dlg);
  const field=$('input:not([type=checkbox]),textarea',dlg);
  if (field) { field.focus(); field.select(); }
}
function closeModal() { modal=''; $('#dialog').close(); $('#dialog').replaceChildren(); }
function infoBox(title, text, icon='info') {
  showModal(title, `<div class="info-text">${ico(icon,24)}<p>${esc(text)}</p></div><footer>${b('cancel','Done','check','primary')}</footer>`);
}
function backdropLines() {
  const family = (x,y,k) => Array.from({length:36},(_,i)=>{
    const r=42+i*22, q=i/50;
    const pts=[];
    for(let j=0; j<=162; j++) {
      const a=j/162*Math.PI*2;
      const radius=r*(1+.11*Math.sin(a*4+q*3)+.06*Math.cos(a*7+k+q*4)+.15*Math.cos(a*2+k)+.03*Math.sin(a*11+q*5));
      pts.push((x+Math.cos(a)*radius).toFixed(1)+','+(y+Math.sin(a)*radius*.81).toFixed(1));
    }
    return '<polyline points="'+pts.join(' ')+'"/>';
  }).join('');
  return '<svg class="contours" viewBox="0 0 1720 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4">'+family(80,115,1)+family(1630,795,2)+'</g></svg>';
}
