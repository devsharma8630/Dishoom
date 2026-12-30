// Pure fight simulation: no React or three.js here
export const MOVES = {
  punch:{dur:.38,hit:.16,range:1.35,dmg:6,cost:8}, kick:{dur:1.1,hit:.6,range:1.55,dmg:11,cost:15},
  grab:{dur:.6,hit:.25,range:1.2,dmg:8,cost:16}, takedown:{dur:1.4,hit:.4,range:1.25,dmg:14,cost:26},
  special:{dur:1.4,hit:.25,until:1.15,range:1.6,dmg:24,cost:55},
  dodge:{dur:1,cost:14}, hit:{dur:.35}, down:{dur:1.8}, getup:{dur:1.4}
};
export const LEVELS = {Easy:{react:.55,aggr:.35,def:.15},Medium:{react:.3,aggr:.6,def:.4},Hard:{react:.15,aggr:.8,def:.7}};
const fighter = x => ({x,z:0,yaw:x<0?Math.PI/2:-Math.PI/2,hp:100,st:100,state:'idle',t:0,n:0,done:false,walk:0,inv:0});
export const newMatch = (opts) => ({...opts,round:1,wins:[0,0],downs:[0,0],result:null,stats:[{hits:0,thrown:0,dmg:0},{hits:0,thrown:0,dmg:0}],excite:.2,events:[],aiWait:0,aiInput:{},...newRound()});
const newRound = () => ({f:[fighter(-1.6),fighter(1.6)],time:60,phase:'count',ko:null,roundDowns:[0,0],pending:null,pt:3.8,winner:null});
const set = (a,state) => Object.assign(a,{state,t:0,done:false,landed:false,done2:false,thrown:false});

function ai(g,dt){
  const L=LEVELS[g.level], [o,me]=g.f, d=Math.hypot(o.x-me.x,o.z-me.z);
  g.aiWait-=dt; const i=g.aiInput; i.action=null;
  if(g.aiWait>0) return i;
  g.aiWait=L.react*(.7+Math.random()*.6); i.f=0;i.s=0;i.block=false;
  const threat=MOVES[o.state]?.dmg && d<1.8;
  if(threat && Math.random()<L.def) Math.random()<.5 ? i.block=true : i.action='dodge';
  else if(me.st<25) i.f=-1;
  else if(o.state==='down') { if(d>1.1) i.f=1; else i.action='grab'; }
  else if(d>1.35) { i.f=1; i.s=Math.random()<.3?(Math.random()<.5?1:-1):0; }
  else if(Math.random()<L.aggr){
    const r=Math.random();
    i.action = me.st>70&&r>.9?'special' : r<.5?'punch' : r<.75?'kick' : r<.87?'grab':'takedown';
    if(MOVES[i.action].range<d) i.action='punch';
  } else i.s=Math.random()<.5?1:-1;
  return i;
}

