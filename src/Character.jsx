import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MOVES } from './game';
import Rigged from './Rigged';

// Cuts the face out of the reference photo, with soft oval edges
function useFace({image,crop}){
  const [tex,setTex]=useState(null);
  useEffect(()=>{ setTex(null); if(!image) return; let live=true; const im=new Image();
    im.onload=()=>{ if(!live) return; const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'), s=crop.s*im.height;
      g.drawImage(im,crop.x*im.width-s/2,crop.y*im.height-s/2,s,s,0,0,512,512);
      g.globalCompositeOperation='destination-in'; g.translate(256,256); g.scale(.85,1);
      const r=g.createRadialGradient(0,0,190,0,0,256); r.addColorStop(0,'#000'); r.addColorStop(1,'transparent'); g.fillStyle=r; g.fillRect(-320,-256,640,512);
      const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; setTex(t); };
    im.src=image; return ()=>{live=false}; },[image,crop.x,crop.y,crop.s]);
  return tex;
}

const TORSO=[[0,.04],[.17,.05],[.158,.18],[.205,.38],[.235,.52],[.19,.61],[.08,.66],[0,.66]].map(p=>new THREE.Vector2(...p));
const M=({c})=><meshStandardMaterial color={c} roughness={.7}/>;
function useText(draw,w,h,key){ return useMemo(()=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;},[key]); }
const Ball=({p,r,s,c})=><mesh position={p} scale={s} castShadow><sphereGeometry args={[r,20,16]}/><M c={c}/></mesh>;
const Cap=({r,l,c,y})=><mesh position-y={y} castShadow><capsuleGeometry args={[r,l,6,12]}/><M c={c}/></mesh>;

