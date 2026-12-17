'use strict';
const memberIds=people=>people.map(p=>p.id).join(',');
const crowdLabel=list=>list.length===1?list[0].name:list.length+' people · '+list.slice(0,3).map(p=>p.name).join(', ')+(list.length>3?' and '+(list.length-3)+' more':'');
function inspectCrowd(ids) {
  const list=ids.split(',').map(player).filter(Boolean);
  if (!list.length) return;
  if (list.length===1) return showPerson(list[0].id);
  const dest=S.selected&&!S.selected.kind?S.selected:null;
  list.sort((a,b)=>Number(a.kind==='companion')-Number(b.kind==='companion') || byBlocked(a,b) || a.name.localeCompare(b.name));
  const layer=list.every(p=>p.layer===list[0].layer)?layerName(list[0].layer):'Multiple layers';
  showModal(list.length+' people · '+layer,
    `<p class="small">${dest?'Send to '+esc(dest.name):'Choose a name for details or tracking.'}</p>`+
    directory(list,p=>p.kind==='companion'?helperLine(p,dest):crewRow(p,dest,false),'Search this group'),'crowd');
}
// Cluster by projected distance, so zooming separates people but never splits coincident positions.
function addToGroup(groups,p,x,y,r) {
  const group=groups.find(g=>Math.hypot(g.x-x,g.y-y)<r);
  if (!group) {groups.push({x,y,list:[p]});return;}
  group.list.push(p);
  group.x+=(x-group.x)/group.list.length;
  group.y+=(y-group.y)/group.list.length;
}
function peopleMarkers(view,taken,reserve,exclusions) {
  const {w,h,point}=view, unit=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const left=$('#left'), right=$('#right');
  const x0=left.offsetLeft+left.offsetWidth+3.4*unit, x1=(right.hidden?w:right.offsetLeft)-3.4*unit;
  const y0=6.1*unit, y1=h-6.1*unit, midX=(x0+x1)/2, midY=(y0+y1)/2;
  const leaders=[], results=[], groups=[], edges=new Map(), anchors=[];
  const hit=(x,y,a,b)=>taken.some(([u,v,c,d])=>Math.abs(x-u)<a+c && Math.abs(y-v)<b+d);
  const block=(x,y,a,b)=>{taken.push([x,y,a,b]);reserve(x,y,a,b);};
  const fits=(x,y,a,b)=>x>a+4 && y>b+4 && x<w-a-4 && y<h-b-4 && !hit(x,y,a,b) &&
    !exclusions.some(([l,t,r,bottom])=>x>l-a-4&&x<r+a+4&&y>t-b-4&&y<bottom+b+4);
  for (const p of S.party) {
    const [u,v]=point(p), other=p.layer!==S.layer;
    const main=p===me() || same(p,S.tracked) || same(p,S.selected);
    const off=other || u<0 || v<0 || u>w || v>h || exclusions.some(([l,t,r,b])=>u>l-18&&u<r+18&&v>t-18&&v<b+18);
    if (main) {
      const layerX=p===me()?x0+3*unit:x1-3*unit;
      anchors.push({x:other?layerX:off?clamp(u,x0,x1):u,y:other?y0:off?clamp(v,y0,y1):v,list:[p],off,other,u,v});
    } else if (off) {
      const dx=(u-midX)/(x1-x0), dy=(v-midY)/(y1-y0);
      const dir=other?'layer':Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
      if (!edges.has(dir)) {
        const x=dir==='left'?x0:dir==='right'?x1:dir==='layer'?midX:clamp(u,x0,x1);
        const y=dir==='up'||other?y0:dir==='down'?y1:clamp(v,y0,y1);
        edges.set(dir,{x,y,list:[],off:true,dir,other});
      }
      edges.get(dir).list.push(p);
    } else addToGroup(groups,p,u,v,4.8*unit);
  }
  const order=[...anchors,...edges.values(),...groups.sort((a,b)=>b.list.length-a.list.length)];
  const occupied=[];
  for (const item of order) {
    const {list,x,y,off,dir}=item;
    const p=list[0], edge=!!dir;
    const a=(edge?(dir==='layer'?3.85:2.5):list.length>1?2.64:1.63)*unit, b=1.67*unit;
    let found;
    for (let ring=0;ring<=7 && !found;ring++) {
      const steps=Math.max(1,8*ring);
      for (let j=0;j<steps;j++) {
        const angle=(j/steps)*Math.PI*2+Math.PI*.5;
        const u=x+Math.cos(angle)*unit*ring*1.36,v=y+Math.sin(angle)*unit*ring*1.36;
        if (fits(u,v,a,b)) {found=[u,v];break;}
      }
    }
    if (!found) {
      // In a very small free area, merge into the nearest existing group instead of dropping a name.
      const closest=occupied.filter(m=>!m.main).sort((a,b)=>Math.hypot(x-a.u,y-a.v)-Math.hypot(x-b.u,y-b.v))[0];
      if (closest) {closest.list.push(...list);continue;}
      found=[clamp(x,x0,x1),clamp(y,y0,y1)];
    }
    const [u,v]=found;
    block(u,v,a,b);
    if (!off && Math.hypot(u-x,v-y)>unit*2.2) {
      leaders.push(`<span class="leader" style="left:${x}px;top:${y}px;width:${Math.hypot(u-x,v-y)}px;transform:rotate(${Math.atan2(v-y,u-x)}rad)"></span>`);
    }
    occupied.push({item,list,u,v,main:anchors.includes(item)});
  }
  for (const {item,list,u,v,main} of occupied) {
    const {dir,other,off}=item, p=list[0], mine=p===me(), tracked=same(p,S.tracked);
    const help=list.some(hurt);
    if (dir || list.length>1) {
      const label=dir==='layer'?layerName(p.layer)+' · ':dir?'Off screen · ':'';
      const name=label+crowdLabel(list);
      const icon=dir==='layer'?ico('layers',15)+layerName(p.layer):dir?ico('arrow-'+dir,17):
        `<span class="cluster-faces">${list.slice(0,2).map(p=>avatar(p,'tiny')).join('')}</span>`;
      results.push(markerButton({name},u,v,icon+`<b>${list.length}</b>`+(help?ico('heart-pulse',14):''),
        'crowd '+(dir?'edge':'')+(help?' needs-help':''),'crowd:'+memberIds(list)));
      continue;
    }
    const name=mine?'You':p.name;
    let label=other?name+' · '+layerName(p.layer):name;
    const hw=Math.min(5.4,1+label.length*.29)*unit;
    const side=2.83*unit;
    let tag='';
    if (fits(u,v+side,hw,1.04*unit)) {
      block(u,v+side,hw,1.04*unit);
      tag=`<b class="player-tag">${esc(label)}</b>`;
    } else if (fits(u,v-side,hw,1.04*unit)) {
      block(u,v-side,hw,1.04*unit);
      tag=`<b class="player-tag above">${esc(label)}</b>`;
    }
    const direction=off && main && !other?`<i class="edge-direction" style="--bearing:${Math.atan2(item.v-v,item.u-u)}rad">${ico('arrow-right',15)}</i>`:'';
    const icon=mine?`${!off?'<span class="fan"></span>':''}<span class="me-arrow">${ico('navigation-2',24)}</span>`:avatar(p);
    const corners=tracked||same(p,S.selected)?'<span class="corners"></span>':'';
    results.push(markerButton({name:mine?'Center on me':p.name+' details'},u,v,icon+tag+corners+direction,
      'person '+(mine?'mine ':'')+(tracked?'target-person ':'')+(help?'needs-help':''),mine?'me':'person:'+p.id));
  }
  return leaders.concat(results);
}