export function step(g,dt,inputs){
  g.excite=Math.max(.2,g.excite-dt*.25);
  if(g.phase==='over') return;
  g.shake=Math.max(0,(g.shake||0)-dt);
  if(g.stop>0){ g.stop-=dt; return; } // hit-stop
  if(g.phase==='down') return count(g,dt,inputs);
  if(g.phase!=='fight'){
    g.pt-=dt;
    g.f.forEach(a=>{a.t+=dt; if(a.state!=='down'&&a.t>1) a.state='idle';});
    if(g.pt>0) return;
    if(g.phase==='count'){ g.phase='fight'; g.events.push('whistle'); }
    else if(g.wins.some(w=>w===3)||g.round===5) g.phase='over';
    else { g.round++; Object.assign(g,newRound()); }
    return;
  }
  if(g.mode==='ai') inputs=[inputs[0],ai(g,dt)];
  g.time-=dt;
  g.next=(g.next??10)-dt; if(g.next<=0){ g.next=10; g.events.push('between'); }
  g.f.forEach((a,k)=>{
    const o=g.f[1-k], inp=inputs[k], dx=o.x-a.x, dz=o.z-a.z, d=Math.hypot(dx,dz)||.01;
    const power=.65+.35*a.st/100; a.t+=dt*(MOVES[a.state]?.dmg?power:1); a.inv-=dt; a.moving=false; a.st=Math.min(100,a.st+dt*(a.state==='block'?5:13)); 
    if(a.state!=='down') a.yaw=Math.atan2(dx,dz);
    const m=MOVES[a.state];
    if(m){
      if(a.state==='kick' && !a.back && a.t>.22 && a.t<.62 && d>1.05){ a.x+=dx/d*dt*3.5; a.z+=dz/d*dt*3.5; } // the leap
      if(a.thrown && a.t<.6){ a.x+=Math.sin(a.yaw)*dt*3.2; a.z+=Math.cos(a.yaw)*dt*3.2; } // carried over the thrower
      if(m.dmg && !a.done && a.t>=m.hit-.04){ const first=a.state==='special'?{dmg:6,range:1.5,as:'punch'}:m; const zone=contact(a,o,first); if(zone){ a.done=true; strike(g,k,first,zone); } else if(a.t>m.hit+.14) a.done=true; }
      if(a.state==='dodge' && a.t<.3){ a.x-=dx/d*dt*3; a.z-=dz/d*dt*3; }
      if(m.until && !a.done2 && a.t>=m.until-.04){ const elbow={...m,elbow:true}, zone=contact(a,o,elbow); if(zone){ a.done2=true; strike(g,k,elbow,zone); } else if(a.t>m.until+.14) a.done2=true; }
      if(a.t>=m.dur){ if(a.state==='down') set(a,'getup'); else { if(a.state==='getup') a.inv=.8; set(a,'idle'); } }
      return;
    }
    const act=inp.action;
    if(act && a.st>=MOVES[act].cost){
      
      set(a,act); a.back=inp.f<0; a.st-=MOVES[act].cost; a.n++;
      if(act!=='dodge'){ g.stats[k].thrown++; g.events.push('swing'); }
      return;
    }
    
    a.state=inp.block?'block':'idle';
    if(!inp.block && (inp.f||inp.s)){
      const v=2.1*power*dt/Math.hypot(inp.f||0,inp.s||0), fx=dx/d, fz=dz/d, p=a.walk, ox=a.x, oz=a.z;
      a.x+=(fx*(inp.f||0)-fz*(inp.s||0))*v; a.z+=(fz*(inp.f||0)+fx*(inp.s||0))*v;
      a.moving=true; a.walk=p+Math.hypot(a.x-ox,a.z-oz)*2.2*(inp.f<0?-1:1); // step cycle follows distance if(Math.floor(p)!==Math.floor(a.walk)) g.events.push('foot');
    }
  });
  if(g.pending!==null) return knockdown(g);
  // keep bodies apart and inside the ropes
  const [a,b]=g.f, dx=b.x-a.x, dz=b.z-a.z, d=Math.hypot(dx,dz)||.01, min=.9;
  if(d<min && !a.thrown && !b.thrown){ const p=(min-d)/2/d; a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p; }
  g.f.forEach(q=>{ q.x=Math.max(-3.5,Math.min(3.5,q.x)); q.z=Math.max(-3.5,Math.min(3.5,q.z)); });
  if(g.time<=0){
    g.winner = a.hp===b.hp?null : a.hp>b.hp?0:1;
    if(g.winner!==null) g.wins[g.winner]++;
    g.phase='roundEnd'; g.pt=3.5; g.excite=1; g.events.push('whistle');
    
  }
}

// a glove or foot must reach the head, chest or hips; figures without bones use distance
function contact(a,o,m){
  if(!a.tips||!o.zones||o.state==='down') return Math.hypot(o.x-a.x,o.z-a.z)<=m.range && 'body';
  for(const tip of a.tips[m.elbow?'elbow':a.state==='kick'?'foot':'hand']) for(const [p,r,name] of o.zones) if(Math.hypot(tip.x-p.x,tip.y-p.y,tip.z-p.z)<r) return name;
}

