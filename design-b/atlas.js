'use strict';
function renderAtlas() {
  $('#stage').innerHTML=`<section id="map-window" aria-label="World map" class="map-window">
    <div id="geo" tabindex="0" aria-label="Map terrain. Drag to pan, scroll to zoom, click to pick a destination. Arrow keys pan, Enter selects the center.">
      <div class="terrain-base"><div class="terrain"></div><div class="cartography"></div><div class="shade"></div><div class="fog"></div></div>
      <svg id="route" width="100%" height="100%" aria-hidden="true"></svg>
      <div id="markers"></div>
    </div>
    <div id="left"></div><div id="right"></div><div id="map-tools"></div><div id="map-status"></div>
    <div id="map-label" hidden></div>
  </section>`;
  applyMapRect();
  mapPanels(); drawMap();
}
function applyMapRect() {
  const win=$('#map-window');
  if (!win || !mapRect) return;
  Object.assign(win.style, {left:mapRect.x*100+'%',top:mapRect.y*100+'%',width:mapRect.w*100+'%',height:mapRect.h*100+'%',right:'auto',bottom:'auto'});
}
function preserveView(el, html) {
  const positions=$$('.scroll',el).map(n=>n.scrollTop);
  const focus=el.contains(document.activeElement)?document.activeElement:null;
  const focused=focus?.dataset.act, input=focus?.matches('[data-people-search]');
  const selection=input?[focus.selectionStart,focus.selectionEnd]:null;
  const neighbors=focus?.closest('.member'), quick=focus?.matches('.quick-move');
  const index=neighbors?$$('.member:not([hidden])',el).indexOf(neighbors):-1;
  el.innerHTML=html;
  $$('.scroll',el).forEach((n,i)=>n.scrollTop=positions[i]||0);
  let next=focused && $$('button',el).find(n=>n.dataset.act===focused);
  if (input) {
    next=$('[data-people-search]',el);
    next?.setSelectionRange(...selection);
  }
  if (!next && index>=0) {
    const rows=$$('.member:not([hidden])',el);
    const row=rows[Math.min(index,rows.length-1)];
    next=(quick && row?.querySelector('.quick-move'))||row?.querySelector('button')||$('[data-people-search]',el);
  }
  next?.focus({preventScroll:true});
  watchDirectory(el);
}
function mapPanels() {
  if (!$('#geo')) return;
  renderLeft(); renderParty(); mapTools();
}
function mapTools() {
  if (!$('#map-tools')) return;
  const {tilted}=S.camera;
  const [first,second]=layers(), self=live();
  const center=self && same(S.follow,me());
  const moving=mode.startsWith('move:')?player(mode.slice(5)):null;
  const hint=mode==='pin'?'add a pin':moving?'send '+moving.name:mode==='group'?'send '+S.roster.picked.size+' selected':'ping your party';
  const bottom=self ? `
      ${b('center','Center '+keycap('C'),'locate-fixed','ghost')}
      ${b('follow','Follow '+keycap('F'),'navigation',center?'on':'ghost',pressed(center))}
      <span class="divider"></span>` : '';
  $('#map-tools').innerHTML=`
    <div class="switch-layer map-bar paper">
      ${b('layer:'+first,layerName(first),game==='g2'?'trees':'mountain',S.layer===first?'active-layer':'ghost',pressed(S.layer===first))}
      ${b('layer:'+second,layerName(second),'layers',S.layer===second?'active-layer':'ghost',pressed(S.layer===second))}
      <span class="divider"></span>
      ${b('tilt',tilted?'2D':'3D',tilted?'map':'box',tilted?'on':'ghost',a11y(tilted?'Switch to 2D':'Switch to 3D')+pressed(tilted))}</div>
    <div class="map-actions map-bar paper">${bottom}
      ${b('tool:pin','Add pin','map-pin-plus',mode==='pin'?'on':'ghost')}
      ${self && friends().length ? b('tool:ping','Ping','radio',mode==='ping'?'on':'ghost'):''}
      ${self && S.history.length?`<span class="divider"></span>${b('back','Back','undo-2','ghost',a11y('Teleport back ('+prefs.back+')'))}`:''}
    </div>
    <div class="zoom-stack">
      ${ib('fit','Fit entire map','maximize','paper')}
      <div class="paper">${ib('zoom:1','Zoom in','plus','ghost')}${ib('zoom:-1','Zoom out','minus','ghost')}</div>
    </div>
    <div class="ruler"><span></span><div></div></div>
    ${mode?`<div class="tool-prompt paper">${ico(mode==='ping'?'radio':'map-pin')} Select a spot to ${esc(hint)}${b('tool:'+mode,'Cancel','','compact')}</div>`:''}
    ${!self?`<div class="offline-strip paper">${ico('wifi-off',16)} Saved world · Live controls off ${b('launch:'+data.id,running===data.id?'Live world':'Play','play','compact tinted')}</div>`:''}`;
  $('#map-status').innerHTML=`
    <div class="map-bar paper system-tools">
      ${self?`<div class="weather" title="${game==='g2'?'Sunny':'Partly cloudy'}">${ico(game==='g2'?'sun':'cloud-sun',20)}<span>${game==='g2'?'14:32':'09:18'}</span><span class="day">Day ${game==='g2'?'12':'8'}</span></div><span class="divider"></span>`:''}
      ${ib('layout','Edit layout','panels-top-left','ghost')}
      ${ib('settings','Settings','settings','ghost')}
      <span class="divider"></span>
      ${ib('dismiss',self?'Close map ('+prefs.mapKey+')':'Return to launcher','x','ghost')}
    </div>`;
  updateScale();
}
function projection() {
  const box=$('#geo');
  const w=box.clientWidth, h=box.clientHeight;
  const cam=S.camera;
  const size=Math.max(h*spec.scale,w*1.37)*cam.zoom;
  const sx=size, sy=size*(cam.tilted?.64:1);
  const x=w/2-cam.u*sx, y=h/2-cam.v*sy;
  return {w,h,sx,sy,x,y,point:p=>[x+p.u*sx,y+p.v*sy]};
}
function coordsAt(clientX,clientY) {
  const rect=$('#geo').getBoundingClientRect(), {x,y,sx,sy}=projection();
  return {u:(clientX-rect.x-x)/sx, v:(clientY-rect.y-y)/sy,layer:S.layer};
}
function updateScale() {
  if (!$('.ruler')) return;
  const {sx}=projection();
  const val=[5,10,25,50,100,200,500,1000,2000].find(i=>i*sx/meters(S.layer)>=64)||2000;
  $('.ruler span').textContent=units(val);
  $('.ruler div').style.width=val*sx/meters(S.layer)+'px';
}
function frameMap() {
  const {w,h,sx}=projection();
  Object.assign(S.camera,{u:.5,v:.5,zoom:Math.max(.08,Math.min(w,h)*.97*S.camera.zoom/sx)});
  S.follow=null; drawMap(); mapTools();
}
function changeLayer(id) {
  S.layer=id; S.selected=null; S.follow=null; mode='';
  const surface=id===layers()[0];
  const pos=surface?spec.center:game==='g2'?[.59,.464]:[.376,.135];
  Object.assign(S.camera,{u:pos[0],v:pos[1],zoom:surface?1:game==='g2'?.65:2.7});
  if (S.tracked?.layer===id && !surface) fly(S.tracked);
  mapPanels();drawMap();
}
function fly(p, keepZoom=false) {
  S.layer=p.layer;
  Object.assign(S.camera,{u:p.u,v:p.v});
  if (!keepZoom) S.camera.zoom=clamp(S.camera.zoom,p.layer==='caves'?2.6:1,4);
}
function zoomBy(multiplier, x, y) {
  if (!$('#geo')) return;
  const {sx,w,h}=projection();
  const cam=S.camera, old=cam.zoom;
  const point=x==null?cam:coordsAt(x,y);
  cam.zoom=clamp(old*multiplier,Math.min(w,h)*.78*old/sx,9);
  cam.u=clamp(point.u+(cam.u-point.u)*old/cam.zoom,0,1);
  cam.v=clamp(point.v+(cam.v-point.v)*old/cam.zoom,0,1);
  drawMap();
}
function pointAt(pos) {
  if (pos.u<0 || pos.v<0 || pos.u>1 || pos.v>1) { toast('Select a point inside the map.','info'); return; }
  const spot={...pos,name:'Map point',id:'point-'+Date.now(),category:'point'};
  if (mode==='pin') return editPin(spot);
  if (mode==='ping') return ping(spot);
  if (mode) return sendToSpot(spot);
  choose(spot,false);
}
function sendToSpot(p) {
  const id=mode==='group'?'picked':mode.slice(5);
  mode='';mapTools();
  if (player(id)?.kind==='companion') return sendHelper(player(id),p);
  return travel(id,p);
}
function choose(p, locate=true) {
  if (!p) return;
  if (mode==='group'||mode.startsWith('move:')) return sendToSpot(p);
  if (mode) return pointAt(locationOf(p));
  S.right=true; S.selected=p; S.follow=null; pop='';
  if (locate) fly(p);
  else if ($('#geo')) {
    const {point,w,h,sx,sy}=projection(), [x,y]=point(p);
    const side=$('#left').getBoundingClientRect().width;
    const bound=clamp(side+96, 165, w*.42);
    const far=clamp(($('#right').offsetWidth||320)+92,190,w*.42);
    S.camera.u+=(x-clamp(x,bound,w-far))/sx;
    S.camera.v+=(y-clamp(y,135,h-120))/sy;
  }
  mapPanels();drawMap();
  if ($('#right .person-card')) $('#right .scroll').scrollTop=0;
}
function isShown(cat) { return S.solo ? S.solo.ids.includes(cat) : !S.hidden.has(cat); }
function routeLine(from,to,point,trail=false) {
  const [x,y]=point(from), [endX,endY]=point(to);
  const xD=endX-x,yD=endY-y;
  const via=(t,offset)=> [x+xD*t-yD*offset, y+yD*t+xD*offset].join(' ');
  const d='M'+x+' '+y+' L'+via(.12,.02)+' Q'+via(.19,.07)+' '+via(.27,.03)+' L'+via(.41,-.045)+' Q'+via(.45,-.06)+' '+via(.5,-.025)+' L'+via(.6,.09)+' Q'+via(.65,.13)+' '+via(.71,.09)+' L'+via(.83,-.006)+' L'+endX+' '+endY;
  return `<g stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${d}" stroke="#11180ecc" stroke-width="${trail?4:7}"/><path d="${d}" stroke="${trail?'#b6ceec':'#dafe5a'}" stroke-width="${trail?2:3.8}" stroke-dasharray="${trail?'4 7':'9 8'}"/></g>`;
}
function pinShape(p, size) {
  if (p.kind) return avatar(p);
  if (p.category==='point') return ico('crosshair',size);
  if (p.category==='custom') return ico(p.symbol||'flag',size);
  if (p.category==='milk') return itemArt(p,size*1.28);
  return categoryIcon(p.category,size);
}
function selectedMarker(p, isTrack, isSelected, base) {
  const tag=isTrack?'tracked':'picked';
  return `<span class="mark-shape ${tag}" style="--ms:${base}px">${pinShape(p,base*.6)}</span>
    <span class="map-caption ${tag}">${isTrack?ico('navigation',15):''}<b>${esc(p.name)}</b>${live()?`<span>${away(p)}</span>`:''}</span>
    ${isSelected?'<span class="corners"></span>':''}`;
}
function markerButton(p,x,y,inside,cls,action,style='') {
  return `<button type="button" tabindex="-1" class="marker ${cls}" style="left:${x}px;top:${y}px;${style}" data-act="${esc(action)}" aria-label="${esc(p.name)}" data-label="${esc(p.name)}">${inside}</button>`;
}
const priority = ['custom','lab','cave','bunker','outpost','mixr','key','boss','gps','milk','upgrade','weapon','unique','teleporter','landmark','burgl','tool','disk','vehicle','food','note','resource','science'];
function priorityOf(p) {
  const index=priority.indexOf(p.category);
  return index<0?16:index;
}
function drawMap() {
  if (pendingFrame) {cancelAnimationFrame(pendingFrame);pendingFrame=0;}
  const geo=$('#geo');
  if (!geo) return;
  const focusPin=document.activeElement.matches('.marker:focus-visible') ? document.activeElement.dataset.act : '';
  const {w,h,x,y,sx,sy,point}=projection();
  const tilted=S.camera.tilted;
  geo.classList.toggle('aim',!!mode);
  $('#map-window').classList.toggle('tilted',tilted);
  const terrain=$('.terrain');
  const map=src(data.layers[S.layer]);
  if (terrain.dataset.src!==map) {
    terrain.style.backgroundImage='url("'+map+'")';
    terrain.dataset.src=map;
  }
  $('.terrain-base').style.opacity=prefs.opacity/100;
  Object.assign(terrain.style,{width:sx+'px',height:sy+'px',transform:`translate3d(${x}px,${y}px,0)`});
  const grid=$('.cartography');
  const spacing=sx*200/meters(S.layer);
  Object.assign(grid.style,{backgroundSize:`${spacing}px ${spacing*sy/sx}px`,backgroundPosition:`${x}px ${y}px`});
  const [mx,my]=point(me());
  $('.fog').style.background=prefs.fog?`radial-gradient(circle at ${mx}px ${my}px, transparent ${prefs.reveal*sx/meters(S.layer)}px,#12191ef2 ${prefs.reveal*sx/meters(S.layer)+85}px)`:'';
  const connected=live(), tracked=S.tracked, pick=S.selected;
  const target=tracked?.layer===S.layer && (!S.solo||isShown(tracked.category));
  const hasSelf=connected && me().layer===S.layer;
  let routes='';
  if (prefs.trail) S.path.forEach(([p,q])=>{ if (p.layer===S.layer && q.layer===S.layer) routes+=routeLine(p,q,point,true); });
  const routed=prefs.route && target && hasSelf && !tracked.kind;
  if (prefs.route && target && hasSelf) routes+=routeLine(me(),tracked,point);
  $('#route').innerHTML=routes;
  const base=clamp(h*.033,28,39)*prefs.pinSize/100;
  const res=[];
  const occupied=[];
  const blocked=(x,y,w,h)=>occupied.some(([cx,cy,cw,ch])=>Math.abs(x-cx)<w+cw && Math.abs(y-cy)<h+ch);
  const reserve=(x,y,w,h)=>occupied.push([x,y,w,h]);
  const onScreen=(x,y)=>x>-30&&x<w+30&&y>-30&&y<h+30;
  // Don't spend map real estate on markers clipped by a floating control or the frame.
  const boundary=geo.getBoundingClientRect();
  const exclusions=$$('#left,#right:not([hidden]),#map-status,.map-actions,.switch-layer,.zoom-stack,.ruler,.tool-prompt,.offline-strip').filter(el=>el.offsetWidth).map(el=>{
    const r=el.getBoundingClientRect();
    return [r.left-boundary.left,r.top-boundary.top,r.right-boundary.left,r.bottom-boundary.top];
  });
  const covered=(x,y,r)=>x<r||x>w-r||y<r||y>h-r||exclusions.some(([x0,y0,x1,y1])=>x>x0-r&&x<x1+r&&y>y0-r&&y<y1+r);
  if (routed) {
    const route=$('#route path:last-child'), length=route.getTotalLength();
    for (let i=0;i<length;i+=Math.max(20,length/260)) {
      const pt=route.getPointAtLength(i);
      if(onScreen(pt.x,pt.y)) reserve(pt.x,pt.y,4,4);
    }
  }
  const specials=[pick,tracked].filter((p,i,arr)=>p && !p.kind && p.layer===S.layer && arr.indexOf(p)===i);
  // Lay out destination labels before the people. Both reserve space for the ordinary pins.
  const protectedAreas=[];
  const unit=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const markSize=base*prefs.focusSize/100, radius=markSize*.72+4;
  const highlights=specials.map(p=>{
    const [x,y]=point(p);
    return {p,x,y,arrived:hasSelf && Math.hypot(x-mx,y-my)<50};
  }).filter(({p,x,y})=>!covered(x,y,radius) && (!S.solo||isShown(p.category)||p.category==='point'));
  for (const {x,y,arrived} of highlights) {
    if (!arrived) protectedAreas.push([x,y,radius,radius]);
    reserve(x,y,radius,radius);
  }
  for (const {p,x,y,arrived} of highlights) {
    const preferBelow=!arrived && (y<125 || (hasSelf && my<y && Math.abs(mx-x)<120));
    const half=Math.min(12.5,4.15+.27*p.name.length)*unit;
    const tall=unit*1.36;
    let label=null;
    for (const below of [preferBelow,!preferBelow]) {
      const cy=y+(below?1:-1)*(Math.max(32,markSize)*.5+2.14*unit);
      if (cy<tall || cy>h-tall) continue;
      for (const shift of [0,-.25,.25,-.5,.5,-.78,.78]) {
        const cx=x+half*shift;
        if (cx<half || cx>w-half) continue;
        if (exclusions.some(([l,t,r,b])=>cx>l-half&&cx<r+half&&cy>t-tall&&cy<b+tall)) continue;
        if (protectedAreas.some(([u,v,a,b])=>Math.abs(cx-u)<half+a && Math.abs(cy-v)<tall+b)) continue;
        label={below,cx,cy};
        break;
      }
      if (label) break;
    }
    if (label) {
      reserve(label.cx,label.cy,half,tall);
      protectedAreas.push([label.cx,label.cy,half,tall]);
    }
    const style=label?'--offset:'+(label.cx-x)+'px;--caption-width:'+2*half+'px;':'';
    const cls='special '+(arrived?'arrived ':'')+(!label?'no-caption':label.below?'below':'');
    if (!arrived||label) res.push(markerButton(p,x,y,selectedMarker(p,p===tracked,p===pick,markSize),cls,'special:'+(p===pick?'picked':'tracked'),style));
  }
  if (connected) res.push(...peopleMarkers({w,h,point},protectedAreas,reserve,exclusions));
  if (S.ping && S.ping.layer===S.layer) {
    const [x,y]=point(S.ping);
    res.push(markerButton(S.ping,x,y,ico('radio',27)+'<b class="player-tag">Ping</b>','ping','clear-ping'));
    reserve(x,y,32,36);
  }
  const pins=(S.query ? matches() : S.pins).filter(p=>p.layer===S.layer && (S.query||isShown(p.category)) &&
    !(prefs.hideFound&&S.found.has(p.id)) && !specials.includes(p) &&
    !(prefs.fog && prefs.fogPins && distance(p)>prefs.reveal));
  const inView=pins.map(p=>[p,...point(p)]).filter(([,x,y])=>onScreen(x,y))
    .sort(([a],[b])=>priorityOf(a)-priorityOf(b));
  const pitch=prefs.declutter?clamp(Math.sqrt(w*h)/13,59,152)*clamp(1/S.camera.zoom,.42,1)*Math.sqrt(prefs.pinSize/100):base*1.08;
  const dots=[];
  for (const [p,x,y] of inView) {
    if (covered(x,y,base*.7)) continue;
    const major=['cave','outpost','lab','bunker','custom'].includes(p.category);
    const found=S.found.has(p.id);
    const r=Math.max(base*.63,pitch*.5);
    if (blocked(x,y,r,r)) {
      if (S.camera.zoom>1.18 && !blocked(x,y,0,0) && dots.every(([u,v])=>Math.abs(u-x)>16||Math.abs(v-y)>16)) {
        res.push(`<i class="speck" style="background:${color(p.category)};left:${x}px;top:${y}px"></i>`);
        dots.push([x,y]);
      }
      continue;
    }
    const showName=prefs.labels && S.camera.zoom>1.65 && !blocked(x,y+18,82,32);
    reserve(x,y,r,r);
    if (showName) reserve(x,y+25,78,18);
    const size=base*(major?1.11:.94);
    const shape=major?'major':p.category==='science'?'science':'';
    const inner=`<span class="mark-shape ${shape}">${found?ico('check',size*.63):pinShape(p,size*.61)}</span>${showName?`<b class="player-tag">${esc(p.name)}</b>`:''}`;
    res.push(markerButton(p,x,y,inner,'pin '+(found?'found':''),'pick:'+p.id,`--ms:${size}px;--c:${p.tint||color(p.category)}`));
  }
  $('#markers').innerHTML=res.join('');
  const markers=$$('.marker').filter(n=>!covered(n.offsetLeft,n.offsetTop,5));
  const current=markers.find(el=>el.dataset.act===focusPin)||markers.find(el=>el.matches('.special'))||markers[0];
  if (current) {
    current.tabIndex=0;
    if (focusPin) current.focus({preventScroll:true});
  }
  $('#map-label').hidden=true;
  updateScale();
}
let pendingFrame=0;
function scheduleDraw() {
  if (pendingFrame) return;
  pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;drawMap();});
}
function hoverMarker(el) {
  const tip=$('#map-label');
  if (!tip) return;
  if (!el?.matches('.pin')) {tip.hidden=true;return;}
  const p=pinById(el.dataset.act.slice(5));
  if (!p) return;
  tip.innerHTML=esc(p.name)+'<span>'+esc(away(p))+'</span>';
  tip.hidden=false;
  tip.style.left=clamp(el.offsetLeft,110,$('#geo').clientWidth-110)+'px';
  tip.style.top=(el.offsetTop>60?el.offsetTop-28:el.offsetTop+62)+'px';
}