function Body({look,drive}){
  const j=useRef({}), ref=k=>o=>{j.current[k]=o}, face=useFace(look);
  const {skin,hair,top,bottom,wide,glove,trunks,cap,trim='#111',boots,beard,hairStyle='short',stripes,bowtie,name}=look;
  const band=useText(g=>{g.fillStyle=trim;g.fillRect(0,0,256,64);g.fillStyle=bottom;g.font='900 44px Impact';g.textAlign='center';g.fillText(trunks?name.toUpperCase():'',128,49,240);},256,64,name+trim+bottom+trunks);
  const striped=useText(g=>{for(let i=0;i<24;i++){g.fillStyle=i%2?'#111':'#f5f5f5';g.fillRect(i*16,0,16,64);}},384,64,'s');
  useFrame(({clock},dt)=>{
    const d=drive(clock.elapsedTime), r=j.current; r.head.visible=!d.a?.noHead; const e=1-Math.exp(-dt*22), l=(o,k,v)=>{o[k]+=(v-o[k])*e};
    for(const k of ['sL','sR','eL','eR','hL','hR','kL','kR']) l(r[k].rotation,'x',d.q[k]);
    l(r.sL.rotation,'z',d.q.zL||0); l(r.sR.rotation,'z',d.q.zR||0);
    l(r.torso.rotation,'x',d.q.lean); r.torso.rotation.y=d.q.twist;
    r.body.rotation.x-=Math.round((r.body.rotation.x-d.q.tilt)/6.283)*6.283; l(r.body.rotation,'x',d.q.tilt); l(r.body.rotation,'z',d.q.roll||0); l(r.body.position,'y',1+d.q.y);
    r.root.scale.y=look.tall||1; r.root.position.set(d.x,.5,d.z); r.root.rotation.y=d.yaw+(d.q.spin||0);
  });
  return <group ref={ref('root')}><group ref={ref('body')} position-y={1}>
    <mesh scale={[wide,1,.8]}><cylinderGeometry args={[.21,.22,.28,16]}/><M c={bottom}/></mesh>
    <group ref={ref('torso')}>
      <mesh scale={[1.35*wide,1,.82*wide]} castShadow><latheGeometry args={[TORSO,24]}/>{stripes?<meshStandardMaterial map={striped}/>:<M c={top}/>}</mesh>
      {trunks&&<>{[-1,1].map(x=><Ball key={x} p={[x*.095*wide,.47,.125*wide]} r={.105} s={[1.15*wide,.72,.45]} c={skin}/>)}
        {[0,1,2,3,4,5].map(i=><Ball key={i} p={[(i%2?.045:-.045),.14+Math.floor(i/2)*.085,.13*wide]} r={.043} s={[1,.9,.45]} c={skin}/>)}</>}
      {bowtie&&[-1,1].map(x=><mesh key={x} position={[x*.045,.64,.14]} rotation-z={x*Math.PI/2}><coneGeometry args={[.035,.08,4]}/><M c="#0a0a0a"/></mesh>)}
      {trunks&&<mesh position={[0,.05,.185*wide]}><planeGeometry args={[.3*wide,.085]}/><meshStandardMaterial map={band}/></mesh>}
      <mesh position-y={.02} scale={[wide,1,.8]}><cylinderGeometry args={[.228,.228,.07,24]}/><M c={trim}/></mesh>
      <Cap r={.075} l={.1} c={skin} y={.68}/>
      <group ref={ref('head')} position-y={.9} scale={[1,1.18,1]}>
        <mesh castShadow><sphereGeometry args={[.18,32,24]}/><M c={skin}/></mesh>
        {[-1,1].map(x=><mesh key={x} position={[x*.178,0,0]} scale={[.45,1,.8]}><sphereGeometry args={[.045,12,8]}/><M c={skin}/></mesh>)}
        {!face&&<>{[-1,1].map(x=><mesh key={x} position={[x*.062,.025,.168]}><sphereGeometry args={[.018,8,8]}/><M c="#1b120e"/></mesh>)}
          <mesh position={[0,-.02,.182]}><coneGeometry args={[.028,.08,8]}/><M c={skin}/></mesh><mesh position={[0,-.085,.16]}><boxGeometry args={[.07,.012,.02]}/><M c="#7a3b33"/></mesh></>}
        {face&&<mesh><sphereGeometry args={[.183,32,32,Math.PI/2-1.15,2.3,.5,2.1]}/><meshStandardMaterial map={face} transparent roughness={.8}/></mesh>}
        {hairStyle!=='bald'&&<mesh scale={hairStyle==='shaved'?.965:1}><sphereGeometry args={[.19,32,12,0,Math.PI*2,0,.8]}/><M c={hair}/></mesh>}
        {hairStyle==='flat'&&<mesh position-y={.165}><cylinderGeometry args={[.13,.155,.08,24]}/><M c={hair}/></mesh>}
        {!face&&[-1,1].map(x=><mesh key={x} position={[x*.064,.062,.17]} rotation-z={-x*.12}><boxGeometry args={[.062,.014,.02]}/><M c={hair}/></mesh>)}
        {!face&&beard==='full'&&<mesh><sphereGeometry args={[.186,32,12,Math.PI/2-1.1,2.2,2.02,.8]}/><M c={hair}/></mesh>}
        {!face&&beard==='stubble'&&<mesh><sphereGeometry args={[.182,32,12,Math.PI/2-1,2,2.05,.7]}/><meshStandardMaterial color={hair} transparent opacity={.4}/></mesh>}
        {!face&&(beard==='mustache'||beard==='full')&&<mesh position={[0,-.062,.172]} rotation-z={Math.PI/2}><capsuleGeometry args={[.012,.07,4,8]}/><M c={hair}/></mesh>}
        <mesh><sphereGeometry args={[.188,32,16,Math.PI/2+1.15,Math.PI*2-2.3,.6,1.4]}/><M c={hair}/></mesh>
        {cap&&<mesh position-y={.17}><cylinderGeometry args={[.11,.19,.12,4]}/><M c="#f7f5ec"/></mesh>}
      </group>
      {[['L',1],['R',-1]].map(([n,x])=><group key={n} ref={ref('s'+n)} position={[x*.33*wide,.54,0]}>
        <mesh scale={[1,.9,1]} castShadow><sphereGeometry args={[.112,16,12]}/><M c={top}/></mesh><Cap r={.085} l={.22} c={top} y={-.16}/>{trunks&&<Ball p={[0,-.14,.025]} r={.088} s={[1,1.4,1]} c={skin}/>}
        <group ref={ref('e'+n)} position-y={-.34}><Cap r={.063} l={.2} c={skin} y={-.14}/>
          <group position-y={-.33}>{glove?<><mesh scale={[1,1.15,1.1]} castShadow><sphereGeometry args={[.105,20,16]}/><meshStandardMaterial color={glove} roughness={.28}/></mesh><mesh position-y={.09}><cylinderGeometry args={[.07,.07,.07,16]}/><M c="#eee"/></mesh></>
            :<RoundedBox args={[.09,.13,.07]} radius={.03}><M c={skin}/></RoundedBox>}
            <mesh position={[-x*.06,.01,.04]} rotation-z={-x*.6}><capsuleGeometry args={[.028,.05,4,8]}/><M c={glove||skin}/></mesh></group></group>
      </group>)}
    </group>
    {[['L',1],['R',-1]].map(([n,x])=><group key={n} ref={ref('h'+n)} position={[x*.14*wide,-.08,0]}>
      <Cap r={.105} l={.24} c={trunks?skin:bottom} y={-.2}/>{trunks&&<mesh position-y={-.15} castShadow><cylinderGeometry args={[.128*wide,.15*wide,.36,20,1,true]}/><meshStandardMaterial color={bottom} roughness={.35} side={THREE.DoubleSide}/></mesh>}
      <group ref={ref('k'+n)} position-y={-.45}><Cap r={.085} l={.28} c={trunks?skin:bottom} y={-.2}/>
        {trunks&&<Ball p={[0,-.14,-.025]} r={.088} s={[1,1.5,1]} c={skin}/>}<mesh position-y={-.33}><cylinderGeometry args={[.088,.092,.22,16]}/><M c={boots||"#1c1c22"}/></mesh>{[-.27,-.31,-.35].map(y=><mesh key={y} position={[0,y,.092]}><boxGeometry args={[.07,.008,.008]}/><M c="#ddd"/></mesh>)}<RoundedBox args={[.15,.1,.3]} radius={.045} position={[0,-.43,.06]} castShadow><M c={boots||"#17130f"}/></RoundedBox></group>
    </group>)}
  </group></group>;
}

