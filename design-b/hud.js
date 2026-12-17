'use strict';
let miniZoom=1, editingKind='mini', draftMap, draftMini;
function miniMap(preview=false,editable=false) {
  const here=me(), path=src(data.layers[here.layer].replace('.webp','-small.webp'));
  const scale=5.9*miniZoom;
  const miniPoint=p=>[50+(p.u-here.u)*scale*100,50+(p.v-here.v)*scale*100];
  const nearby=S.pins.filter(p=>p.layer===here.layer&&isShown(p.category)&&(!prefs.hideFound||!S.found.has(p.id)))
    .sort((a,b)=>priorityOf(a)-priorityOf(b));
  const width=preview?92:hudBox(editable?draftMini:miniRects[game]).w;
  const pitch=clamp(2850/width,15,30), spots=[[50,50]];
  const objects=[], groups=[];
  const tracked=S.tracked?.kind?S.tracked:null;
  for (const p of S.party.slice(1)) {
    if (p===tracked || p.layer!==here.layer || p.condition==='Loading…') continue;
    const [x,y]=miniPoint(p);
    if (Math.hypot(x-50,y-50)<=45) addToGroup(groups,p,x,y,pitch);
  }
  const otherLayer=tracked && tracked.layer!==here.layer;
  if (tracked) {
    const [x,y]=otherLayer?[50,5]:miniPoint(tracked);
    groups.unshift({list:[tracked],x,y});
  }
  const badges=[];
  for (const {x,y,list} of groups) {
    const isTarget=list[0]===tracked;
    const angle=Math.atan2(y-50,x-50), r=clamp(Math.hypot(x-50,y-50),pitch,47-pitch*.43);
    let found=false;
    for (let k=0;k<16;k++) {
      const a=angle+Math.ceil(k/2)*(k%2?-1:1)*Math.PI/8;
      const u=50+Math.cos(a)*r,v=50+Math.sin(a)*r;
      if (spots.some(([l,t])=>Math.hypot(l-u,t-v)<pitch-.1)) continue;
      spots.push([u,v]);badges.push({u,v,list,isTarget});found=true;break;
    }
    if (!found) badges.find(b=>!b.isTarget)?.list.push(...list);
  }
  for (const {u,v,list,isTarget} of badges) {
    const tag=preview||editable?'span':'button';
    const action=tag==='button'?' data-act="hud-crowd:'+memberIds(list)+'" '+a11y('Show '+crowdLabel(list)+' on map'):'';
    const tone=list.some(hurt)?' needs-help':'';
    objects.push(`<${tag} class="mini-person ${isTarget?'mini-target':''}${tone}" style="left:${u}%;top:${v}%;--c:${list[0].color}"${action}>${isTarget?ico(otherLayer?'layers':'navigation',13):list.length>1?list.length:''}</${tag}>`);
  }
  for (const p of nearby) {
    const [x,y]=miniPoint(p);
    if (Math.hypot(x-50,y-50)>43||spots.some(([u,v])=>Math.hypot(x-u,y-v)<pitch)) continue;
    spots.push([x,y]);
    objects.push(`<i class="mini-object" style="left:${x}%;top:${y}%;--c:${color(p.category)}">${categoryIcon(p.category,14)}</i>`);
  }
  const route=S.tracked&&prefs.route&&S.tracked.layer===here.layer?routeLine(here,S.tracked,miniPoint):'';
  return `<div class="mini-map ${preview?'example':''}" style="opacity:${prefs.miniOpacity/100}">
    <div class="mini-dial">
      <div class="mini-land" style="--turn:${prefs.rotate?'-35':'0'}deg;transform:rotate(var(--turn))">
        <img src="${path}" style="width:${scale*100}%;height:${scale*100}%;left:${50-here.u*scale*100}%;top:${50-here.v*scale*100}%" alt="">
        <svg viewBox="0 0 100 100" class="mini-route" aria-hidden="true">${route}</svg>${objects.join('')}
        <div class="mini-cursor">${ico('navigation-2',20)}</div>
      </div>
      <div class="mini-ring"></div><b class="north">N</b>
    </div>
    ${!preview&&prefs.clock?`<div class="hud-clock">${ico(game==='g2'?'sun':'cloud-sun',17)} ${game==='g2'?'14:32':'09:18'}<span>·</span> Day ${game==='g2'?'12':'8'}</div>`:''}
  </div>`;
}
function incomingRequest() {
  S.inbox=options.sync && prefs.teleport?appFriends().filter(p=>!p.condition).slice(0,isLarge()?3:1):[];
  nextRequest();
}
function nextRequest() {
  const from=S.inbox.shift();
  if (!from) {S.incoming=null;return;}
  const auto=trust.has(from.id);
  const target=locationOf(from),save=S;
  const request=S.incoming={from,target,auto,start:Date.now()};
  S.seenIncoming=true;
  if (auto) {
    const interval=setInterval(()=>{
      if(save.incoming!==request) {clearInterval(interval);return;}
      const n=5-Math.floor((Date.now()-request.start)/1000);
      if (n<=0) {
        clearInterval(interval);
        if (S===save) respond('yes'); else save.incoming=null;
      } else if (S===save && $('#request-count')) $('#request-count').textContent=n+'s';
    },250);
  }
}
function incomingCard() {
  if (!S.incoming) return '';
  const {from,auto,start}=S.incoming;
  const n=Math.max(0,5-Math.floor((Date.now()-start)/1000));
  return `<aside class="incoming paper">
    ${avatar(from,'large')}
    <div class="request-content"><div class="caps flex">${ico('zap',14)} ${auto?'Auto-accept':'Teleport request'}${S.inbox.length?' · '+S.inbox.length+' more':''}</div>
      <h3>${auto?'Joining '+esc(from.name)+' in <span id="request-count">'+n+'s</span>':esc(from.name)+' wants you to join them'}</h3>
      <small>${worldName()} · ${away(from)}${from.layer===me().layer?' away':''}</small>
    </div>
    <div class="request-actions">
      ${b('respond:yes',keycap(prefs.accept)+(auto?'Go now':'Accept'),'','primary',a11y((auto?'Join ':'Accept request from ')+from.name))}
      ${b('respond:no',keycap(prefs.decline)+(auto?'Cancel':'Decline'),'','',a11y((auto?'Cancel teleport to ':'Decline request from ')+from.name))}
    </div>
  </aside>`;
}
function respond(answer) {
  const req=S.incoming;
  if (!req) return;
  nextRequest();
  if (answer==='yes') {
    moveSelf(req.target);refreshTravel();
    if (!S.incoming) toast('Joined '+req.from.name+' · '+prefs.back+' to return.','zap');
  } else {
    refreshTravel();
    if (!S.incoming) toast(req.auto?'Teleport cancelled.':'Request declined.','x');
  }
}
function hudCompass() {
  return `<div class="hud-compass">
    <div class="heading-ticks">${['NW','N','NE','E','SE'].map(dir=>'<span>'+dir+'</span>').join('')}</div>
    <div class="head-axis"></div>
    ${options.danger ? `<div class="danger-alert">${ico('triangle-alert',18)}<b>2 hostiles</b><span>·</span>${units(Math.min(options.radius,18))}</div>`:''}
  </div>`;
}
function waypoint() {
  const p=S.tracked;
  if (!p || !prefs.waypoint) return '';
  return `<button class="waypoint" data-act="waypoint" ${a11y('Show '+p.name+' on map')}>
    <span class="waypoint-icon">${pinShape(p,20)}</span>
    <span class="waypoint-label">${esc(p.name)} <b>${away(p)}</b></span>
  </button>`;
}
function hudBox(rect) {
  const {clientWidth:w,clientHeight:h}=$('#stage');
  const d=Math.round(clamp(h*.244,177,354)*rect.size);
  const bh=d+(prefs.clock?34:0);
  return {w:d,h:bh,x:clamp(rect.x*(w-d),0,w-d),y:clamp(rect.y*(h-bh),0,h-bh)};
}
function boxStyle(r) {return `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;}
function renderPlaying() {
  if (activeGame) {
    $('#stage').innerHTML=`<div class="extra-playing paper">${b('open-map','View map '+keycap('M'),'map','primary')}${b('launcher','Library','layout-grid','ghost')}</div>`;
    return;
  }
  const friend=sortedFriends().find(p=>!p.condition&&p!==S.tracked);
  const others=friends().filter(p=>p!==friend&&p!==S.tracked);
  const pingMark=S.ping && options.pings?`<div class="hud-ping">${ico('radio')} Ping · ${away(S.ping)}</div>`:'';
  const mini=hudBox(miniRects[game]);
  const playRight=prefs.mini && mini.x<240 && mini.y+mini.h>$('#stage').clientHeight-95;
  $('#stage').innerHTML=`
    ${prefs.mini?`<div class="hud-mini" style="${boxStyle(mini)}"><button class="open-mini" data-act="open-map" ${a11y('Open full map')}></button>${miniMap()}</div>`:''}
    ${hudCompass()}${waypoint()}${pingMark}
    ${options.danger?'<span class="threat west"></span><span class="threat east"></span>':''}
    ${options.friends && friend?`<div class="friend-tag">
      <button class="flex" data-act="hud-friend:${friend.id}" ${a11y('Show '+friend.name+' on map')}>${avatar(friend,'tiny')}${esc(friend.name)} <span>${away(friend)}</span></button>
      ${isLarge()&&others.length?b('hud-crowd:'+memberIds(others),'+'+others.length,'users','compact ghost',a11y('Show '+others.length+' other players')):''}</div>`:''}
    ${incomingCard()}
    <div class="play-tools map-bar paper ${playRight?'right-side':''}">
      ${b('open-map',keycap(prefs.mapKey)+' Map','','ghost')}
      <span class="divider"></span>${ib('layout','Edit layout','panels-top-left','ghost')}${ib('settings','Settings','settings','ghost')}
    </div>`;
}
function beginLayout() {
  editingKind='mini';draftMini={...miniRects[game]};
  draftMap=mapRect?{...mapRect}:{x:.02,y:.027,w:.96,h:.946};
}
function mapBounds() {
  const {clientWidth:w,clientHeight:h}=$('#stage');
  return {x:draftMap.x*w,y:draftMap.y*h,w:w*draftMap.w,h:h*draftMap.h};
}
function renderLayout() {
  const mini=editingKind==='mini';
  const rect=mini?hudBox(draftMini):mapBounds();
  const presets=[['nw','Top left'],['ne','Top right'],['sw','Bottom left'],['se','Bottom right']];
  $('#stage').innerHTML=`
    <div class="layout-grid"></div>
    <div id="layout-box" tabindex="0" aria-label="Drag to move. Arrow keys also move. Use plus and minus to resize." class="${mini?'layout-mini':'layout-full'}" style="${boxStyle(rect)}">
      ${mini?miniMap(false,true):`<div class="layout-map" style="background-image:url('${src(data.layers[S.layer])}');opacity:${prefs.opacity/100}">
        <div class="paper flex layout-name">${ico('map')} <b>${worldName()}</b></div></div>`}
      <div class="object-guide">${ico('move',22)}<span class="measure">${Math.round(rect.w)} × ${Math.round(rect.h)}</span></div>
      ${presets.map(([id,label])=>`<span data-handle="${id}" class="handle ${id}" title="Resize from ${label.toLowerCase()}"></span>`).join('')}
    </div>
    <div class="layout-hint paper">${ico('move',18)} Drag to move <span></span>${ico('scaling',18)} Pull a corner to resize</div>
    <div class="layout-controls paper">
      <div class="layout-first spread">
        <div class="map-bar">
           ${b('editing:full','Full map','map',mini?'ghost':'on',pressed(!mini))}
           ${b('editing:mini','Mini-map','picture-in-picture-2',mini?'on':'ghost',pressed(mini))}
        </div>
        <div class="flex">${b('reset-layout','Reset','rotate-ccw','ghost')}${b('discard-layout','Cancel','','outline')}${b('done-layout','Done','check','primary')}</div>
      </div>
      <div class="layout-second spread">
        <div class="flex">${mini?`<span class="muted">Snap to</span>${presets.map(([id,label])=>b('corner:'+id,'<span class="snap '+id+'"></span>','','snap-btn',a11y(label))).join('')}`:
          b('fill','Fill screen','maximize','compact')}</div>
        <div class="flex resize-controls"><span class="muted">Size</span>${ib('nudge:-1','Make smaller','minus','compact')}
          <output id="layout-percent">${Math.round((mini?draftMini.size:draftMap.w)*100)}%</output>${ib('nudge:1','Make larger','plus','compact')}</div>
      </div>
    </div>`;
}
function exitLayout(save) {
  if (save) {miniRects[game]={...draftMini};mapRect={...draftMap};}
  const prev=returnScene;
  setScene(layoutFrom);
  if (layoutFrom==='settings') returnScene=prev;
  if (save) toast('Layout saved.');
}
function layoutAction(act,arg) {
  switch(act) {
    case 'editing': editingKind=arg;break;
    case 'corner': draftMini.x=arg.endsWith('w')?.025:.975;draftMini.y=arg.startsWith('n')?.04:.96;break;
    case 'fill': draftMap={x:0,y:0,w:1,h:1};break;
    case 'reset-layout':
      if (editingKind==='mini') draftMini=initialMini();
      else draftMap={x:.02,y:.027,w:.96,h:.946};
      break;
    case 'nudge':
      if(editingKind==='mini') draftMini.size=clamp(draftMini.size+.1*Number(arg),.65,1.65);
      else {
        const factor=Number(arg)*.04;
        resizeMapRect(draftMap.x-factor/2,draftMap.y-factor/2,draftMap.w+factor,draftMap.h+factor);
      }
      break;
    case 'done-layout': return exitLayout(true);
    case 'discard-layout': return exitLayout(false);
  }
  renderLayout();
}
function resizeMapRect(x,y,w,h) {
  const stage=$('#stage');
  w=clamp(w,Math.min(1,1040/stage.clientWidth),1);
  h=clamp(h,Math.min(1,580/stage.clientHeight),1);
  draftMap={x:clamp(x,0,1-w),y:clamp(y,0,1-h),w,h};
}
function startLayoutDrag(e) {
  dragging={type:'layout',x:e.clientX,y:e.clientY,handle:e.target.dataset.handle,rect:editingKind==='mini'?hudBox(draftMini):mapBounds(),mini:{...draftMini},full:{...draftMap}};
  $('#layout-box').setPointerCapture(e.pointerId);
}
function dragLayout(e) {
  const {handle,rect,mini,full}=dragging;
  const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;
  const {clientWidth:w,clientHeight:h}=$('#stage');
  const west=handle?.includes('w'),north=handle?.includes('n');
  const isMini=editingKind==='mini';
  dragging.moved=true;
  if (isMini) {
    if (handle) {
      const delta=Math.abs(dx)>Math.abs(dy)?(west?-dx:dx):(north?-dy:dy);
      draftMini.size=clamp(mini.size*(1+delta/rect.w),.65,1.65);
    }
    const size=hudBox(draftMini);
    draftMini.x=clamp((rect.x+(handle?(west?rect.w-size.w:0):dx))/(w-size.w),0,1);
    draftMini.y=clamp((rect.y+(handle?(north?rect.h-size.h:0):dy))/(h-size.h),0,1);
  } else if (handle) {
    const newW=clamp(full.w+(west?-dx:dx)/w,Math.min(1,1040/w),west?full.w+full.x:1-full.x);
    const newH=clamp(full.h+(north?-dy:dy)/h,Math.min(1,580/h),north?full.h+full.y:1-full.y);
    resizeMapRect(full.x+(west?full.w-newW:0),full.y+(north?full.h-newH:0),newW,newH);
  } else resizeMapRect(full.x+dx/w,full.y+dy/h,full.w,full.h);
  const cur=isMini?hudBox(draftMini):mapBounds();
  $('#layout-box').style.cssText=boxStyle(cur);
  $('.measure').textContent=Math.round(cur.w)+' × '+Math.round(cur.h);
  $('#layout-percent').textContent=Math.round((isMini?draftMini.size:draftMap.w)*100)+'%';
}
function layoutKey(e) {
  const key=e.key.toLowerCase();
  if (['-','=','+'].includes(key)) return layoutAction('nudge',key==='-'?'-1':'1');
  if (!key.startsWith('arrow')) return;
  e.preventDefault();
  const x=((key==='arrowright')-(key==='arrowleft'))*.02, y=((key==='arrowdown')-(key==='arrowup'))*.02;
  if (editingKind==='mini') {
    draftMini.x=clamp(draftMini.x+x,0,1); draftMini.y=clamp(draftMini.y+y,0,1);
  } else resizeMapRect(draftMap.x+x,draftMap.y+y,draftMap.w,draftMap.h);
  renderLayout();
}