function strike(g,k,m,zone){
  const a=g.f[k], o=g.f[1-k], move=m.as||a.state;
  if(o.inv>0 || o.state==='dodge' || o.state==='getup') return;
  if(o.state==='down' && move!=='grab') return;
  const blocked=o.state==='block' && (move==='punch'||move==='kick'||move==='special');
  const dmg=(blocked?.2:1)*m.dmg*(.65+.35*a.st/100)*(zone==='head'?1.25:1);
  o.part=zone; g.stop=blocked?.03:dmg>10?.12:.07; g.shake=blocked?.05:dmg/80;
  const tip=a.tips?.[move==='kick'?'foot':'hand'][a.n%2?0:1]; g.burst={x:tip?.x??o.x,y:tip?.y??2,z:tip?.z??o.z,n:(g.burst?.n||0)+1};
  o.hp=Math.max(0,o.hp-dmg); g.stats[k].hits++; g.stats[k].dmg+=dmg;
  g.events.push(blocked?'block':move==='punch'?'punch':'heavy');
  g.excite=Math.min(1,g.excite+dmg/25);
  if(o.hp<=0||(!blocked&&dmg>=22)){ g.pending=1-k; return; } // counted knockdown
  if(blocked){ a.t-=.25; return; } // recoil opens a counter window
  if(move==='takedown'||move==='special'){ set(o,'down'); g.events.push(`down:${1-k}`); if(move==='takedown'){ a.landed=true; o.thrown=true; } }
  else if(o.state==='down') o.inv=2;
  else set(o,'hit');
}

// the referee's count: tap dodge to fill the get-up meter
function knockdown(g){
  const k=g.pending; g.pending=null; g.downs[k]++; g.roundDowns[k]++; set(g.f[k],'down');
  Object.assign(g,{phase:'down',excite:1,shake:.4,ko:{k,t:0,count:0,meter:0,luck:.8+Math.random()*.4,tko:g.roundDowns[k]>=3}});
  g.events.push(`down:${k}`,'crowd');
}
const finish=(g,winner,method)=>{ Object.assign(g,{phase:'over',result:{winner,method}}); g.events.push('crowdoff'); };
function count(g,dt,inputs){
  const c=g.ko, v=g.f[c.k], o=g.f[1-c.k], n=g.downs[c.k], slow=(c.t+=dt)<1.5?.35:1;
  v.t+=dt*slow; o.t+=dt*slow; o.moving=false;
  if(MOVES[o.state] && o.t>=MOVES[o.state].dur) set(o,'idle');
  const dx=o.x-v.x, dz=o.z-v.z, d=Math.hypot(dx,dz)||.01, edge=x=>Math.max(-3.5,Math.min(3.5,x));
  if(o.state==='idle' && d<2.6 && c.t>.8){ o.x=edge(o.x+dx/d*dt*1.2); o.z=edge(o.z+dz/d*dt*1.2); o.moving=true; o.walk+=dt*2.6; }
  if(c.tko){ if(c.t>2.5) finish(g,1-c.k,'TKO'); return; }
  if(c.t>.6){
    if(g.mode==='ai'&&c.k===1) c.meter+=dt*c.luck*Math.max(7,{Easy:16,Medium:21,Hard:28}[g.level]-4*(n-1)-g.stats[0].dmg/60);
    else { c.meter-=dt*(6+3*(n-1)); if(inputs[c.k]?.action==='dodge') c.meter+=Math.max(4,10-2*(n-1)); }
  }
  c.meter=Math.max(0,Math.min(100,c.meter));
  const num=Math.min(10,Math.floor(c.t-1.5)+1);
  if(c.t>=1.5 && num>c.count){ c.count=num; g.events.push(`count:${num}`); }
  if(c.meter>=100 && c.count>=2){ v.hp=Math.min(100,v.hp+Math.max(12,30-6*(n-1))); set(v,'getup'); g.phase='fight'; g.events.push('crowdoff'); }
  else if(c.t>=11.6) finish(g,1-c.k,'KO');
}