// Imported GLB: clips are matched to game states by name
function Glb({url,drive}){
  const {scene,animations}=useGLTF(url), root=useRef(), now=useRef();
  const model=useMemo(()=>{const m=clone(scene), box=new THREE.Box3().setFromObject(m), k=1.95/(box.max.y-box.min.y||1); m.scale.multiplyScalar(k); m.position.y=-box.min.y*k; return m;},[scene]);
  const {actions,names}=useAnimations(animations,root);
  useFrame(({clock})=>{const d=drive(clock.elapsedTime); root.current.position.set(d.x,.5,d.z); root.current.rotation.y=d.yaw;
    const find=s=>names.find(n=>n.toLowerCase().includes(s)), name=find(d.state)||find('idle')||names[0];
    if(name&&name!==now.current){ actions[now.current]?.fadeOut(.15); const a=actions[name].reset().fadeIn(.15); const once=MOVES[d.state]&&d.state!=='down';
      a.setLoop(once||d.state==='down'?THREE.LoopOnce:THREE.LoopRepeat); a.clampWhenFinished=true; if(MOVES[d.state]) a.setDuration(MOVES[d.state].dur); a.play(); now.current=name; }
  });
  return <group ref={root}><primitive object={model}/></group>;
}
class Safe extends Component{ state={bad:false}; static getDerivedStateFromError(){return {bad:true}} render(){return this.state.bad?this.props.fallback:this.props.children} }
function Model({look,drive}){
  const url=useMemo(()=>look.glb&&URL.createObjectURL(look.glb),[look.glb]), body=<Body look={look} drive={drive}/>;
  if(!url&&!look.image&&/^[bg]\d$/.test(look.id)) return <Safe fallback={body}><Suspense fallback={body}><Rigged look={look} drive={drive}/></Suspense></Safe>;
  return url?<Safe key={url} fallback={body}><Suspense fallback={body}><Glb url={url} drive={drive}/></Suspense></Safe>:body;
}

