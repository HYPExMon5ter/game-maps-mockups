'use strict';
// The review control changes a live roster. Slot IDs survive joins, departures and duplicate names.
const names = [
  'Lark', 'Río Vega', 'Mika', '朝霧', 'Jun', 'Marta', 'Зоя', 'Brook', 'Jun', 'Nico',
  'ZinniaOfTheEndlessSummer', 'Finn', 'Kai', 'Theo', 'Evelyn Park', 'Noor', 'Pax', 'Sora',
  'Casper', 'Tala', 'Briar', 'Jae', 'Ren', 'Camille', 'Vesper', '달빛', 'Farah', 'Ezra',
  'Will', 'Otis', 'Quinn', 'Saige', 'Amir', 'Ada', 'Rook', 'Marlow'
];
const swatches=['#f4aab9','#8ae2bf','#a2c6fc','#ffcd8a','#e5b0f7','#97dfe6','#ffad88','#ccd6a2'];
function createParty(id,n) {
  const {party,center}=games[id], layer=Object.keys(KIT[id].layers)[0];
  const helpers=id==='g2'||n<3?0:1+Math.floor(n/8);
  const members=party.filter(a=>a[4]!=='companion').slice(0,n-helpers)
    .map(([name,u,v,color,kind],i)=>({id:id+'-'+(i+1),name,u,v,color,kind,layer}));
  const [cx,cy]=center;
  const places=[
    [party[1][1]+.009,party[1][2]-.008],[cx+.014,cy-.076],[cx-.089,cy+.094],
    [cx+.069,cy+.032],[cx+.35,cy-.09],[cx-.15,cy-.16],[cx+.024,cy+.026],[cx+.09,cy+.27]
  ];
  for (let i=0;members.length<n-helpers;i++) {
    const [u,v]=places[i%places.length], k=Math.floor(i/places.length);
    const other=i%13===5;
    const name=names[i%names.length], tag=i>=names.length?String(i+1):name==='Jun'?(i===4?'24':'87'):'';
    members.push({
      id:id+'-guest-'+i,name:tag?name+' #'+tag:name,tag,
      u:other?.38:u+.004*k,v:other?(id==='g2'?.46:.14):v-.004*k,
      color:swatches[(i+k*3)%swatches.length], layer:other?Object.keys(KIT[id].layers)[1]:layer,
      kind:['instant','ask','auto','ask','instant','auto','ask'][i%7],
      condition:i===7?'Dead':i===11?'Loading…':''
    });
  }
  for (let k=1;k<=helpers;k++) {
    const [,u,v,color]=party[2], hurt=k===2;
    members.push({id:id+'-k'+k,name:'Kelvin'+(helpers>1?' '+k:''),number:helpers>1?k:0,
      u:k===1?u:cx-.092+.004*k,v:k===1?v:cy+.094-.003*k,color:hurt?'#ff917d':color,
      kind:'companion',layer,health:hurt?16:98-4*k,order:hurt?'Needs help':'Following you'});
  }
  return members;
}
const emptyRoster=()=>({query:'',picked:new Set(),selecting:false,scroll:0});
const isLarge=()=>S.party.length>4;
const appFriends=()=>friends().filter(p=>p.kind!=='instant');
const hurt=p=>p.health<25;
// Likely choices first: people you moved last, then the nearest, then other layers.
const byLikely=(a,b)=>(b.moved||0)-(a.moved||0) ||
  Number(a.layer!==me().layer)-Number(b.layer!==me().layer) || distance(a)-distance(b);
