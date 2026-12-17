'use strict';
function toggle(id,label,on,action) {
  return `<button class="switch" type="button" role="switch" id="${esc(id)}" ${a11y(label)} aria-checked="${on}" data-act="${esc(action)}"></button>`;
}
function dismiss() {
  if (modal) {closeModal();return;}
  if (scene==='layout') return exitLayout(false);
  if (scene==='settings') return setScene(returnScene);
  if (scene==='launcher') {minimised=!minimised;renderHome();return;}
  if (activeGame && running===activeGame) {setScene(scene==='playing'?'map':'playing');return;}
  if (!live()||activeGame) {activeGame='';setScene('launcher');return;}
  setScene(scene==='playing'?'map':'playing');
}
function escapeAction() {
  if (modal) return closeModal();
  if (scene==='settings' && settingsSearch) return settingAction('clear-settings');
  if (isMap()&&!activeGame) {
    if (mode) {mode='';mapTools();return;}
    if (pop) {pop='';renderLeft();return;}
    if (S.showSearch || S.query) {endSearch();renderLeft();drawMap();return;}
    if (S.selected?.kind) return returnParty(true);
    if (S.roster.picked.size||S.roster.selecting) return clearPicked();
    if (S.selected) return returnParty(false);
    if (S.solo) return action('restore');
  }
  dismiss();
}
function action(str, el) {
  const colon=str.indexOf(':');
  const act=colon===-1?str:str.slice(0,colon), arg=colon===-1?'':str.slice(colon+1);
  const p=S.selected;
  if (pop && !['world','worlds'].includes(act)) {pop='';renderLeft();}
  switch(act) {
    case 'jump': return setScene(arg,true);
    case 'review': collapsed=!collapsed;reviewBar();return resizeScene();
    case 'launcher': minimised=false;activeGame='';return setScene('launcher');
    case 'dismiss': return dismiss();
    case 'settings': return setScene('settings');
    case 'layout': return setScene('layout');
    case 'open-map': return setScene('map');
    case 'cancel': return closeModal();
    case 'worlds': pop=pop==='worlds'?'':'worlds';return renderLeft();
    case 'world': useGame(game,Number(arg));return setScene('map');
    case 'left': S.left=!S.left;renderLeft();return drawMap();
    case 'party': S.right=!S.right;renderParty();return drawMap();
    case 'search': return startSearch();
    case 'clear': endSearch();renderLeft();return drawMap();
    case 'tab': S.tab=arg;S.progress='';renderLeft();$('#left .scroll').scrollTop=0;return;
    case 'progress': S.progress=arg;renderLeft();$('#left .scroll').scrollTop=0;return;
    case 'group': S.expanded.has(arg)?S.expanded.delete(arg):S.expanded.add(arg);return renderLeft();
    case 'vis': return setVisibility([arg]);
    case 'group-vis': return setVisibility(data.groups.find(x=>x.id===arg).categories);
    case 'only':
      S.solo=S.solo?.ids.includes(arg)?null:{ids:[arg],name:catById(arg).name};
      if (S.solo && p && !isShown(p.category)) S.selected=null;
      mapPanels();return drawMap();
    case 'restore': S.solo=null;renderLeft();return drawMap();
    case 'all': case 'none':
      S.solo=null; S.hidden=new Set(act==='none'?[...S.categories.keys()]:[]);renderLeft();return drawMap();
    case 'found-toggle': prefs.hideFound=!prefs.hideFound;renderLeft();return drawMap();
    case 'views': return views();
    case 'save-view': return saveView();
    case 'commit-view':
      S.savedViews.push({name:$('#view-name').value.trim()||'My view',hidden:[...S.hidden],solo:S.solo});
      closeModal();renderLeft();return toast('Filter view saved.');
    case 'view':
      S.hidden=new Set(arg==='default'?data.categories.filter(c=>!c.visible).map(c=>c.id):S.savedViews[arg].hidden);
      S.solo=S.savedViews[arg]?.solo||null;closeModal();renderLeft();return drawMap();
    case 'del-view': S.savedViews.splice(Number(arg),1);renderLeft();return views();
    case 'result': endSearch();return choose(pinById(arg));
    case 'pick': return choose(pinById(arg),false);
    case 'special': return choose(arg==='picked'?p:S.tracked,false);
    case 'person': return showPerson(arg);
    case 'return-party': return returnParty(true);
    case 'close-place': return returnParty(false);
    case 'place-info': return infoBox(p.name,[p.description,p.category==='point'?'Shift + click an empty spot to teleport there.':'',S.notes[p.id]].filter(Boolean).join(' · '));
    case 'people-up': case 'people-down': return pagePeople(el,act==='people-up'?-1:1);
    case 'clear-people': {
      const field=$('input',el.closest('.directory'));
      field.value='';filterPeople(field);return field.focus();
    }
    case 'crowd': return inspectCrowd(arg);
    case 'select-mode':
      if (S.roster.selecting) return clearPicked();
      S.roster.selecting=true;return renderParty();
    case 'pick-member': return toggleMember(arg);
    case 'picked': return showPicked();
    case 'clear-picked':
      if (modal) closeModal();
      return clearPicked();
    case 'summary': return reviewMove(travelPlan(groupTarget(),p||me(),!p));
    case 'answers': return showAnswers();
    case 'dismiss-batch': S.batch=null;return renderParty();
    case 'photo': return showModal(p.name,'<img class="large-photo" alt="'+esc(p.name)+'" src="'+src(p.photo)+'">','photo');
    case 'locate': fly(p);return drawMap();
    case 'track': return track(p);
    case 'track-id': return track(pinById(arg));
    case 'nearest': return track(pinById(arg),true);
    case 'mark': return setFound(p);
    case 'found': return setFound(pinById(arg));
    case 'me': case 'center': fly(me(),true);S.follow=null;mapPanels();return drawMap();
    case 'follow': case 'follow-person':
      const focus=act==='follow'?me():p;
      S.follow=S.follow===focus?null:focus;
      if (S.follow) fly(focus,true);
      mapPanels();drawMap();return toast(S.follow?'Following '+(focus===me()?'your position':focus.name):'Follow off','locate-fixed');
    case 'tool': mode=mode===arg?'':arg;S.selected=null;mapPanels();return drawMap();
    case 'fit': return frameMap();
    case 'layer': return changeLayer(arg);
    case 'tilt': S.camera.tilted=!S.camera.tilted;mapTools();return drawMap();
    case 'zoom': return zoomBy(arg==='1'?1.3:1/1.3);
    case 'back': $('#notices').replaceChildren();return back();
    case 'travel': return travel('self',p);
    case 'bring': case 'send': case 'goto':
      if (modal) closeModal();
      if (act==='goto') return travel('self',player(arg));
      return travel(arg,act==='bring'?me():p,act==='bring');
    case 'stop': return cancelRequest(arg);
    case 'confirm-travel': closeModal();return warningAction();
    case 'trust':
      trust.has(arg)?trust.delete(arg):trust.add(arg);
      el.setAttribute('aria-checked',trust.has(arg));return;
    case 'helpers': return showHelpers();
    case 'helper': if (modal) closeModal();return sendHelper(player(arg),p);
    case 'order': p.order=arg;renderParty();return toast(p.name+' · '+arg,'check');
    case 'ping': return ping(p);
    case 'clear-ping': S.ping=null;$('#notices').replaceChildren();return drawMap();
    case 'share': return sharePin();
    case 'share-to': closeModal();return toast('Shared with '+(player(arg)?.name||'all linked friends')+'.','send');
    case 'note': return pinNote();
    case 'save-note': S.notes[p.id]=$('#note-text').value.trim();closeModal();renderParty();renderLeft();return toast('Note saved.');
    case 'timer': return pinTimer();
    case 'minutes': return startTimer(arg==='custom'?Number($('#minutes').value):Number(arg));
    case 'add-here': case 'edit': return editPin(p);
    case 'symbol':
      $$('.pin-symbols button').forEach(n=>{n.classList.toggle('on',n===el);n.setAttribute('aria-pressed',n===el);});return;
    case 'tint': $$('.pin-colors button').forEach(n=>n.classList.toggle('chosen',n===el));return;
    case 'save-pin': return savePin();
    case 'delete-pin': return deletePin();
    case 'quick-mark':
      editing={...locationOf(me()),category:'point'};
      const custom={...editing,id:'custom-'+ ++S.customIndex,name:'My pin '+S.customIndex,category:'custom',symbol:'flag'};
      S.pins.push(custom);S.lookup.set(custom.id,custom);catById('custom').total++;
      mapPanels();drawMap();return toast('Pinned your location.','map-pin');
    case 'launch': case 'open': case 'install': case 'tray': case 'extra-zoom': case 'extra-fit': case 'extra-play': case 'connect':
      return homeAction(act,arg);
    case 'respond': return respond(arg);
    case 'waypoint': setScene('map');return choose(S.tracked);
    case 'hud-friend': setScene('map');return showPerson(arg);
    case 'hud-crowd': setScene('map');return inspectCrowd(arg);
    default:
      if (scene==='settings') return settingAction(act,arg,el);
      if (scene==='layout') return layoutAction(act,arg);
  }
}
function resizeScene() {
  if (isMap()&&!activeGame) {drawMap();mapTools();}
  if (scene==='playing'&&!activeGame) renderPlaying();
  if (scene==='layout') renderLayout();
  if (isMap()&&activeGame) extraTransform();
}
let dragging=null,skipClick=false;
document.addEventListener('pointerdown',e=>{
  skipClick=false;
  if (modal) return;
  if (e.target.closest('#layout-box')) return startLayoutDrag(e);
  if (e.target.closest('#preview-world')) return startExtraDrag(e);
  const geo=e.target.closest('#geo');
  if (!geo || e.button!==0) return;
  dragging={x:e.clientX,y:e.clientY,u:S.camera.u,v:S.camera.v,pointer:e.pointerId,moved:false};
});
document.addEventListener('pointermove',e=>{
  if (dragging?.type==='layout') return dragLayout(e);
  if (dragging?.type==='extra') return dragExtra(e);
  const drag=dragging;
  if (!drag||drag.pointer!==e.pointerId) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if (!drag.moved && Math.hypot(dx,dy)<5) return;
  const geo=$('#geo');
  if (!geo) return;
  if (!drag.moved) {
    drag.moved=true;geo.setPointerCapture(e.pointerId);geo.classList.add('dragging');
    if(S.follow) {S.follow=null;mapPanels();}
  }
  const {sx,sy}=projection();
  S.camera.u=clamp(drag.u-dx/sx,0,1);S.camera.v=clamp(drag.v-dy/sy,0,1);
  scheduleDraw();
});
function endDrag() {
  if(!dragging) return;
  skipClick=!!dragging.moved;dragging=null;
  $('#geo')?.classList.remove('dragging');
}
document.addEventListener('pointerup',endDrag);
document.addEventListener('pointercancel',endDrag);
document.addEventListener('pointerover',e=>{if(!dragging&&e.target.closest('#geo')) hoverMarker(e.target.closest('.marker'));});
document.addEventListener('pointerout',e=>{if(e.target.closest('.marker')) hoverMarker(null);});
document.addEventListener('wheel',e=>{
  if (e.target.closest('#geo')) {
    e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-250,250)*.0022),e.clientX,e.clientY);
  } else if (e.target.closest('#preview-world')) {
    e.preventDefault();homeAction('extra-zoom',e.deltaY<0?'1':'-1');
  }
},{passive:false});
document.addEventListener('click',e=>{
  if (skipClick && e.detail) {skipClick=false;return;}
  if (e.target===$('#dialog')) {
    const r=e.target.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closeModal();
    return;
  }
  const target=e.target.closest('[data-act]');
  if (target) {
    const goToDetails=!e.detail && target.matches('.marker, .pin-row .line-btn,[data-act^="person:"]');
    action(target.dataset.act,target);
    if (goToDetails && !modal) $('#right .tools-main button, #right .person-title + .row button')?.focus();
    return;
  }
  if (pop && !e.target.closest('.world-menu')) {pop='';renderLeft();}
  if (e.target.closest('#geo')) {
    const pt=coordsAt(e.clientX,e.clientY);
    if (e.shiftKey && canTravel() && pt.u>=0 && pt.u<=1 && pt.v>=0 && pt.v<=1) return travel('self',{...pt,name:'map point'});
    if (S.showSearch) endSearch();
    pointAt(pt);
  }
});
document.addEventListener('contextmenu',e=>{
  if (!e.target.closest('#geo')) return;
  e.preventDefault();
  const el=e.target.closest('.marker');
  if(el) return action(el.dataset.act,el);
  pointAt(coordsAt(e.clientX,e.clientY));
});
document.addEventListener('focusin',e=>{
  if (e.target.id==='search'&&!S.showSearch) {
    S.showSearch=true;$('#explorer-view').innerHTML=explorerContent();
    const kb=$('#left .search kbd');
    if (kb) kb.outerHTML=ib('clear','Clear search','x','compact ghost');
  }
});
document.addEventListener('input',e=>{
  const el=e.target;
  if (el.matches('[data-people-search]')) return filterPeople(el);
  if (el.id==='search') {
    S.showSearch=true; S.query=el.value;$('#explorer-view').innerHTML=explorerContent();
    const kb=$('#left .search kbd');
    if (kb) kb.outerHTML=ib('clear','Clear search','x','compact ghost');
    drawMap();
  } else if (scene==='settings') settingInput(el);
});
document.addEventListener('change',e=>{
  if (e.target.id==='people-count') return changeCount(Number(e.target.value));
  if (e.target.id==='game-switch') {
    useGame(e.target.value);running=data.id;setScene(scene,true);
  }
});
$('#dialog').addEventListener('cancel',e=>{e.preventDefault();closeModal();});
function stepMarker(from,key) {
  const dir={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
  let best=Infinity, next;
  for(const el of $$('.marker')) {
    const dx=el.offsetLeft-from.offsetLeft,dy=el.offsetTop-from.offsetTop;
    const d=dx*dir[0]+dy*dir[1];
    const cost=Math.hypot(dx,dy)+1.7*Math.abs(dx*dir[1]-dy*dir[0]);
    const rect=el.getBoundingClientRect();
    if(d>1 && cost<best && document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest('.marker')===el) {
      best=cost;next=el;
    }
  }
  if (next) {
    from.tabIndex=-1;next.tabIndex=0;
    next.focus({preventScroll:true});hoverMarker(next);
  }
}
document.addEventListener('focusout',e=>{if(e.target.matches('.marker'))hoverMarker(null);});
document.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase(), match=name=>(key===' '?'space':key)===prefs[name].toLowerCase();
  if (e.isComposing||directoryKey(e,key)) return;
  if (modal) {
    if (modal==='binding') {e.preventDefault();return bindKey(e);}
    if (key==='enter' && !e.target.matches('textarea,button')) {
      const submit={pin:'save-pin',timer:'minutes:custom','save-view':'commit-view'}[modal];
      if (submit) {e.preventDefault();action(submit);}
    }
    return;
  }
  if (e.target.matches('select')) return;
  if (key==='escape') {e.preventDefault();return escapeAction();}
  if (e.target.id==='search') {
    if (key==='enter') {
      e.preventDefault();
      const first=$('.nearest button')||$('.results button');
      if (first) first.click();
    }
    if (key==='arrowdown') {e.preventDefault();$('.results button')?.focus();}
    return;
  }
  if (e.target.matches('input:not([type=range]), textarea')) return;
  if (scene==='layout') return layoutKey(e);
  if (scene==='settings'||scene==='launcher') return;
  if (match('mapKey')) {e.preventDefault();return dismiss();}
  if (activeGame) return;
  if (live()&&(match('accept')||match('decline')) && S.incoming) {
    e.preventDefault();return respond(match('accept')?'yes':'no');
  }
  if (match('back') && live()) {e.preventDefault();return back();}
  if (match('mark') && live()) {e.preventDefault();return action('quick-mark');}
  if (match('nearest') && live()) {
    e.preventDefault();
    const nearest=S.pins.filter(p=>!S.found.has(p.id)&&isShown(p.category)&&p.layer===me().layer).sort((a,b)=>distance(a)-distance(b))[0];
    return nearest?track(nearest,true):toast('No unfound pins in view.','info');
  }
  if (match('zoomIn')||match('zoomOut')||key==='+') {
    const mult=match('zoomOut')?.8:1.25;
    if (isMap()) zoomBy(mult);
    else {miniZoom=clamp(miniZoom*mult,.4,3);renderPlaying();}
    return;
  }
  if (!isMap()) return;
  if (key==='/'||key==='f'&&e.ctrlKey) {e.preventDefault();return startSearch();}
  if (e.metaKey||e.ctrlKey||e.altKey) return;
  if (key==='p' && live() && friends().length) {
    e.preventDefault();
    if (S.selected?.kind) returnParty(true);
    if (!S.right) action('party');
    const field=$('#right [data-people-search]');
    if (field) field.select();
    else ($('#right .quick-move')||$('#right .member button'))?.focus();
    return;
  }
  if (key==='[') return action('left');
  if (key==='3') return action('tilt');
  if (key==='l') return action('layer:'+layers().find(l=>l!==S.layer));
  if (key==='c'&&live()) return action('center');
  if (key==='f'&&live()) return action('follow');
  if (e.target.matches('.marker') && key.startsWith('arrow')) {
    e.preventDefault();return stepMarker(e.target,key);
  }
  if (e.target===$('#geo')) {
    if (key==='enter') {e.preventDefault();return pointAt({...locationOf(S.camera),layer:S.layer});}
    if (key.startsWith('arrow')) {
      e.preventDefault();const {sx,sy}=projection();
      S.camera.u=clamp(S.camera.u+((key==='arrowright')-(key==='arrowleft'))*58/sx,0,1);
      S.camera.v=clamp(S.camera.v+((key==='arrowdown')-(key==='arrowup'))*58/sy,0,1);
      return drawMap();
    }
  }
  if (key.length===1 && /[a-z0-9]/i.test(key)) {e.preventDefault();startSearch(e.key);}
});
window.addEventListener('hashchange',readReviewHash);
window.addEventListener('resize',resizeScene);
readReviewHash();