// keyframes traced from the reference recordings
const keys=(q,f,T,K)=>{let i=1; while(i<T.length-1&&f>T[i]) i++; const u=Math.max(0,Math.min(1,(f-T[i-1])/(T[i]-T[i-1])));
  for(const n in K){const v=K[n][i-1]+(K[n][i]-K[n][i-1])*u; for(const k of n.split(' ')) q[k]=v;}};
const KICK={spin:[0,-1.2,-4.71,-5,-6.283],roll:[0,0,-1.1,-.8,0],y:[0,-.2,-.15,-.15,0],
  hR:[.2,.3,0,0,.2],zhR:[0,0,-.95,-.7,0],kR:[.3,.8,.05,.4,.3],hL:[-.25,-.5,-.1,-.2,-.25],zhL:[0,0,1,.75,0],kL:[.3,.9,.25,.4,.3],
  sL:[-.7,-2.2,0,-.5,-.7],zL:[0,.4,.9,.6,0],eL:[-1.8,-.4,0,-1,-1.8],sR:[-.5,-2.2,-2.4,-1.2,-.5],zR:[0,-.4,-.6,-.4,0],eR:[-2,-.4,-.3,-1,-2]};
const THROW={zL:[0,-.28,-.28,0,0,0],zR:[0,.28,.28,0,0,0],'sL sR':[-.7,-1.6,-1.6,-2.4,-1.6,-.7],'eL eR':[-1.8,-.5,-.9,-.3,-.8,-1.8],lean:[.12,.35,.5,0,.1,.12],tilt:[0,0,-.3,-1.5,-1.3,0],
  y:[0,-.05,-.45,-.78,-.7,0],'hL hR':[-.25,-.4,-1.1,-2,-1.2,-.25],'kL kR':[.3,.5,1.5,.8,1.4,.3]};
const FLY={y:[0,-.25,.45,.65,.35,-.2,0],tilt:[0,0,-.3,-.7,-.4,0,0],lean:[.12,.35,0,-.1,0,.3,.12],
  hR:[.2,-.7,-1.2,-1.35,-.9,-.5,.2],kR:[.3,1.2,1.4,0,.3,.9,.3],hL:[-.25,-.7,-.8,-.2,-.4,-.6,-.25],kL:[.3,1.2,1.4,1.6,1,1,.3],
  zL:[0,0,.6,.9,.7,0,0],zR:[0,0,-.6,-.9,-.7,0,0],'sL sR':[-.7,.2,-1.2,-.4,-.6,-.7,-.7],'eL eR':[-1.8,-1.5,-1,-.5,-.9,-1.8,-1.8]};
const RISE={tilt:[-1.5,-.5,-.2,1.1,0,0],roll:[0,0,.8,0,0,0],y:[-.8,-.7,-.72,-.5,-.2,0],lean:[0,.3,.1,.3,.6,.12],
  'hL hR':[0,-1.5,-1.2,-1,-.6,-.25],'kL kR':[.1,1.8,1.5,1.8,.9,.3],zhL:[.4,.3,0,0,0,0],zhR:[-.4,-.3,0,0,0,0],
  zL:[.9,.2,.8,0,0,0],zR:[-.9,-.2,0,0,0,0],'sL sR':[-.2,-.3,-.6,-1.4,-.8,-.7],'eL eR':[-.3,-.6,-1,-.2,-1.2,-1.8]};
