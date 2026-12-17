'use strict';
// Names are short in the panel. The last words in a row are additional search terms.
const categories = {
  display:['Map & HUD','sliders-horizontal'],
  discovery:['Pins & discovery','map-pin'],
  navigation:['Tracking & alerts','navigation'],
  party:['Multiplayer','users'],
  keys:['Controls','keyboard'],
  general:['General','settings-2'],
  system:['Connection & data','hard-drive']
};
const settingsRows = {
  display:[
    ['pinSize','Pin size',[60,160,5],'','icon marker scale'],
    ['miniOpacity','Mini-map opacity',[15,100,1],'','minimap transparency radar'],
    ['opacity','Map opacity',[40,100,2],'How much of the game shows through.','transparency'],
    ['mini','Mini-map while playing','switch','','minimap hud'],
    ['layout','Position and size','Edit layout','Move or resize the map and mini-map.','corner screen location'],
    ['clock','Time and weather','switch','Show on the mini-map.','day clock'],
    ['rotate','Rotate with view','switch','Keep your heading up on the mini-map.','north orientation'],
    ['autoHide','Hide mini-map for alerts','switch','Keep nearby threats and pings visible.','danger'],
    ['screen','Map on another monitor','switch','Keep the map open while playing.','second screen window']
  ],
  discovery:[
    ['labels','Pin names','switch','Show names as you zoom in.','text labels'],
    ['declutter','Declutter pins','switch','Reduce overlap in dense areas.','hide overlap'],
    ['previews','Pin previews','switch','Show location photos in pin details.','pictures'],
    ['autoFound','Mark collectibles found','switch','Check off items as you walk up to them.','automatic'],
    ['death','Mark where you die','switch','Find your gear after respawning.','bag grave'],
    ['creatures','Nearby creatures','switch','','enemies'],
    ['animals','Include animals','switch','','wildlife'],
    ['fog','Fog of war','switch','Reveal the map as you explore.','spoilers'],
    ['fogPins','Hide unexplored pins','switch','','fog'],
    ['reveal','Reveal distance',[50,500,10],'','fog radius'],
    ['trail','Path history','switch','Show where you’ve walked this session.','trail'],
    ['clear-trail','Clear path history','Clear','','reset trail']
  ],
  navigation:[
    ['teleport','Teleport','switch','Show travel actions in supported games.','move bring send'],
    ['route','Route to what you track','switch','Draw the walking path on both maps.','directions'],
    ['waypoint','Waypoint in the game','switch','Show the target and distance over the game.','marker'],
    ['focusSize','Tracked and objective size',[100,180,5],'','waypoint scale'],
    ['danger','Danger alert','switch','Point out nearby threats at the screen edges.','enemies'],
    ['radius','Alert distance',[5,100,5],'','danger radius']
  ],
  party:[
    ['sync','Play together','switch','Connect to friends who use Game Maps.','multiplayer sync co-op'],
    ['shareProgress','Share progress','switch','Share found items and explored areas.','fog'],
    ['friends','Friends over the game','switch','Show names and distances.','markers'],
    ['pings','Pings in the game','switch','Pings stay visible for 30 seconds.','markers'],
    ['native','Use the game’s own map too','switch','Move your shared waypoint when you ping.','sync'],
    ['peep','Track resources in PEEP.R','switch','Use a free survey slot while tracking.','grounded 2'],
    ['trust','Always accept from','trust','You have 5 seconds to cancel a teleport.','requests trusted players'],
    ['check','Connection check','Test','Check the connection to friends.','diagnostics']
  ],
  keys:[
    ['mapKey','Open or close map','key','','shortcut hotkey'],
    ['back','Teleport back','key','Press again to go back another step.','return undo'],
    ['mark','Quick mark','key','Drop a pin where you stand.','pin'],
    ['nearest','Track nearest','key','Closest unfound pin in your filters.','track'],
    ['accept','Accept a request','key','','friends'],
    ['decline','Decline or cancel','key','','friends'],
    ['zoomIn','Zoom in','key','','plus'],
    ['zoomOut','Zoom out','key','','minus'],
    ['controller','Open map with controller','switch','Hold both sticks in.','gamepad']
  ],
  general:[
    ['language','Language','select','','translation locale'],
    ['metric','Metric units','switch','Distances in meters and kilometers.','units feet miles'],
    ['autoScale','Auto interface size','switch','Scale text and panels to your screen.','tv size'],
    ['autoConnect','Connect to games automatically','switch','Download maps the first time you play.','launch'],
    ['startup','Start with Windows','switch','Start quietly in the tray.','startup'],
    ['autoUpdate','Install updates automatically','switch','Apply updates when you’re not playing.','version'],
    ['analytics','Share anonymous usage counts','switch','Help improve Game Maps. Excludes names, locations, worlds and pins.','analytics privacy']
  ],
  system:[
    ['connect','Connect automatically','switch','Connect when this game starts.','manual'],
    ['diagnostics','Connection','Details','Check the game link and map version.','diagnostics'],
    ['map-data','Map data','Manage','Review map files in your library.','download update'],
    ['export','Save pins to a file','Export','Copy this world’s custom pins.','json backup'],
    ['import','Add pins from a file','Import','Preview pins before adding them.','json restore'],
    ['logs','Log files','View','Review recent events.','advanced'],
    ['report','Report a problem','Save report','Review the file before sharing it.','support bug']
  ]
};
function getSetting(id) { return id in options?options[id]:prefs[id]; }
function changeSetting(id,val) { (id in options?options:prefs)[id]=val; }
function slider(id,range,label) {
  const [min,max,step]=range, value=getSetting(id), v=100*(value-min)/(max-min);
  return `<div class="slider flex">
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}" style="--v:${v}%" data-pref="${id}">
    <output>${['radius','reveal'].includes(id)?units(value):value+'%'}</output></div>`;
}
function previewPin() {
  return `<div class="setting-preview pin-preview">
    <span class="map-sample" style="background-image:url('${src(data.layers[layers()[0]].replace('.webp','-small.webp'))}');opacity:${prefs.opacity/100}"></span>
    <div id="preview-icons" style="--mag:${prefs.pinSize/100}">${(game==='g2'?['outpost','lab','milk']:['cave','weapon','bunker']).map(id=>`<span class="mark-shape" style="--c:${color(id)}">${categoryIcon(id,20)}</span>`).join('')}</div>
  </div>`;
}
function settingsView() {
  const search=settingsSearch.trim().toLowerCase();
  const entries=(search?Object.entries(settingsRows).flatMap(([category,rows])=>rows.filter(row=>[row[1],row[3],row[4],categories[category][0]].join(' ').toLowerCase().includes(search))):settingsRows[settingsTab])
    .filter(([id])=>!['peep','native'].includes(id)||game==='g2');
  const display=!search&&settingsTab==='display';
  return `<div class="settings-head spread"><h2>${search?'Search results':categories[settingsTab][0]}</h2>
    <div class="small flex">${search?entries.length+' settings':ico('check',15)+' Auto-saved'}</div></div>
    ${display?`<div class="preview-pair">${entries.slice(0,2).map(([id,title,range],i)=>`<div class="preview-card">${i?`<div class="setting-preview mini-preview" style="background-image:url('${src('backgrounds/'+spec.bg+'.jpg')}')">${miniMap(true)}</div>`:previewPin()}<div class="preview-info"><b>${title}</b>${slider(id,range,title)}</div></div>`).join('')}</div>`:''}
    <div class="setting-list">${entries.slice(display?2:0).map(settingRow).join('')}</div>
    ${entries.length?'':'<div class="empty">'+ico('search',32)+'<b>No matching settings</b>Try “pins”, “teleport” or “keys”.</div>'}`;
}
function settingRow([id,title,kind,hint]) {
  const value=getSetting(id);
  const scoped=id in options || id==='mapKey';
  const label=`<div class="grow"><span class="setting-name">${esc(title)}${scoped?'<span class="scope-dot" title="For '+data.name+'"></span>':''}</span>${hint?'<small>'+esc(hint)+'</small>':''}</div>`;
  const off=(id==='animals'&&!options.creatures)||(id==='radius'&&!options.danger)||(['reveal','fogPins'].includes(id)&&!prefs.fog)||(id==='shareProgress'&&!options.sync);
  let ctrl;
  if (kind==='switch') ctrl=toggle('pref-'+id,title,value,'toggle:'+id);
  else if (Array.isArray(kind)) ctrl=slider(id,kind,title);
  else if (kind==='select') ctrl=`<select data-pref="language" aria-label="Language">${['English','Español','Português','Русский','中文'].map(n=>`<option ${n===value?'selected':''}>${n}</option>`).join('')}</select>`;
  else if (kind==='key') ctrl=b('binding:'+id,keycap(value),'','key-binding',a11y('Change '+title+' key'));
  else if (kind==='trust') {
    if (!appFriends().length) return '';
    ctrl=directory(friendsByName().filter(p=>p.kind!=='instant'),p=>
      `<div class="receipt-row flex">${avatar(p)}<span class="grow">${esc(p.name)}</span>${toggle('trust-'+p.id,'Always accept from '+p.name,trust.has(p.id),'trust:'+p.id)}</div>`,'Search friends');
  }
  else ctrl=b('setting:'+id,kind,id==='layout'?'move':'','compact '+(id==='layout'?'tinted':''));
  return `<div class="setting-row ${kind==='trust'?'trust-list':''}" ${off?'inert style="opacity:.58"':''}>${label}${ctrl}</div>`;
}
function settingsNav() {
  return Object.entries(categories).map(([id,[title,icon]])=>b('settings-tab:'+id,title,icon,settingsTab===id&&!settingsSearch?'on':'ghost',pressed(settingsTab===id&&!settingsSearch))).join('');
}
function renderSettings() {
  $('#stage').innerHTML=`<section class="settings-shell paper">
    <header class="settings-top">
      <div class="flex"><img src="../kit/logo.svg" alt=""><h2>Settings</h2></div>
      <div class="search">${ico('search')}<input id="setting-query" aria-label="Search settings" placeholder="Search settings" value="${esc(settingsSearch)}">
      ${ib('clear-settings','Clear settings search','x','ghost compact',settingsSearch?'':'hidden')}</div>
      ${ib('dismiss','Close settings','x','ghost')}
    </header>
    <div class="settings-columns">
      <aside><nav class="settings-nav" aria-label="Setting groups">${settingsNav()}</nav>
        <div class="game-scope"><img src="${art(data.id)}" alt=""><b>${data.name}</b>
          <div class="small"><span class="scope-dot"></span> Applies to this game</div></div>
      </aside>
      <div class="settings-main scroll">${settingsView()}</div>
    </div>
  </section>`;
  watchDirectory();
}
function updateSettings(reset=false) {
  const panel=$('.settings-main');
  if (!panel) return;
  const y=panel.scrollTop;
  preserveView(panel,settingsView());
  preserveView($('.settings-nav'),settingsNav());
  panel.scrollTop=reset?0:y;
  $('[data-act="clear-settings"]').hidden=!settingsSearch;
}
function settingInput(el) {
  if (el.id==='setting-query') {settingsSearch=el.value;updateSettings(true);return;}
  const id=el.dataset.pref;
  if (!id) return;
  if (id==='language') {prefs.language=el.value;toast('Language selected · Prototype stays in English.','languages');return;}
  const v=Number(el.value);
  changeSetting(id,v);
  el.style.setProperty('--v',100*(v-el.min)/(el.max-el.min)+'%');
  el.nextElementSibling.textContent=['radius','reveal'].includes(id)?units(v):v+'%';
  $('#preview-icons')?.style.setProperty('--mag',prefs.pinSize/100);
  $('.map-sample')?.style.setProperty('opacity',prefs.opacity/100);
  $('.setting-preview .mini-map')?.style.setProperty('opacity',prefs.miniOpacity/100);
}
let rebinding='';
function bindKey(e) {
  if (e.key==='Escape') return closeModal();
  if (['Shift','Control','Meta','Alt'].includes(e.key)) return;
  prefs[rebinding]=e.key===' '?'Space':e.key.length===1?e.key.toUpperCase():e.key;
  closeModal();updateSettings();
}
function settingAction(act,id) {
  if (act==='settings-tab'||act==='clear-settings') {
    if (id) settingsTab=id;
    settingsSearch='';$('#setting-query').value='';updateSettings(true);return;
  }
  if (act==='toggle') {
    changeSetting(id,!getSetting(id));updateSettings();
    if (id==='screen') toast(prefs.screen?'Map window ready on display 2.':'Second display closed.','monitor');
    return;
  }
  if (act==='binding') {
    rebinding=id;
    return showModal('Change shortcut','<p class="muted">Press a key to bind it, or Esc to cancel.</p>','binding');
  }
  if (act!=='setting') return;
  if (id==='layout') return setScene('layout');
  if (id==='map-data') return setScene('launcher');
  if (id==='clear-trail') { S.path=[];return toast('Path history cleared.'); }
  const messages={
    check:['Connection check',live()&&options.sync?(appFriends().length?appFriends().length+' friends linked through Game Maps.':'No friends connected through Game Maps.'):'Join a live game and turn on Play together to test.','wifi'],
    diagnostics:['Connection',data.name+' · '+(live()?'Connected as host. Live position, tracking and teleport are available.':'Saved map. Start this game for live controls.'),'activity'],
    logs:['Recent events',live()?'Map data ready. Game connected. World loaded. Party synchronized.':'Map data ready. Waiting for game.','file-text'],
    report:['Report ready','The report preview includes game version, connection events and recent errors. Nothing was sent.','file-text'],
    export:['Pin export preview',catById('custom').total+' custom pins in '+worldName()+'. No files are written in this preview.','file-down'],
    import:['Import pins','A file picker would open here to preview new locations before importing.','file-up']
  };
  if (messages[id]) infoBox(...messages[id]);
}
