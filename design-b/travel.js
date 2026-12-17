'use strict';
const canTravel = () => live() && prefs.teleport;
const peerKind = p => options.sync ? p.kind : 'instant';
const blockedReason = p => p.condition || (peerKind(p)==='instant' && game!=='g2'?'Needs Game Maps':'');
const canSend = p => canTravel() && !blockedReason(p);
const consent = p => ({instant:'Instant',ask:'Ask first',auto:'5s delay'})[peerKind(p)];
const selectedFriends=()=>sortedFriends().filter(p=>S.roster.picked.has(p.id));
const groupTarget=()=>S.roster.picked.size?'picked':'all';
function renderParty() {
  const el=$('#right');
  if (!el) return;
  const p=S.selected, large=isLarge() && live() && !p?.kind;
  for (const id of S.roster.picked) {
    if (!player(id)||!canSend(player(id))) S.roster.picked.delete(id);
  }
  if (mode==='group'&&!S.roster.picked.size) {mode='';mapTools();}
  el.className='party paper'+(S.right?'':' folded')+(large?' many':'');
  el.hidden=!p && (!live()||S.party.length===1);
  if (el.hidden) { el.replaceChildren(); return; }
  if (!S.right) {
    el.innerHTML=ib('party','Show party','users','ghost');
    return;
  }
  if (p?.kind) {
    preserveView(el,'<div class="scroll">'+personCard(p)+'</div>');
    return;
  }
  const travel=canTravel(), showPeople=live() && S.party.length>1 && (!p||travel);
  const html=(p?destinationCard(p):partyHeader())+
    (p && travel?destinationTravel(p):'')+
    (showPeople?roster(p):'')+
    (live() && companions().length?companionRow(p):'')+
    (!p && travel && friends().some(canSend)?partyFoot():'')+
    (!live()?'<div class="offline-foot">Join this world to teleport and share.</div>':'');
  preserveView(el,html);
  const scroll=$('.people-scroll',el);
  if (scroll) {
    scroll.scrollTop=S.roster.scroll;
    updateRange(scroll);
  }
  scheduleDraw();
}
function selectToggle() {
  return !isLarge() && canTravel() && friends().filter(canSend).length>1?
    b('select-mode',S.roster.selecting?'Done':'Select','square-check','compact '+(S.roster.selecting?'tinted':'ghost'),pressed(S.roster.selecting)):'';
}
function partyHeader() {
  return `<div class="party-heading spread">
    <div class="flex">${ico('users',20)}<h3>Party</h3><span class="count">${friends().length+1}</span></div>
    <div class="flex">${isLarge()?b('me',avatar(me(),'tiny')+' Host','','compact ghost',a11y('Center on me')):selectToggle()}
    ${ib('party','Collapse party','chevron-up','compact ghost')}</div></div>
    ${isLarge()?'':`<div class="crew-row host">
      ${b('me',avatar(me())+`<span class="grow"><b>${game==='g2'?'Max <small>· You</small>':'You'}</b></span>`,'','line-btn',a11y('Center on me'))}
      <span class="host-badge">${ico('shield-check',15)} Host</span></div>`}`;
}
function roster(dest) {
  const people=sortedFriends();
  if (!people.length) return '';
  const q=S.roster.query;
  const search=isLarge()?personSearch('Search party',q,true):'';
  return `<div class="directory roster ${dest?'sending':''}">
    ${search}${directoryRows(people,p=>p.kind==='companion'?helperLine(p,dest):crewRow(p,dest),q,isLarge()?companions():[])}
  </div>`;
}
function groupButton(dest,cls) {
  const n=S.roster.picked.size, list=n?selectedFriends():friends();
  const label=n?(dest?'Send '+n+' here':'Bring '+n+' to me'):dest?'Everyone':'Bring everyone to me';
  const count=isLarge() && !n?`<span class="total">${list.filter(canSend).length+Number(!!dest)}</span>`:'';
  const action=(dest?'send:':'bring:')+groupTarget();
  const who=n?list.map(p=>p.name).join(', '):'everyone';
  return b(action,label+count,dest?'users':'magnet',cls,a11y(dest?(n?'Send '+who+' here':'Teleport everyone here'):'Bring '+who+' to me'));
}
function groupLine(dest) {
  const n=S.roster.picked.size;
  if (!n && S.batch) return receipt();
  if (!n && !isLarge()) return '';
  const plan=travelPlan(groupTarget(),dest||me(),!dest);
  return `<div class="group-line">
    ${n?b('picked',n+' selected','','compact text-link',a11y('Review '+n+' selected')):''}
    ${b('summary',planText(plan,true),'','compact ghost plan-link',a11y('Review move · '+planText(plan)))}
    ${n?ib('clear-picked','Clear selection','x','compact ghost'):''}
  </div>`;
}
function partyFoot() {
  return `<div class="party-foot">${groupLine(null)}
    <div class="row">${groupButton(null,'primary')}${S.roster.picked.size?b('tool:group','Send to…','map-pin','outline',a11y('Send '+selectedFriends().map(p=>p.name).join(', ')+' to a spot')):''}</div>
  </div>`;
}
function destinationTravel(p) {
  return `<div class="destination-travel">
    <div class="spread travel-label"><div class="flex">${ico('zap',18)}<h3>Teleport here</h3></div>${selectToggle()}</div>
    <div class="row travel-buttons">
      ${b('travel','Teleport me','navigation-2','primary')}
      ${friends().some(canSend)?groupButton(p,''):''}
    </div>${friends().some(canSend)?groupLine(p):''}
  </div>`;
}
function companionRow(dest) {
  const list=companions(), k=list.find(hurt)||list[0];
  if (list.length===1) return `<div class="companion-row">${helperLine(k,dest)}</div>`;
  return `<div class="helper-dock">${b('helpers',`<span class="grow">Companions · ${list.length}</span>
    ${hurt(k)?`<span class="danger flex">${ico('heart-pulse')} ${k.name} · ${k.health}%</span>`:''}${ico('chevron-right')}`,'axe','full ghost')}</div>`;
}
function helperLine(k,dest) {
  const label=k.name+' · '+k.health+'% health · '+k.order;
  return `<div class="crew-row">
    ${b('person:'+k.id,avatar(k)+`<span class="grow"><b>${k.name}</b><small class="${hurt(k)?'danger':''}">${ico('heart',13)} ${k.health}% · ${away(k)}</small></span>`,'','line-btn',a11y(label))}
    ${b('person:'+k.id,'Orders','list-checks','compact',a11y('Orders for '+k.name))}
    ${dest?b('helper:'+k.id,'Send here','footprints','compact tinted',a11y('Send '+k.name+' here')):''}</div>`;
}
function showHelpers() {
  const list=companions().sort((a,b)=>Number(hurt(b))-Number(hurt(a)));
  showModal('Companions · '+list.length,directory(list,k=>helperLine(k,S.selected),'Search companions'),'helpers');
}
function statusText(p,detail=false) {
  const stat=S.statuses[p.id];
  if (stat && (!stat.group || detail)) return `<span data-status="${p.id}" class="${stat.tone}">${esc(stat.label)}</span>`;
  const label=p.condition || (away(p)+(canSend(p)?' · '+consent(p):''));
  return `<span class="${p.condition?'warning':''}">${label}</span>`;
}
function pickButton(p) {
  const picked=S.roster.picked.has(p.id);
  return b('pick-member:'+p.id,`<span>${picked?ico('check',15):''}</span>`,'','check-member',a11y('Select '+p.name)+' role="checkbox" aria-checked="'+picked+'"');
}
function crewRow(p,dest,selectable=true) {
  const status=S.statuses[p.id], allowed=canSend(p), selected=S.roster.picked.has(p.id);
  const act=dest?'send':'bring';
  const actionName=dest?'Send '+p.name+' here':'Bring '+p.name+' to me';
  const how=peerKind(p)==='instant'?'No app · Moves now':peerKind(p)==='ask'?'Needs their approval':'Auto-accept · 5 seconds to cancel';
  const button=allowed ? (status?.waiting && !status.group ?
    b('stop:'+p.id,'Cancel','','compact quick-move',a11y('Cancel request to '+p.name)) :
    b(act+':'+p.id, dest?'Send here':'Bring',dest?'arrow-up-right':'','compact tinted quick-move','aria-label="'+esc(actionName)+'" title="'+esc(actionName+' · '+how)+'"')) : '';
  const check=selectable && canTravel() && (isLarge()||S.roster.selecting);
  return `<div class="crew-row${selected&&check?' chosen':''}">
    ${check?(allowed?pickButton(p):'<span class="check-space"></span>'):''}
    ${b('person:'+p.id,avatar(p)+`<span class="grow"><b class="trim">${esc(p.name)}</b><small>${statusText(p)}</small></span>`,'','line-btn',a11y(p.name+' details · '+(p.condition||away(p))))}
    ${!dest&&canTravel()&&!p.condition?b('goto:'+p.id,'Go to','','compact outline',a11y('Go to '+p.name)):''}
    ${button}
    ${!allowed&&canTravel()?`<small class="unavailable">${p.condition?'Unavailable':blockedReason(p)}</small>`:''}</div>`;
}
function toggleMember(id) {
  const picked=S.roster.picked;
  if (picked.has(id)) picked.delete(id);
  else if (canSend(player(id))) picked.add(id);
  renderParty();
  if (modal==='picked') picked.size?showPicked():closeModal();
}
function clearPicked() {
  S.roster.picked.clear(); S.roster.selecting=false;
  renderParty();
}
function showPicked() {
  showModal('Selected · '+S.roster.picked.size,directory(selectedFriends(),p=>`<div class="crew-row">${pickButton(p)}${avatar(p)}<span class="grow trim">${esc(p.name)}</span><small>${consent(p)}</small></div>`,'Search selected')+
    `<footer>${b('clear-picked','Clear all') }${b('cancel','Done','check','primary')}</footer>`,'picked');
}
function destinationCard(p) {
  const point=p.category==='point', custom=p.category==='custom', found=S.found.has(p.id), tracking=same(p,S.tracked);
  const group=point?'Coordinates':custom?'My pin':catById(p.category)?.name;
  const label=point?`${Math.round(p.u*meters(p.layer))}, ${Math.round(p.v*meters(p.layer))}`:group;
  const photo=p.photo && prefs.previews;
  const sig=photo?`<button class="place-photo" data-act="photo" aria-label="Enlarge photo"><img alt="${esc(p.name)}" src="${src(p.photo)}">${ico('expand',16)}</button>`:'';
  const icon=point?ico('map-pin',28):itemArt(p,34);
  const activeNote=!!S.notes[p.id], timer=S.timers[p.id];
  const utilities=[
    ...(point?[]:[['note',activeNote?'Edit note':'Note','notebook-pen',activeNote],['timer',timer?remaining(timer):'Timer','timer',timer]]),
    ...(live() && friends().length?[['ping','Ping','radio',false],['share','Share','share-2',false]]:[]),
    ...(custom?[['edit','Edit','pencil-line',false]]:[])
  ];
  const info=[p.description,point&&canTravel()?'Shift + click an empty spot to teleport there.':'',activeNote?S.notes[p.id]:''].filter(Boolean);
  return `<article class="destination">
    ${sig}
    ${ib('close-place','Close details','x','place-close compact')}
    <div class="place-main">
      <div class="place-title flex">
        ${!photo?`<span class="res-art" style="color:${color(p.category)}">${icon}</span>`:''}
        <div class="grow"><div class="place-kind flex">${photo?categoryIcon(p.category,16):''}${esc(label)} ${live()?' · '+away(p):''}</div>
        <button class="display place-name" data-act="locate" ${a11y('Locate '+p.name)}>${esc(p.name)}</button></div>
      </div>
      ${info.length?`<button class="descriptor" data-act="place-info" ${a11y('Read details for '+p.name)}>${esc(info.join(' · '))}</button>`:''}
      <div class="row tools-main">
        ${b('track',tracking?'Tracking':'Track',tracking?'navigation':'navigation',tracking?'tinted':'',pressed(tracking))}
        ${point?b('add-here','Add pin','map-pin-plus'):b('mark',found?'Found':'Mark found',found?'circle-check':'circle-dashed',found?'tinted':'',pressed(found))}
      </div>
      ${utilities.length?`<div class="utilities">${utilities.map(([a,t,i,on])=>b(a,t,i,'compact '+(on?'on':'ghost'),a11y(t))).join('')}</div>`:''}
    </div>
  </article>`;
}
function personCard(p) {
  const helper=p.kind==='companion', trusted=trust.has(p.id);
  const tracking=same(S.tracked,p), following=same(S.follow,p);
  const rules=p.condition?p.condition+' · Travel is unavailable until they return.':peerKind(p)==='instant'?(canSend(p)?'No Game Maps. Moves immediately.':'This game needs Game Maps on both sides to move another player.'):peerKind(p)==='auto'?'Always accepts from you. Can cancel for 5 seconds.':'Has Game Maps. Can accept or decline your requests.';
  const stats=[['Health',p.health],['Energy',82],['Fullness',65],['Hydration',73]];
  const labelled=text=>a11y(text+' '+p.name);
  const status=S.statuses[p.id];
  return `<article class="person-card">
    <div class="spread">${b('return-party',S.roster.place?'Destination':'Party','arrow-left','compact ghost')}${ib('close-place','Close '+p.name+' details','x','compact ghost')}</div>
    <div class="flex person-title">${avatar(p,'large')}<div class="grow"><h2>${esc(p.name)}</h2><small>${away(p)} · ${helper?'Companion':'Player'}</small></div></div>
    <div class="row">${b('track',tracking?'Tracking':'Track','navigation',tracking?'on':'',labelled(tracking?'Stop tracking':'Track')+pressed(tracking))}${b('follow-person',following?'Following':'Follow','locate-fixed',following?'on':'',labelled(following?'Stop following':'Follow')+pressed(following))}</div>
    ${helper?`<div class="stats">${stats.map(([key,n])=>`<div class="${n<25?'critical':''}"><div class="spread small">${key} <b>${n}</b></div><div class="bar"><i style="width:${n}%"></i></div></div>`).join('')}</div>
      <div class="caps">Orders</div><p class="order-text">${esc(p.order)}</p>
      <div class="order-list">${[['Follow me','footprints'],['Take a break','tent'],['Get logs','axe'],['Get sticks','trees'],['Get fish','fish'],['Maintain base','hammer']].map(([t,i])=>b('order:'+t,t,i,'compact '+(p.order===t?'on':''),a11y(p.name+' · '+t))).join('')}</div>
      ${b('tool:move:'+p.id,'Send to a spot','map-pin','primary full',a11y('Send '+p.name+' to a spot'))}`:
      `<p class="muted">${rules}</p>
      ${canTravel()&&!p.condition?`<div class="row">${b('goto:'+p.id,'Go to','navigation-2','',labelled('Go to'))}${canSend(p)?b('bring:'+p.id,'Bring to me','magnet','primary',labelled('Bring')):''}</div>`:''}
      ${canSend(p)?b('tool:move:'+p.id,'Send to…','map-pin','full outline',a11y('Send '+p.name+' to a spot')):''}
      ${peerKind(p)!=='instant'?`<div class="spread trust-row"><label for="trust-one">Always accept from ${esc(p.name)}</label>${toggle('trust-one','Always accept from '+p.name,trusted,'trust:'+p.id)}</div>
      <small>You'll have 5 seconds to cancel a teleport.</small>`:''}`}
    ${status?`<div class="spread small">${statusText(p,true)}${status.waiting?b('stop:'+p.id,'Cancel request','','compact',labelled('Cancel request to')):''}</div>`:''}
  </article>`;
}
function showPerson(id) {
  const person=player(id);
  if (!person) return;
  if (modal) closeModal();
  if (!S.selected?.kind) S.roster.place=S.selected;
  S.roster.scroll=$('.roster .people-scroll')?.scrollTop||0;
  endSearch();
  choose(person);
}
function returnParty(restore) {
  const previous=S.selected;
  S.selected=restore?S.roster.place:null;
  S.roster.place=null;
  if (S.selected) fly(S.selected);
  renderParty();drawMap();
  if (previous?.kind) {
    const button=$('#right [data-act="person:'+previous.id+'"]')||$('#right [data-act="helpers"]');
    if (button?.offsetHeight) button.focus();
  }
}
function moveSelf(to, save=true) {
  if (me().layer!==to.layer || distance(to)>0) {
    const prev=locationOf(me());
    if (save) S.history.push(prev);
    S.path.push([prev,locationOf(to)]);
    Object.assign(me(),locationOf(to));
  }
  rankFriends();
  fly(me(),true); S.follow=null;
}
function refreshTravel() {
  if (isMap() && !activeGame) {
    if (S.follow) fly(S.follow,true);
    renderParty();mapTools();drawMap();
  }
  else if (scene==='playing' && !activeGame) renderPlaying();
}
function back() {
  if (!live()||!S.history.length) return toast('No earlier teleport.','history');
  moveSelf(S.history.pop(),false);
  S.selected=null;refreshTravel();
  toast('Returned to your previous position.','undo-2');
}
function travelPlan(who,to,bring) {
  const self=who==='self'||(who==='all'&&!bring);
  const list=who==='all'?sortedFriends():who==='picked'?selectedFriends():friends().filter(p=>p.id===who);
  const rows=(self?[me()]:[]).concat(list).map(p=>{
    const reason=p===me()?'':blockedReason(p);
    const how=reason?'blocked':p===me()||peerKind(p)==='instant'?'instant':
      peerKind(p)==='auto'&&to.layer!=='abyss'?'auto':'ask';
    return {p,how,reason};
  });
  return {who,to,bring,self,rows,total:rows.filter(r=>!r.reason).length};
}
function planText(plan,short=false) {
  const labels=short?{instant:'now',ask:'asked',auto:'in 5s',blocked:'unable'}:
    {instant:'move now',ask:'asked first',auto:'after 5 seconds',blocked:'can’t move'};
  return Object.entries(labels).map(([key,label])=>{
    const n=plan.rows.filter(r=>r.how===key).length;
    return n?n+' '+label:'';
  }).filter(Boolean).join(' · ');
}
function planRow({p,reason,how}) {
  return `<div class="receipt-row flex">${avatar(p)}<span class="grow">${p===me()?'You':esc(p.name)}</span>
    <small class="${reason?'danger':''}">${reason||({instant:'Moves now',auto:'5s to cancel',ask:'Ask first'})[how]}</small></div>`;
}
let warningAction=null;
function reviewMove(plan) {
  const {who,to,bring,total,rows}=plan;
  const abyss=to.layer==='abyss';
  const subject=total===1?(plan.self?'me':rows.find(r=>!r.reason).p.name):total;
  const title=bring?'Bring '+subject+' to me?':'Send '+subject+' to '+to.name+'?';
  const confirm=(bring?'Bring ':'Send ')+subject;
  const warning=abyss?'<p class="warning">The Abyss can be dangerous. Players with Game Maps must accept first.</p>':'';
  const note=plan.self?'You’re included. Back returns only you.':'You’ll stay where you are.';
  warningAction=()=>travel(who,to,bring,true);
  showModal(title,`<div class="move-summary">${warning}<b>${planText(plan)}</b>
    <small>${note}${companions().length?' Companions stay behind.':''}</small></div>
    ${directory(rows.map(r=>r.p),p=>planRow(rows.find(r=>r.p===p)),'Search people')}
    <footer>${b('cancel','Cancel')}${b('confirm-travel',esc(confirm),'zap',abyss?'danger-btn':'primary',a11y(confirm+(total>1?' people':'')+(bring?' to me':' to '+to.name)))}</footer>`,'move');
}
function travel(who,to,bring=false,confirmed=false) {
  if (!canTravel() || !to) return;
  const plan=travelPlan(who,to,bring);
  if (!plan.total) return toast('No one available to move.','info');
  if (!confirmed && (to.layer==='abyss'||plan.total>4)) return reviewMove(plan);
  const group=who==='all'||who==='picked';
  const dest={...locationOf(to),name:to.name};
  if (plan.self) moveSelf(dest);
  const batch=group && isLarge()?{name:bring?'Your location':to.name,rows:plan.rows}:null;
  if (batch) S.batch=batch;
  if (who==='picked') {S.roster.picked.clear();S.roster.selecting=false;}
  if (who!=='all') plan.rows.forEach(r=>{if (!r.reason) r.p.moved=Date.now();});
  deliver(plan.rows,dest,!!batch);
  const msg=group?(bring?'Gathering '+plan.total+' at your location':'Sending '+plan.total+' to '+to.name):
    plan.self?'Teleported to '+to.name:peerKind(player(who))==='instant'?
    player(who).name+(bring?' is with you':' moved to '+to.name):'Request sent to '+player(who).name;
  refreshTravel();
  toast(msg,'zap',plan.self&&S.history.length?b('back','Back','undo-2','compact ghost'):'');
}
function resultText(batch) {
  const tally=new Map();
  for (const {state} of batch.rows) {
    const label=state.waiting?'waiting':state.result;
    tally.set(label,(tally.get(label)||0)+1);
  }
  return [...tally].map(([key,n])=>n+' '+key).join(' · ');
}
function receipt() {
  return `<div class="group-line receipt">${b('answers',`<span aria-live="polite">${resultText(S.batch)}</span>${ico('chevron-right')}`,'','compact ghost') }
    ${ib('dismiss-batch','Dismiss travel results','x','compact ghost')}</div>`;
}
function answerRow({p,state}) {
  return `<div class="receipt-row flex">${avatar(p)}<span class="grow">${p===me()?'You':esc(p.name)}</span>
    <small class="${state.tone}" data-status="${p.id}">${state.label}</small>
    ${state.waiting?b('stop:'+p.id,'Cancel','','compact',a11y('Cancel request to '+p.name)):''}</div>`;
}
function showAnswers() {
  const {name,rows}=S.batch;
  showModal('Travel to '+name,`<p class="move-summary">${resultText(S.batch)}</p>
    ${directory(rows.map(r=>r.p),p=>answerRow(rows.find(r=>r.p===p)),'Search answers')}`,'answers');
}
function refreshAnswers() {
  if (modal!=='answers') return;
  $('.move-summary',$('#dialog')).textContent=resultText(S.batch);
  for (const row of S.batch.rows) {
    const el=$('#dialog [data-member="'+row.p.id+'"]');
    if (el && !row.state.waiting && $('button',el)) {
      if (el.contains(document.activeElement)) $('#dialog input, #dialog button')?.focus();
      el.innerHTML=answerRow(row);
    }
  }
}
function cancelRequest(id) {
  const state=S.statuses[id];
  if (!state?.waiting) return;
  Object.assign(state,{label:'Cancelled',tone:'danger',result:'cancelled',waiting:false});
  delete S.statuses[id];
  refreshTravel();refreshAnswers();toast('Request cancelled.','x');
}
// One clock per move. Replies land in batches and never reorder a list by live distance.
function deliver(rows,dest,group) {
  const save=S, started=Date.now();
  for (const row of rows) {
    const {p,how,reason}=row;
    const prior=save.statuses[p.id];
    if (prior?.waiting) Object.assign(prior,{waiting:false,label:'Replaced',tone:'warning',result:'replaced'});
    if (reason) {
      row.state={label:reason,tone:'danger',result:'unable'};
      continue;
    }
    const instant=how==='instant';
    if (instant && p!==me()) Object.assign(p,locationOf(dest));
    row.state={waiting:!instant,label:instant?'Arrived':how==='auto'?'Moving in 5s':'Waiting…',
      tone:instant?'good':'warning',result:instant?'arrived':'waiting',group};
    if (p!==me()) save.statuses[p.id]=row.state;
    if (how==='ask') {
      row.accept=p.nextAnswer??(save.requests++%2===0);
      p.nextAnswer=!row.accept;
    }
  }
  const refresh=()=>{if (save===S) {refreshTravel();refreshAnswers();}};
  const cleanup=()=>{
    let changed=false;
    for (const {p,state} of rows) {
      if (save.statuses[p.id]===state && !state.waiting) {delete save.statuses[p.id];changed=true;}
    }
    if (changed) refresh();
  };
  if (!rows.some(r=>r.state.waiting)) {setTimeout(cleanup,5200);return;}
  const timer=setInterval(()=>{
    const elapsed=Date.now()-started, n=5-Math.floor(elapsed/1000);
    let changed=false;
    for (const {p,state,how,accept} of rows) {
      if (!state.waiting || save.statuses[p.id]!==state) continue;
      if (how==='auto' && n>0) {
        const label='Moving in '+n+'s';
        if (label!==state.label && save===S) $$('[data-status="'+p.id+'"]').forEach(el=>el.textContent=label);
        state.label=label;
      } else if (elapsed>=2700) {
        const moved=how==='auto'||accept;
        if (moved) Object.assign(p,locationOf(dest));
        Object.assign(state,{waiting:false,label:moved?'Accepted · Arrived':'Declined',tone:moved?'good':'danger',result:moved?'arrived':'declined'});
        changed=true;
      }
    }
    if (changed) refresh();
    if (!rows.some(r=>r.state.waiting)) {
      clearInterval(timer);setTimeout(cleanup,5200);
    }
  },250);
}
function sendHelper(k,p) {
  const save=S, dest={...locationOf(p),name:p.name};
  const order=k.order='Walking to '+dest.name;
  mode='';mapPanels();drawMap();
  toast(k.name+' is on his way.','footprints');
  setTimeout(()=>{
    if (k.order!==order) return;
    Object.assign(k,locationOf(dest)); k.order='At '+dest.name;
    if (S===save) refreshTravel();
  },2800);
}
function ping(p) {
  mode='';
  const save=S;
  const mark=S.ping={...locationOf(p),name:'Party ping'};
  mapTools();drawMap();
  toast('Ping shared for 30 seconds.','radio',b('clear-ping','Clear','','compact ghost'));
  setTimeout(()=>{if (save.ping===mark) { save.ping=null; if (save===S) drawMap(); }},30000);
}
function sharePin() {
  const people=sortedFriends().filter(p=>peerKind(p)!=='instant');
  showModal('Share '+S.selected.name,`<p class="muted">${S.selected.category==='custom'?'Send a copy to friends with Game Maps.':'Ask friends with Game Maps to track this spot.'}</p>
    ${people.length?directory(people,p=>b('share-to:'+p.id,avatar(p)+'<span class="grow trim">'+esc(p.name)+'</span>'+ico('send'),'','full ghost',a11y('Share with '+p.name)),'Search friends'):''}
    <small>${!people.length?'No friends with Game Maps are connected.':game==='g2'?'Willow sees your in-game pings.':'Sharing requires Game Maps.'}</small>
    <footer>${b('cancel','Cancel')}${people.length?b('share-to:friends','Share with all · '+people.length,'share-2','primary'):''}</footer>`,'share');
}
function remaining(t) { return Math.max(1,Math.ceil((t-Date.now())/60000))+' min'; }
function pinNote() {
  showModal('Note on '+S.selected.name,`<textarea placeholder="What should you remember?" rows="5" id="note-text" maxlength="500" aria-label="Pin note">${esc(S.notes[S.selected.id]||'')}</textarea>
    <footer>${b('cancel','Cancel')}${b('save-note','Save note','check','primary')}</footer>`,'note');
}
function pinTimer() {
  const t=S.timers[S.selected.id];
  showModal('Reminder',`<p class="muted">${esc(S.selected.name)}${t?' · '+remaining(t)+' left':''}</p>
    <div class="row timer-row">${[5,15,30,60].map(n=>b('minutes:'+n,n+' min')).join('')}</div>
    <label>Minutes<input id="minutes" type="number" min="1" max="1440" value="10"></label>
    <footer>${t?b('minutes:0','Remove timer'):b('cancel','Cancel')}${b('minutes:custom','Start timer','timer','primary')}</footer>`,'timer');
}
function startTimer(minutes) {
  if (minutes!==0 && (!Number.isFinite(minutes)||minutes<1||minutes>1440)) return $('#minutes').reportValidity();
  const save=S,p=S.selected;
  if (minutes) {
    const time=save.timers[p.id]=Date.now()+minutes*60000;
    setTimeout(()=>{
      if (save.timers[p.id]===time) {
        delete save.timers[p.id];
        if(S===save) {toast('Reminder · '+p.name,'timer'); renderParty();}
      }
    },minutes*60000);
  } else delete save.timers[p.id];
  closeModal();renderParty();renderLeft();
  toast(minutes?'Timer set for '+minutes+' min':'Timer removed','timer');
}
let editing=null;
function editPin(p) {
  editing=p;
  const old=p.category==='custom', symbol=p.symbol||'flag', tint=p.tint||palette.custom;
  const symbols=['flag','tent','map-pin','house','sword','skull','star'];
  showModal(old?'Edit pin':'Add pin',`<div class="stack">
    <label>Name<input id="pin-name" maxlength="60" value="${old?esc(p.name):'My pin '+(S.customIndex+1)}"></label>
    <div class="pin-symbols flex">${symbols.map(s=>ib('symbol:'+s,s,s,s===symbol?'on':'',pressed(s===symbol))).join('')}</div>
    <div class="pin-colors flex">${[palette.custom,'#ffae75','#8ddaff','#c6a1ff','#ffd45e','#ff8f9f'].map((c,i)=>b('tint:'+c,c===tint?ico('check'):'','',c===tint?'chosen':'','style="background:'+c+'" '+a11y(['Lime','Orange','Sky','Violet','Gold','Pink'][i]))).join('')}</div>
    </div><footer>${old?b('delete-pin','Delete','trash-2','ghost'):''}${b('cancel','Cancel')}${b('save-pin',old?'Save changes':'Save pin','check','primary')}</footer>`,'pin');
}
function savePin() {
  const p=editing.category==='custom'?editing:{id:'custom-'+ ++S.customIndex,...locationOf(editing),category:'custom'};
  Object.assign(p,{name:$('#pin-name').value.trim()||'My pin',symbol:$('.pin-symbols .on').dataset.act.slice(7),tint:$('.pin-colors .chosen').dataset.act.slice(5)});
  if (!S.lookup.has(p.id)) {S.lookup.set(p.id,p);S.pins.push(p);catById('custom').total++;}
  closeModal(); mode='';S.hidden.delete('custom');endSearch();choose(p,false);toast('Pin saved.');
}
function deletePin() {
  const p=S.selected;
  S.pins=S.pins.filter(q=>p!==q);S.lookup.delete(p.id);S.found.delete(p.id);catById('custom').total--;
  if (S.tracked===p) S.tracked=null;
  delete S.timers[p.id]; delete S.notes[p.id];
  S.selected=null;closeModal();mapPanels();drawMap();toast('Pin deleted.','trash-2');
}