const DIVE={tilt:[0,0,1.35,.3,0],roll:[0,1.2,0,0,0],y:[0,-.75,-.7,-.35,0],lean:[.12,.2,0,.8,.12],
  'hL hR':[-.25,-.9,0,-.9,-.25],'kL kR':[.3,1.4,.1,1.5,.3],zhL:[0,0,.4,0,0],zhR:[0,0,-.4,0,0],
  'sL sR':[-.7,-.9,-1.5,-1.2,-.7],'eL eR':[-1.8,-.8,-.3,-.3,-1.8]};
const base=t=>({sL:-.7,sR:-.5,eL:-1.8,eR:-2,hL:-.25,hR:.2,kL:.3,kR:.3,lean:.12,tilt:0,zL:0,zR:0,zhL:0,zhR:0,roll:0,spin:0,y:Math.sin(t*3)*.02,twist:0});

export function Fighter({game,index,look,preview}){
  const drive=T=>{
    const a=game.current.f[index], s=a.state, m=MOVES[s], p=m?Math.sin(Math.PI*Math.min(1,a.t/m.dur)):0, q=base(T+index);
    if(preview) return {q:{...q,sL:.05,sR:.05,eL:-.2,eR:-.2,hL:0,hR:0,kL:0,kR:0,lean:0,zL:.13,zR:-.13},x:preview.x,z:0,yaw:0,state:'idle'};
    const walking=a.moving; if(walking){const w=Math.sin(a.walk*Math.PI)*.28; q.hL+=w; q.hR-=w; q.kL+=Math.max(0,-w); q.kR+=Math.max(0,w);}
    let lunge=0;
    const side=a.n%2?'L':'R';
    if(s==='punch'){ const v=a.n%3; lunge=(v===1?.25:.4)*p;
      if(v===1){ q.sL=-.7-1.15*p; q.eL=-1.8+1.8*p; q.twist=-.45*p; q.lean+=.2*p; } // jab
      else if(v===2){ q.sR=-.5-1.3*p; q.eR=-2+1.5*p; q.zR=-.4*p; q.wR=.6*p; q.twist=.7*p; q.lean+=.15*p; } // hook
      else { q.sL=-.2-1.6*p; q.eL=-1.9+1.1*p; q.twist=-.4*p; q.lean+=.25-.3*p; q.kL+=.4*p; q.kR+=.4*p; } } // uppercut
    if(s==='kick') a.back?keys(q,a.t/m.dur,[0,.25,.55,.72,1],KICK):keys(q,a.t/m.dur,[0,.2,.4,.55,.7,.85,1],FLY);
    if(s==='block'){ q.sL=q.sR=-1.3; q.eL=q.eR=-2.2; q.lean=.25; }
    if(s==='takedown'&&(a.landed||a.t<m.hit)) { keys(q,a.t/m.dur,[0,.28,.45,.65,.8,1],THROW); lunge=.25*Math.max(0,Math.min(1,a.t/m.hit,(m.hit+.4-a.t)/.3)); }
    else if(s==='grab'||s==='takedown'){ const t=s==='takedown'; q.zL=-.28*p; q.zR=.28*p; lunge=.22*p; q.sL=q.sR=-.7-.8*p; q.eL=q.eR=-.6; q.lean=.12+(t?.9:.4)*p; q.y-=t?.35*p:0; q.kL=q.kR=.3+p*.8; }
    if(s==='special'){ lunge=Math.min(1,a.t/.25,(m.dur-a.t)/.2)*(.25+.35*Math.max(0,Math.min(1,(a.t-.5)/.5))); q.sR=-.5-1.2*p; q.eR=-2+1.9*p; q.twist=.9*p; q.lean+=.3*p; }
    if(s==='dodge') keys(q,a.t/m.dur,[0,.25,.5,.75,1],DIVE);
    if(s==='hit'){ if(a.part==='head'){ q.lean=-.55*p; q.sL=q.sR=-.2; } else { q.lean=.7*p; q.kL=q.kR=.3+.5*p; q.eL=q.eR=-1.2; } }
    if(s==='down'&&a.thrown&&a.t<.6){ const k=a.t/.6; q.tilt=4.78*k; q.y=Math.sin(Math.PI*k)*.9-.8*k; q.hL=q.hR=-1; q.kL=q.kR=1; }
    else if(s==='getup') keys(q,a.t/m.dur,[0,.2,.4,.6,.8,1],RISE);
    else if(s==='down'){ const k=s==='down'?Math.min(1,a.t*3):1-a.t/m.dur; q.tilt=-1.5*k; q.y=-.8*k; q.sL=q.sR=-.2; q.eL=q.eR=-.4; }
    const g=game.current, taunt=g.phase==='count'||(g.phase==='roundEnd'&&g.winner===index);
    return {q,taunt,a,x:a.x+Math.sin(a.yaw)*lunge,z:a.z+Math.cos(a.yaw)*lunge,yaw:a.yaw,state:s==='idle'&&walking?'walk':s};
  };
  return <Model look={look} drive={drive}/>;
}