// Ranked when the map opens or you travel, so rows never shift while you're choosing.
function rankFriends() {
  S.rank=new Map(friends().sort(byLikely).map((p,i)=>[p.id,i]));
  S.roster.scroll=0;
}
const byBlocked=(a,b)=>Number(!!blockedReason(a))-Number(!!blockedReason(b));
function sortedFriends() {
  if (!isLarge()) return friends().sort(byBlocked);
  if (!S.rank) rankFriends();
  const rank=p=>S.rank.get(p.id)??Infinity;
  return friends().sort((a,b)=>byBlocked(a,b) || (rank(a)===rank(b)?byLikely(a,b):rank(a)-rank(b)));
}
const friendsByName=()=>friends().sort((a,b)=>a.name.localeCompare(b.name));
function resizeParty(n) {
  const previous=new Map(S.party.map(p=>[p.id,p]));
  S.party=createParty(game,n).map(p=>{
    const old=previous.get(p.id);
    if (!old) return p;
    previous.delete(p.id);
    return Object.assign(old,{name:p.name,number:p.number});
  });
  for (const id of previous.keys()) {
    if (S.selected?.id===id) S.selected=null;
    if (S.tracked?.id===id) S.tracked=null;
    if (S.follow?.id===id) S.follow=null;
    S.roster.picked.delete(id);
    const state=S.statuses[id];
    if (state?.waiting) Object.assign(state,{label:'Left',tone:'danger',result:'left',waiting:false});
    delete S.statuses[id];
    if (mode==='move:'+id) mode='';
  }
  if ((mode==='group' && !S.roster.picked.size) || (mode==='ping' && n===1)) mode='';
  S.inbox=S.inbox.filter(p=>player(p.id));
  if (S.incoming && !player(S.incoming.from.id)) nextRequest();
  if (!isLarge()) {
    S.roster.query='';
    if (n<3) S.roster=emptyRoster();
    else S.roster.selecting=!!S.roster.picked.size;
    S.batch=null;
  }
}
function changeCount(n) {
  if (peopleCount===n) return;
  const before=peopleCount, lost=[...S.roster.picked];
  peopleCount=n;
  $('#notices').replaceChildren();
  resizeParty(n);
  rankFriends();
  writeReviewHash();
  if (isMap()&&!activeGame) {mapPanels();drawMap();}
  else if (isMap()) return;
  else if (scene==='settings') updateSettings();
  else if (scene==='playing') {incomingRequest();renderPlaying();}
  else if (scene==='layout') renderLayout();
  else renderHome();
  const removed=lost.filter(id=>!player(id)).length;
  if (before>n && isMap()) toast((before-n)+' left the party'+(removed?' · '+removed+' removed from selection':''),'user-round-minus');
}
// Reuse one filter and range indicator for the roster, a map group, sharing, settings and receipts.
const nameKey=text=>text.trim().normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase();
function personSearch(label,query='',shortcut=false) {
  return `<div class="search people-search">${ico('search',17)}
    <input data-people-search aria-label="${esc(label)}" placeholder="${esc(label)}" autocomplete="off" spellcheck="false" value="${esc(query)}">
    ${shortcut?keycap('P'):''}${ib('clear-people','Clear name search','x','ghost compact',query?'':'hidden')}</div>`;
}
function directoryRows(list,renderRow,query='',helpers=[]) {
  const q=nameKey(query);
  return `<div class="people-scroll scroll" tabindex="-1">
    ${list.concat(helpers).map(p=>{
      const key=nameKey(p.name), extra=helpers.includes(p);
      return `<div class="member" data-member="${p.id}" data-name="${esc(key)}" ${extra?'data-search-only':''} ${key.includes(q)&&(!extra||q)?'':'hidden'}>${renderRow(p)}</div>`;
    }).join('')}
    <div class="no-match" hidden><b>No matching names</b>Try a shorter name or clear the search.</div>
  </div><div class="people-range" hidden>
    ${ib('people-up','Previous people','chevron-up','compact ghost')}
    <small></small>
    ${b('people-down','More','chevron-down','compact text-link')}
  </div>`;
}
function directory(list,renderRow,label) {
  return `<div class="directory">${list.length>4?personSearch(label):''}${directoryRows(list,renderRow)}</div>`;
}
function updateRange(box) {
  const range=box.nextElementSibling, rows=$$('.member:not([hidden])',box);
  $('.no-match',box).hidden=!!rows.length;
  if (!rows.length || !box.clientHeight) {range.hidden=true;return;}
  const unit=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const nominal=getComputedStyle(box).getPropertyValue('--pitch');
  const natural=rows[0].firstElementChild.getBoundingClientRect().height;
  const minimum=nominal?Number(nominal)*unit:natural;
  // Dialog and settings lists have their own height cap. Only the roster shares its budget with the pager.
  const capacity=box.clientHeight+(box.closest('.roster')?range.offsetHeight:0);
  const fits=rows.length*natural<=capacity+1;
  range.hidden=fits;
  if (fits) {box.style.removeProperty('--slot');return;}
  // Share spare pixels across visible rows, instead of leaving a clipped last button.
  const count=Math.max(1,Math.floor((box.clientHeight+.5)/minimum));
  const slot=box.clientHeight/count;
  box.style.setProperty('--slot',slot+'px');
  box.page={count,slot,total:rows.length};
  rangePosition(box);
}
function rangePosition(box) {
  const range=box.nextElementSibling;
  if (range.hidden || !box.page) return;
  const {slot,count,total}=box.page;
  const first=Math.max(0,Math.round(box.scrollTop/slot));
  const last=Math.min(first+count,total);
  const more=total-last;
  $('small',range).textContent=(first+1)+'–'+last+' of '+total;
  $('button',range).disabled=!first;
  const down=$('[data-act="people-down"]',range);
  down.disabled=!more;
  down.lastChild.textContent=more?more+' more':'End';
}
const listSizes=new ResizeObserver(entries=>entries.forEach(({target})=>{
  if (target.isConnected && target.clientHeight) updateRange(target);
}));
function watchDirectory(root=document) {
  for (const list of $$('.people-scroll',root)) {
    if (list.dataset.ready) continue;
    list.dataset.ready='true';
    listSizes.observe(list);
    list.addEventListener('scroll',()=>{
      if (!list.isConnected) return;
      if (list.closest('#right')) S.roster.scroll=list.scrollTop;
      rangePosition(list);
    });
    updateRange(list);
  }
}
function filterPeople(field) {
  const root=field.closest('.directory'), q=nameKey(field.value);
  if (root.closest('#right')) {S.roster.query=field.value;S.roster.scroll=0;scheduleDraw();}
  for (const row of $$('.member',root)) row.hidden=!row.dataset.name.includes(q)||(!q&&row.hasAttribute('data-search-only'));
  $('[data-act="clear-people"]',root).hidden=!field.value;
  const box=$('.people-scroll',root);
  box.scrollTop=0;
  updateRange(box);
}
function pagePeople(el,dir) {
  const box=$('.people-scroll',el.closest('.directory'));
  box.scrollTop+=dir*box.clientHeight;
}
function directoryKey(e,key) {
  const root=e.target.closest('.directory');
  if (!root) return false;
  const field=$('[data-people-search]',root), input=field===e.target;
  if (key==='escape' && field?.value) {
    e.preventDefault();field.value='';filterPeople(field);field.focus();return true;
  }
  if (input && (key==='enter'||key==='arrowdown')) {
    e.preventDefault();
    const rows=$$('.member:not([hidden])',root);
    if (!rows.length) return true;
    const quick=$('.quick-move',rows[0]);
    if (key==='enter' && field.value.trim() && rows.length===1 && quick && !quick.dataset.act.startsWith('stop:')) quick.click();
    else (quick||$('button',rows[0]))?.focus();
    return true;
  }
  if (input || !['arrowleft','arrowright','arrowup','arrowdown','home','end','pageup','pagedown'].includes(key)) return false;
  const row=e.target.closest('.member');
  if (!row) return false;
  e.preventDefault();
  const rows=$$('.member:not([hidden])',root), index=rows.indexOf(row);
  const buttons=r=>$$('button:not(:disabled)',r);
  const col=buttons(row).indexOf(e.target);
  const joint=$('#right [data-act="bring:picked"],#right [data-act="send:picked"]');
  if (key==='arrowup' && !index) field?.focus();
  else if (root.matches('.roster') && key==='arrowright' && col===buttons(row).length-1 && joint) joint.focus();
  else {
    const page=$('.people-scroll',root).page?.count||rows.length;
    const target={home:0,end:rows.length-1,pageup:index-page,pagedown:index+page};
    const next=rows[clamp(target[key]??(index+(key==='arrowdown')-(key==='arrowup')),0,rows.length-1)];
    if (next) {
      const items=buttons(next);
      items[clamp(col+(key==='arrowright')-(key==='arrowleft'),0,items.length-1)]?.focus();
    }
  }
  return true;
}
