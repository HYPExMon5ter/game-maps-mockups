'use strict';
let wallpaper='';
function renderHome() {
  const active=gameList.find(g=>g.id===running);
  const other=gameList.filter(g=>g!==active);
  wallpaper ||= backdropLines();
  const party=active.kit?createParty(active.kit,peopleCount).filter(p=>p.kind!=='companion'):[];
  const helpers=peopleCount-party.length;
  const people=party.slice(0,4).map(p=>avatar(p,'tiny')).join('')+(party.length>4?`<b class="stack-more">+${party.length-4}</b>`:'');
  const world=active.kit ? games[active.kit].worlds[0]:'Current world';
  $('#stage').innerHTML=wallpaper+(minimised?`
    <div class="tray paper">${b('tray','<img alt="" src="../kit/logo.svg">Game Maps','','ghost big')}<div class="small">Running in the tray</div></div>`:`
    <section class="home-shell paper">
      <div class="home-title spread">
        <div class="logo"><img src="../kit/logo.svg" alt="">Game Maps</div>
        <div class="flex">${b('settings','Settings','settings','ghost')}
          <span class="divider"></span>${ib('tray','Minimize','minus','ghost')}${ib('tray','Close to tray','x','ghost')}</div>
      </div>
      <div class="hero" style="--hero:url('${art(active.id)}')">
        <div class="connection flex">${liveDot} Running · Connected</div>
        <h1>${active.name}</h1>
        <div class="session flex"><span>${esc(world)}</span>${party.length>1?`<span class="divider"></span><div class="avatar-stack">${people}</div><span>${party.length} players${helpers?' · '+helpers+' companion'+(helpers>1?'s':''):''}</span>`:''}</div>
        <div class="hero-actions flex">
          ${b('open:'+active.id,'Open map '+keycap(prefs.mapKey),'map','primary big',a11y('Open '+active.name+' map'))}
          ${b('launch:'+active.id,'Return to game','gamepad-2','big dark-cta')}
        </div>
      </div>
      <div class="library-title spread"><div class="flex"><h2>Library</h2><span class="count">${other.length}</span></div>
        <span class="small flex">${ico('map',15)} ${gameList.filter(g=>!g.missing).length} of 7 maps ready</span>
      </div>
      <div class="library scroll">${other.map(gameRow).join('')}</div>
    </section>`);
}
function gameRow(g) {
  const icon=g.missing?'download':'refresh-cw';
  const text=g.missing?'Download map':'Update map';
  const status=g.loading?`<span class="download-bar"><span class="small" data-download="${g.id}">${g.loading}%</span><span class="bar"><i style="width:${g.loading}%"></i></span></span>`:
    g.missing||g.update?b('install:'+g.id,text,icon,'compact '+(g.missing?'outline':'update'),a11y(text+' for '+g.name+' · '+g.size+' MB')):
    `<span class="ready small">${ico('check',15)} Map ready</span>`;
  return `<div class="game-line">
    <button class="game-entry" data-act="open:${g.id}" ${a11y('View '+g.name)}>
      <img src="${art(g.id)}" alt=""><strong>${g.name}</strong>
    </button>
    <div class="installed">${status}</div>
    ${b('open:'+g.id,'Open map','map','outline',a11y('Open '+g.name+' map')+(g.loading?' disabled':''))}
    ${b('launch:'+g.id,'Play','play','play-game',a11y('Play '+g.name))}
  </div>`;
}
function install(g,openAfter=false) {
  if (g.loading) return;
  g.loading=1;
  if (scene==='launcher') renderHome();
  const interval=setInterval(()=>{
    g.loading=Math.min(100,g.loading+11);
    const pct=$('[data-download="'+g.id+'"]');
    if (pct) {
      pct.textContent=g.loading+'%';
      $('.bar i',pct.parentNode).style.width=g.loading+'%';
    }
    if (g.loading===100) {
      clearInterval(interval);
      g.missing=false;g.update=false;g.loading=0;
      if (scene==='launcher') {
        if (openAfter && !minimised) homeAction('open',g.id);
        else {renderHome();toast(g.name+' map ready.','check');}
      }
    }
  },180);
}
function homeAction(act,id) {
  if (act==='tray') {minimised=!minimised;return renderHome();}
  if (act==='extra-zoom') {otherCam.z=clamp(otherCam.z*(id==='1'?1.35:.741),.55,5);return extraTransform();}
  if (act==='extra-fit') {otherCam={x:0,y:0,z:1};return extraTransform();}
  const g=gameList.find(g=>g.id===id);
  if (!g) return;
  if (act==='install') return install(g);
  if (act==='open' && g.missing) return install(g,true);
  if (act==='launch') {
    running=g.id;g.missing=false;
    if (g.kit) useGame(g.kit);
    else activeGame=g.id;
    setScene('playing');
    return;
  }
  if (act==='open') {
    if (g.kit) {useGame(g.kit);S.selected=null;S.showSearch=false;S.query='';}
    else activeGame=g.id;
    setScene('map');
  }
}
// Five library-only games have a saved cartographic overview in the repository.
const overview = {
  sunkenland:[1100,461,146,31,1080,445,'#0b3544'],
  valheim:[1500,628,222,49,1485,585,'#081628'],
  'stranded-deep':[1800,753,253,49,1791,696,'#0b2e4f'],
  enshrouded:[1500,795,299,70,1458,742,'#1f1926'],
  'subnautica-2':[1728,1080,490,222,1500,918,'#080c20']
};
let otherCam={x:0,y:0,z:1};
function renderExtra() {
  const g=gameList.find(g=>g.id===activeGame);
  const [w,h,l,t,r,bottom,bg]=overview[g.id];
  const cw=r-l,ch=bottom-t;
  otherCam={x:0,y:0,z:1};
  $('#stage').innerHTML=`<div class="map-window other-map" style="background:${bg}">
    <div id="preview-world"><div id="preview-crop" style="aspect-ratio:${cw}/${ch}">
      <img draggable="false" alt="${g.name} saved map" style="width:${w/cw*100}%;left:-${l/cw*100}%;top:-${t/ch*100}%" src="overviews/${g.id}.png">
    </div></div>
    <div class="map-bar paper extra-name">${ib('launcher','Back to library','arrow-left','ghost')}<h3>${g.name}</h3>
    <span class="divider"></span><div class="small">Saved map preview</div></div>
    <div class="map-bar paper extra-back">${b('launch:'+g.id,running===g.id?'Return to game':'Play','play','primary')}${ib('launcher','Close map','x','ghost')}</div>
    <div class="zoom-stack">${ib('extra-fit','Fit map','maximize','paper')}<div class="paper">${ib('extra-zoom:1','Zoom in','plus','ghost')}${ib('extra-zoom:-1','Zoom out','minus','ghost')}</div></div>
    </div>`;
  extraTransform();
}
function extraTransform() {
  const el=$('#preview-crop');
  if (!el) return;
  const [, ,l,t,r,bottom]=overview[activeGame];
  el.style.width=Math.min(el.parentNode.clientWidth,el.parentNode.clientHeight*(r-l)/(bottom-t))+'px';
  el.style.transform=`translate(${otherCam.x}px,${otherCam.y}px) scale(${otherCam.z})`;
}
function startExtraDrag(e) {
  dragging={type:'extra',x:e.clientX,y:e.clientY,last:{...otherCam}};
  e.target.setPointerCapture(e.pointerId);
}
function dragExtra(e) {
  otherCam.x=dragging.last.x+e.clientX-dragging.x;
  otherCam.y=dragging.last.y+e.clientY-dragging.y;
  extraTransform();
}