export function Referee({game,look,preview}){
  const pos=useRef({x:0,z:-2.5,t:0});
  const drive=T=>{
    const g=game.current,[a,b]=g.f, p=pos.current, dt=Math.min(.05,T-p.t); p.t=T;
    const q={...base(T),sL:0,sR:0,eL:-.1,eR:-.1,hL:0,hR:0,kL:0,kR:0,lean:0};
    if(preview) return {q,x:preview.x,z:-1.4,yaw:0,state:'idle'};
    g.refPos=p; if(g.eye){ const ex=p.x-g.eye.x, ez=p.z-g.eye.z, el=Math.hypot(ex,ez); if(el>0&&el<1){ p.x+=ex/el*(1-el); p.z+=ez/el*(1-el); } } // keep clear of the camera
    const down=g.phase==='down'&&g.f[g.ko.k], mx=down?down.x:(a.x+b.x)/2, mz=down?down.z:(a.z+b.z)/2, d=Math.hypot(b.x-a.x,b.z-a.z)||1, clamp=v=>Math.max(-3.5,Math.min(3.5,v));
    const [sx,sz]=g.side||[0,1], nx=-sx, nz=-sz; // stay on the far side from the camera
    const dx=clamp(mx+nx*(down?1.1:2.3))-p.x, dz=clamp(mz+nz*(down?1.1:2.3))-p.z, far=Math.hypot(dx,dz), step=Math.min(far,dt*1.8);
    let state='idle';
    if(far>.15){ p.x+=dx/far*step; p.z+=dz/far*step; const w=Math.sin(T*9)*.45; q.hL=w; q.hR=-w; state='walk'; }
    if(g.phase==='count'){ state='signal'; if(g.pt>.8) q.sR=-3; else { q.sR=-1.5; q.lean=.2; } }
    else if(down){ state='signal'; q.lean=.25; if(g.ko.count) q.sR=(g.ko.t-1.5)%1<.5?-2.7:-1.2; }
    else if(g.phase!=='fight'){ state='signal'; q.sR=-3; if(g.winner===null){ q.sL=-3; q.zL=Math.sin(T*8)*.5; q.zR=-q.zL; } }
    else if(a.state==='down'||b.state==='down'){ state='signal'; q.sL=-1.4; q.lean=.3; }
    return {q,x:p.x,z:p.z,yaw:Math.atan2(mx-p.x,mz-p.z),state};
  };
  return <Model look={look} drive={drive}/>;
}
