'use strict';
function renderLeft() {
  if (!$('#left')) return;
  const el=$('#left');
  el.className='paper explorer'+(S.left?'':' folded');
  if (!S.left) {
    el.innerHTML=ib('left','Show filters','panel-left-open','ghost')+ib('search','Search places','search','ghost');
    return;
  }
  const current=document.activeElement?.id==='search';
  const caret=current?$('#search').selectionStart:0;
  const total=sum(data.categories.map(c=>c.id));
  preserveView(el,`
    <div class="world-head" style="--image:url('${art(data.id)}')">
      <div class="world-main flex">
        ${b('launcher','<img src="../kit/logo.svg" alt="">','','app-link',a11y('Game Maps launcher'))}
        ${b('worlds',`<span class="trim">${esc(data.name)}</span>${ico('chevron-down',16)}`,'','world-name',a11y('Switch world')+' aria-expanded="'+(pop==='worlds')+'"')}
        ${ib('left','Hide filters','panel-left-close','ghost compact')}
      </div>
      <div class="flex world-meta">${live()?liveDot:ico('archive',15)}${esc(worldName())}<span class="dot-text">·</span>${live()?'Connected':'Saved'}</div>
    </div>
    <div class="search-row"><div class="search">${ico('search',19)}
      <input id="search" aria-label="Search pins" autocomplete="off" spellcheck="false" placeholder="Search ${fmt(total)} pins" value="${esc(S.query)}">
      ${S.showSearch || S.query?ib('clear','Clear search','x','compact ghost'):keycap('/')}
    </div></div>
    <div id="explorer-view">${explorerContent()}</div>
    ${pop==='worlds'?worldMenu():''}
  `);
  if (current) { $('#search').focus(); $('#search').setSelectionRange(caret,caret); }
}
function worldMenu() {
  return `<div class="world-menu paper">
    <div class="caps">Worlds</div>
    ${spec.worlds.map((name,i)=>b('world:'+i,`<span class="grow">${esc(name)}</span>${i===0&&running===data.id?liveDot:''}${worldIndex===i?ico('check'):''}`,'map',worldIndex===i?'on':'ghost')).join('')}
    ${b('launcher','All games','layout-grid','outline')}</div>`;
}
function explorerContent() {
  if (S.query || S.showSearch) return searchView();
  return `<div class="tabs">${[['filters','Filters'],['pins','My pins'],['progress','Progress']].map(([id,t])=>b('tab:'+id,t,'',id===S.tab?'current':'',pressed(id===S.tab))).join('')}</div>
    ${S.tab==='filters'?filters():S.tab==='pins'?myPins():progress()}`;
}
function filters() {
  const allVisible=data.categories.every(c=>isShown(c.id));
  const noneVisible=data.categories.every(c=>!isShown(c.id));
  const summary=S.solo?`<div class="solo-line spread"><b class="trim">${esc(S.solo.name)} only</b>${b('restore','Restore','undo-2','compact tinted')}</div>`:
    `<div class="filters-head spread"><span class="caps">Categories</span><div class="flex">
    ${b('all','Show all','','ghost compact',allVisible?'disabled':'')}${b('none','Hide all','','ghost compact',noneVisible?'disabled':'')}</div></div>`;
  const list=data.groups.map(group=>{
    const open=S.expanded.has(group.id), ids=group.categories;
    const any=ids.some(isShown);
    return `<section class="category-group">
      <div class="category-line section-line">
        ${b('group:'+group.id,`<span class="grow">${esc(group.name)}</span>`,'chevron-'+(open?'down':'right'),'line-btn','aria-expanded="'+open+'"')}
        ${visibilityButton('group-vis:'+group.id,group.name,any)}
      </div>
      ${open?ids.map(categoryLine).join(''):''}
    </section>`;
  }).join('');
  return `${summary}<div class="scroll categories">${list}</div>
    <div class="filter-foot">
      <div class="spread">
        ${b('views',`Views${S.savedViews.length?' ('+S.savedViews.length+')':''}`,'book-marked','compact ghost')}
        ${b('save-view','Save view','bookmark-plus','compact outline')}
      </div>
      <div class="spread flex show-found"><label for="found-toggle">Show found</label>${toggle('found-toggle','Show found',!prefs.hideFound,'found-toggle')}</div>
    </div>`;
}
function visibilityButton(action,name,visible) {
  return ib(action,(visible?'Hide ':'Show ')+name,visible?'eye':'eye-off','compact ghost '+(!visible?'off':''),pressed(visible));
}
function categoryLine(id) {
  const c=catById(id),shown=isShown(id), solo=S.solo?.ids.includes(id);
  if (!c) return '';
  return `<div class="category-line ${shown?'':'hidden-cat'} ${solo?'solo':''}">
    ${b('vis:'+id,`<span class="cat-icon" style="color:${color(id)}">${categoryIcon(id,18)}</span><span class="grow">${esc(c.name)}</span><span class="cat-count">${fmt(c.total)}</span>`,'','line-btn',a11y('Toggle '+c.name))}
    ${b('only:'+id,solo?'Undo':'Only','','compact only '+(solo?'on':'ghost'),a11y(solo?'Restore previous filters':'Only '+c.name))}
    ${visibilityButton('vis:'+id,c.name,shown)}
  </div>`;
}
function setVisibility(ids) {
  if (S.solo) {
    S.hidden=new Set([...S.categories.keys()].filter(id=>!isShown(id)));
    S.solo=null;
  }
  const hide=ids.some(isShown);
  ids.forEach(id=>hide?S.hidden.add(id):S.hidden.delete(id));
  renderLeft();drawMap();
}
function saveView() {
  showModal('Save view',`<label>View name<input id="view-name" value="View ${S.savedViews.length+1}" maxlength="36"></label>
    <footer>${b('cancel','Cancel')}${b('commit-view','Save view','check','primary')}</footer>`,'save-view');
}
function views() {
  showModal('Filter views',`<div class="stack">
    ${b('view:default','Default filters','rotate-ccw','outline')}
    ${S.savedViews.map((v,i)=>`<div class="flex">${b('view:'+i,esc(v.name),'bookmark','view-link')}${ib('del-view:'+i,'Remove '+v.name,'trash-2','ghost')}</div>`).join('')}
    ${!S.savedViews.length?'<p class="muted">Save your current filters to use them again.</p>':''}
    </div><footer>${b('save-view','Save current view','bookmark-plus','primary')}</footer>`);
}
function matches(q=S.query) {
  const text=q.trim().toLowerCase();
  const results=S.pins.filter(p=>p.name.toLowerCase().includes(text)||catById(p.category)?.name.toLowerCase().includes(text));
  const weight=p=>(p.name.toLowerCase().includes(text)?0:10)+(game==='g2' && p.layer!==me().layer?1:0);
  return results.sort((a,b)=>weight(a)-weight(b)||distance(a)-distance(b));
}
function resultLine(p, showTrack=true) {
  const found=S.found.has(p.id);
  return `<div class="pin-row">
    ${b('result:'+p.id,`<span class="res-art" style="color:${color(p.category)}">${itemArt(p,26)}</span>
      <span class="grow"><b>${esc(p.name)}</b>
      <small>${found?'Found · ':''}${live()?away(p)+' · ':''}${esc(layerName(p.layer))}</small></span>`,'','line-btn')}
    ${showTrack?ib('track-id:'+p.id,(same(p,S.tracked)?'Stop tracking ':'Track ')+p.name,'navigation',same(p,S.tracked)?'on':'ghost'):ib('found:'+p.id,(found?'Mark unfound ':'Mark found ')+p.name,found?'circle-check':'circle-dashed',found?'on':'ghost')}
  </div>`;
}
function searchView() {
  if (!S.query.trim()) {
    const suggestions=S.recent.map(name=>matches(name)[0]).filter(Boolean);
    return `<div class="scroll results"><div class="caps">Recent searches</div>
      ${suggestions.map(p=>nearestLine(p)).join('')}
      <div class="caps">Nearby</div>
      ${S.pins.filter(p=>isShown(p.category)&&p.layer===me().layer&&!S.found.has(p.id)).sort((a,b)=>distance(a)-distance(b)).slice(0,9).map(p=>resultLine(p)).join('')}</div>`;
  }
  const list=matches(), first=list[0];
  const playerMatches=live()?[...sortedFriends(),...companions()].filter(p=>nameKey(p.name).includes(nameKey(S.query))):[];
  return `<div class="scroll results">
    ${first?nearestLine(first):''}
    <div class="caps">${fmt(list.length+playerMatches.length)} results</div>
    ${playerMatches.map(p=>b('person:'+p.id,avatar(p)+'<span class="grow trim">'+esc(p.name)+'</span><small>'+(p.condition||away(p))+'</small>','','ghost full',a11y(p.name+' details'))).join('')}
    ${list.slice(0,65).map(p=>resultLine(p)).join('')}
    ${!list.length&&!playerMatches.length?'<div class="empty">'+ico('search',30)+'<b>No matches</b>Try a shorter name or a category.</div>':''}
    ${list.length>65?'<p class="small">Showing the first 65. Type more to narrow the list.</p>':''}
  </div>`;
}
function nearestLine(p) {
  return `<div class="nearest">
    <div class="flex"><span class="res-art" style="color:${color(p.category)}">${itemArt(p,32)}</span>
      <div class="grow"><h3>${esc(p.name)}</h3><small>${away(p)}${live()?' · '+layerName(p.layer):''}</small></div></div>
      ${b('nearest:'+p.id,(same(p,S.tracked)?'Show tracked pin':'Track nearest')+' '+keycap('Enter'),'navigation','primary full')}
    </div>`;
}
function startSearch(char='') {
  S.left=true; S.query=char; S.showSearch=true; pop=''; renderLeft();
  $('#search').focus(); $('#search').setSelectionRange(char.length,char.length);
}
function endSearch() {
  if (S.query.trim()) S.recent=[...new Set([S.query.trim(),...S.recent])].slice(0,3);
  S.showSearch=false;S.query='';
}
function myPins() {
  const mine=S.pins.filter(p=>p.category==='custom');
  const annotated=S.pins.filter(p=>S.notes[p.id]||S.timers[p.id]);
  return `<div class="scroll results">
    <div class="caps">${mine.length} saved</div>${mine.map(p=>resultLine(p)).join('')}
    ${!mine.length?`<div class="empty">${ico('map-pin-plus',31)}<b>No saved pins</b>Pick a spot on the map to save it here.</div>`:''}
    ${b('tool:pin','Add a pin','map-pin-plus','full tinted')}
    ${live()?b('quick-mark','Pin my location '+keycap(prefs.mark),'locate-fixed','full ghost'):''}
    ${annotated.length?`<div class="caps">Notes & timers</div>${annotated.map(p=>resultLine(p)).join('')}`:''}
  </div>`;
}
function progress() {
  if (S.progress) {
    const list=S.pins.filter(p=>p.category===S.progress).sort((a,b)=>Number(S.found.has(a.id))-Number(S.found.has(b.id)) || distance(a)-distance(b));
    const left=catById(S.progress).total-list.filter(p=>S.found.has(p.id)).length;
    return `<div class="progress-heading">${b('progress:','All categories','arrow-left','ghost compact')}<h3>${esc(catById(S.progress).name)} · ${fmt(left)} left</h3></div>
    <div class="scroll results">${list.map(p=>resultLine(p,false)).join('')}</div>`;
  }
  const cats=data.categories.filter(c=>c.id!=='custom');
  const total=sum(cats.map(c=>c.id));
  const counts={};
  S.pins.forEach(p=>{ if (S.found.has(p.id)) counts[p.category]=(counts[p.category]||0)+1; });
  const found=S.found.size-(counts.custom||0);
  const list=data.checklist.map(item=>{
    const pins=S.pins.filter(p=>item.pins.includes(p.name));
    const done=pins.some(p=>S.found.has(p.id));
    return pins.length?b('result:'+pins[0].id,esc(item.name),done?'circle-check':'circle-dashed','ghost compact'):'';
  }).join('');
  return `<div class="progress-heading"><h3>${fmt(found)} found <small>· ${fmt(total-found)} left</small></h3>
    <div class="bar"><i style="width:${100*found/total}%"></i></div></div>
    <div class="scroll results">
      ${list?`<details><summary>Story checklist</summary><div class="checklist">${list}</div></details>`:''}
      ${cats.map(c=>b('progress:'+c.id,`<span style="color:${color(c.id)}">${categoryIcon(c.id)}</span><span class="grow">${esc(c.name)}</span><small>${fmt(counts[c.id]||0)} / ${fmt(c.total)}</small>${ico('chevron-right',15)}`,'','line-btn progress-line')).join('')}
    </div>`;
}
function track(p, force=false) {
  S.tracked=(!force && same(S.tracked,p))?null:p;
  if (isMap()) {
    if (force) {endSearch(); fly(p); S.selected=null; S.follow=null;}
    mapPanels();drawMap();
  } else if (scene==='playing') renderPlaying();
  toast(S.tracked?'Tracking '+p.name:'Tracking stopped','navigation');
}
function setFound(p) {
  const found=!S.found.has(p.id);
  if (found) S.found.add(p.id); else S.found.delete(p.id);
  mapPanels();drawMap();
  toast((found?'Found · ':'Unmarked · ')+p.name,'circle-check',b('found:'+p.id,'Undo','undo-2','compact ghost'));
}
