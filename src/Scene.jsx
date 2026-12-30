import { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping, HueSaturation, BrightnessContrast, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Fighter, Referee } from './Character';
export const ARENAS={Championship:['#1d3f8f','#080a12','#aab6ff'],Neon:['#6a1b9a','#12041c','#ff8ae2'],Sunset:['#a8431c','#1c0d08','#ffc890']};

const Box=({p,s,c,...m})=><mesh position={p} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={c} {...m}/></mesh>;

function useCanvas(draw,w=512,h=256){
  return useMemo(()=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;},[]);
}

const part=(g,x,y,z,rx=0,rz=0)=>g.rotateX(rx).rotateZ(rz).translate(x,y,z);
const TORSO=mergeGeometries([part(new THREE.CylinderGeometry(.24,.16,.55,10),0,.55,0),part(new THREE.CapsuleGeometry(.09,.36,3,8),0,.8,0,0,Math.PI/2),
  ...[-.11,.11].flatMap(x=>[part(new THREE.CapsuleGeometry(.085,.3,3,8),x,.26,.2,Math.PI/2),part(new THREE.CapsuleGeometry(.07,.3,3,8),x,.02,.4)])]);
const HEAD=mergeGeometries([part(new THREE.SphereGeometry(.14,12,10),0,1.07,0),part(new THREE.CylinderGeometry(.055,.055,.12,8),0,.92,0)]);
const HAIR=part(new THREE.SphereGeometry(.15,12,6,0,7,0,1.35),0,1.085,-.012,-.3);
const ARM=part(new THREE.CapsuleGeometry(.055,.38,3,8),0,-.22,0);
function Crowd({game}){
  const refs=useRef([]), o=useMemo(()=>new THREE.Object3D(),[]);
  const seats=useMemo(()=>{const s=[];for(let side=0;side<4;side++)for(let row=0;row<5;row++)for(let i=-10;i<=10;i++){
    const a=side*Math.PI/2, d=8+row*.9, u=i*.7+row*.1;
    s.push({a,x:Math.sin(a)*d+Math.cos(a)*u,z:Math.cos(a)*d-Math.sin(a)*u,y:row*.45,ph:Math.random()*9,sp:3+Math.random()*5,keen:Math.random()});}return s;},[]);
  useLayoutEffect(()=>{const c=new THREE.Color();seats.forEach((_,i)=>{const skin=.28+Math.random()*.35;
    refs.current[0].setColorAt(i,c.setHSL(Math.random(),.35,.18+Math.random()*.25));
    [1,3,4].forEach(k=>(k===1?[i]:[i*2,i*2+1]).forEach(n=>k<4&&refs.current[k].setColorAt(n,c.setHSL(.07,.45,skin))));
    refs.current[2].setColorAt(i,c.setHSL(.07,.3,Math.random()*.15));});},[]);
  useFrame(({clock,camera})=>{const t=clock.elapsedTime,x=game.current.excite;
    seats.forEach((s,i)=>{
      const hide=camera.position.x*Math.sin(s.a)+camera.position.z*Math.cos(s.a)>6.5, up=s.keen<x?Math.max(0,Math.sin(t*s.sp+s.ph))*.22:0;
      o.position.set(s.x,s.y+.15+up,s.z);o.rotation.set(0,s.a+Math.PI,0);o.scale.setScalar(hide?0:1);o.updateMatrix();
      for(let k=0;k<3;k++)refs.current[k].setMatrixAt(i,o.matrix);
      for(let n=0;n<2;n++){const side=n?1:-1;o.position.set(s.x+Math.cos(s.a)*side*.27,s.y+.95+up,s.z-Math.sin(s.a)*side*.27);
        o.rotation.set(up?-2.7+Math.sin(t*11+s.ph)*.25:-.5,s.a+Math.PI,0,'YXZ');o.updateMatrix();refs.current[3].setMatrixAt(i*2+n,o.matrix);}
    });
    refs.current.forEach(r=>r.instanceMatrix.needsUpdate=true);});
  return [TORSO,HEAD,HAIR,ARM].map((g,k)=><instancedMesh key={k} ref={r=>{if(r)refs.current[k]=r}} args={[g,null,seats.length*(k===3?2:1)]} frustumCulled={false}><meshLambertMaterial/></instancedMesh>);
}

// lighting truss, beams, LED apron and turnbuckle pads
function Show({light,led}){
  useFrame((_,dt)=>{led.offset.x+=dt*.08});
  return [0,1,2,3].map(i=><group key={i} rotation-y={i*Math.PI/2}>
    <Box p={[0,7,5]} s={[10.2,.18,.18]} c="#555b66" metalness={.8}/>
    {[-3,0,3].map(x=><group key={x} position={[x,6.8,5]}><mesh><sphereGeometry args={[.18,12,8]}/><meshBasicMaterial color="#fff6da"/></mesh></group>)}
    <mesh position={[0,.22,4.31]}><planeGeometry args={[8.6,.36]}/><meshBasicMaterial map={led}/></mesh>
    {[.95,1.35,1.75].map(y=><mesh key={y} position={[3.86,y,3.86]}><boxGeometry args={[.24,.17,.24]}/><meshStandardMaterial color={i%2?'#e5233d':'#2f7bff'} roughness={.4}/></mesh>)}
  </group>);
}

function Arena({apron,light}){
  const led=useCanvas((c,w,h)=>{c.fillStyle='#05060c';c.fillRect(0,0,w,h);c.font='900 44px Impact';c.fillStyle='#ffc23d';c.fillText('FIGHT NIGHT  ★  LIVE',20,48);},512,64);
  led.wrapS=THREE.RepeatWrapping; led.repeat.x=2;
  const mat=useCanvas((c,w,h)=>{c.fillStyle='#d9d3c4';c.fillRect(0,0,w,h);for(let i=0;i<6000;i++){c.fillStyle='rgba(0,0,0,.06)';c.fillRect(Math.random()*w,Math.random()*h,2,2);}c.strokeStyle='#8c1c2b';c.lineWidth=14;c.beginPath();c.arc(w/2,h/2,110,0,7);c.stroke();c.fillStyle='#8c1c2b';c.font='900 52px Impact';c.textAlign='center';c.fillText('FIGHT NIGHT',w/2,h/2+18);},512,512);
  const screen=useCanvas((c,w,h)=>{c.fillStyle='#10245c';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.font='900 90px Impact';c.fillText('FIGHT NIGHT',w/2,120);c.fillStyle='#f4c542';c.font='50px Impact';c.fillText('MAIN EVENT',w/2,200);});
  return <>
    <Show light={light} led={led}/>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[34,34]}/>{matchMedia('(pointer:coarse)').matches?<meshStandardMaterial color="#15171f" roughness={.7}/>:<MeshReflectorMaterial resolution={512} blur={[300,80]} mixBlur={1} mixStrength={6} mirror={.5} color="#15171f" roughness={.7} metalness={.5}/>}</mesh>
    <Box p={[0,.23,0]} s={[8.6,.46,8.6]} c={apron}/>
    <mesh rotation-x={-Math.PI/2} position-y={.47} receiveShadow><planeGeometry args={[8,8]}/><meshStandardMaterial map={mat} roughness={.9}/></mesh>
    {[0,1,2,3].map(i=><group key={i} rotation-y={i*Math.PI/2}>
      <Box p={[4,1.2,4]} s={[.18,1.6,.18]} c={i%2?'#b3202e':'#1f4fbf'} metalness={.6} roughness={.3}/>
      {[.95,1.35,1.75].map((y,k)=><mesh key={y} position={[0,y,4]} rotation-z={Math.PI/2}><cylinderGeometry args={[.028,.028,8,8]}/><meshStandardMaterial color={['#b3202e','#eee','#1f4fbf'][k]}/></mesh>)}
      {/* banner, screen and seating tiers */}
      {[0,1,2,3,4].map(r=><Box key={r} p={[0,r*.225,8+r*.9]} s={[15,r*.45+.02,.85]} c="#242733"/>)}
      <mesh position={[0,5,13]} rotation-y={Math.PI}><planeGeometry args={[7,3.5]}/><meshBasicMaterial map={screen}/></mesh>
    </group>)}
    {/* judges at ringside tables */}
    {[[0,-5.4],[-5.4,0],[5.4,0]].map(([x,z])=><group key={x+','+z} position={[x,0,z]} rotation-y={Math.atan2(-x,-z)}>
      <Box p={[0,.4,.3]} s={[1.4,.8,.5]} c="#111319"/><Box p={[0,.8,-.2]} s={[.45,.7,.3]} c="#2b2f3a"/><Box p={[0,1.35,-.2]} s={[.26,.3,.26]} c="#b98563"/>
    </group>)}
  </>;
}

function Sweat({game}){
  const ref=useRef(), seen=useRef(0), drops=useMemo(()=>Array.from({length:40},()=>({p:new THREE.Vector3(0,-9,0),v:new THREE.Vector3()})),[]), o=useMemo(()=>new THREE.Object3D(),[]);
  useFrame((_,dt)=>{const b=game.current.burst;
    if(b&&b.n!==seen.current){seen.current=b.n;drops.forEach(d=>{d.p.set(b.x,b.y,b.z);d.v.set(Math.random()-.5,Math.random()*.8,Math.random()-.5).multiplyScalar(3);});}
    drops.forEach((d,i)=>{d.v.y-=7*dt;d.p.addScaledVector(d.v,dt);o.position.copy(d.p);o.updateMatrix();ref.current.setMatrixAt(i,o.matrix);});ref.current.instanceMatrix.needsUpdate=true;});
  return <instancedMesh ref={ref} args={[null,null,40]} frustumCulled={false}><sphereGeometry args={[.016,6,6]}/><meshBasicMaterial color="#e8f4ff" transparent opacity={.8}/></instancedMesh>;
}

// first-person and over-the-shoulder views of the local fighter
function pov(cam,g,me,view,dt,s,look){
  const a=g.f[me], o=g.f[1-me], d=Math.hypot(o.x-a.x,o.z-a.z)||1, fx=(o.x-a.x)/d, fz=(o.z-a.z)/d, first=view==='first';
  if(s.view!==view){s.view=view;s.t=0;} s.t+=dt;
  if(a.hp<s.hp) s.hurt=.3; s.hp=a.hp; s.hurt=Math.max(0,(s.hurt||0)-dt);
  const head=a.zones?.[0][0], edge=v=>Math.max(-3.8,Math.min(3.8,v));
  let x,y,z;
  if(first){ x=(head?head.x:a.x)-fx*.07; z=(head?head.z:a.z)-fz*.07; y=Math.max(.8,(head?head.y:2.3)+.14); }
  else { x=edge(a.x-fx*1.7-fz*.85); z=edge(a.z-fz*1.7+fx*.85); y=2.9; }
  const k=1-Math.exp(-dt*(first&&s.t>.6?22:8));
  cam.position.x+=(x-cam.position.x)*k; cam.position.y+=(y-cam.position.y)*k; cam.position.z+=(z-cam.position.z)*k;
  // rise over any body instead of passing through it
  if(!first) for(const b of [a,o,g.refPos]) if(b&&Math.hypot(cam.position.x-b.x,cam.position.z-b.z)<.7) cam.position.y=Math.max(cam.position.y,3.1);
  a.noHead=first&&Math.hypot(cam.position.x-x,cam.position.y-y,cam.position.z-z)<.5;
  look.lerp({x:o.x,y:first?2:1.6,z:o.z},k);
  const sh=s.hurt*.3; cam.position.x+=(Math.random()-.5)*sh; cam.position.y+=(Math.random()-.5)*sh;
  cam.lookAt(look);
}

function Camera({game,preview,view='classic',me=0}){
  const st=useRef({});
  const look=useMemo(()=>new THREE.Vector3(0,1.4,0),[]), dir=useRef(new THREE.Vector2(0,1));
  useFrame(({camera,size,clock},dt)=>{
    const g0=game.current, eff=preview||g0.phase==='down'||g0.phase==='over'?'classic':view;
    const fov={classic:45,first:72,shoulder:50}[eff];
    if(camera.fov!==fov){ camera.fov+=(fov-camera.fov)*Math.min(1,dt*8); if(Math.abs(camera.fov-fov)<.1) camera.fov=fov; camera.near=eff==='first'?.05:.1; camera.updateProjectionMatrix(); }
    g0.f.forEach(f=>f.noHead=false); g0.eye=camera.position;
    if(preview){const n=size.width<size.height, ed=preview==='chars';camera.position.set(ed&&!n?1.2:0,1.75,n?9:5.3);look.set(ed&&!n?1.2:0,n?.7:1.45,0);camera.lookAt(look);return;}
    const g=game.current,[a,b]=g.f, mx=(a.x+b.x)/2, mz=(a.z+b.z)/2, d=Math.hypot(b.x-a.x,b.z-a.z);
    let nx=-(b.z-a.z)/(d||1), nz=(b.x-a.x)/(d||1);
    if(nx*dir.current.x+nz*dir.current.y<0){nx=-nx;nz=-nz;}
    dir.current.set(nx,nz); g.side=[nx,nz];
    if(eff!=='classic') return pov(camera,g,me,eff,dt,st.current,look);
    st.current.view='classic';
    const narrow=Math.max(1,1.3/(size.width/size.height));
    let dist=(4.2+d*.9)*narrow, x=mx+nx*dist, z=mz+nz*dist, y=2.8+dist*.15;
    if(g.phase==='count'||g.phase==='over'){const t=clock.elapsedTime*.5;x=mx+Math.sin(t)*6*narrow;z=mz+Math.cos(t)*6*narrow;y=3.4;}
    let lx=mx, ly=1.4, lz=mz;
    if(g.phase==='down'&&g.ko.t<3.5){ const v=g.f[g.ko.k]; x=v.x+nx*2.6; z=v.z+nz*2.6; y=1.6; lx=v.x; ly=.8; lz=v.z; } // low knockdown angle
    const k=1-Math.exp(-dt*3);
    camera.position.x+=(x-camera.position.x)*k;camera.position.y+=(y-camera.position.y)*k;camera.position.z+=(z-camera.position.z)*k;
    const sh=(g.shake||0)*.5; camera.position.x+=(Math.random()-.5)*sh; camera.position.y+=(Math.random()-.5)*sh;
    look.lerp({x:lx,y:ly,z:lz},k*2>1?1:k*2);camera.lookAt(look);
  });
  return null;
}

export default function Scene({game,looks,referee,arena,preview,shadows,view,me}){
  const [apron,sky,light]=ARENAS[arena];
  return <>
    <color attach="background" args={[sky]}/><fog attach="fog" args={[sky,24,50]}/>
    <hemisphereLight args={[light,'#221a18',.45]}/>
    <spotLight position={[3,10,4]} angle={.7} penumbra={.5} intensity={260} shadow-bias={-.0002} shadow-radius={6} castShadow={shadows} shadow-mapSize={[1024,1024]}/>
    <spotLight position={[-5,8,-4]} angle={.8} penumbra={.8} intensity={150} color={light}/>
    <Environment resolution={256}>
      <Lightformer intensity={2} position={[0,8,0]} rotation-x={Math.PI/2} scale={[8,8,1]}/>
      <Lightformer intensity={1} color={light} position={[-9,3,0]} rotation-y={Math.PI/2} scale={[10,3,1]}/>
      <Lightformer intensity={.8} color="#e5233d" position={[9,3,0]} rotation-y={-Math.PI/2} scale={[10,3,1]}/>
    </Environment>
    {preview&&<directionalLight position={[0,3,6]} intensity={2.2}/>}{preview?<mesh rotation-x={-Math.PI/2} position-y={.48} receiveShadow><circleGeometry args={[9,48]}/><meshStandardMaterial color="#0b0d14" roughness={.4} metalness={.5}/></mesh>:<><Arena apron={apron} light={light}/><Crowd game={game}/></>}
    {shadows&&<EffectComposer multisampling={0}>
      <N8AO halfRes aoRadius={.6} intensity={2}/>
      <Bloom mipmapBlur intensity={.2} luminanceThreshold={.95}/>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/>
      <HueSaturation saturation={.08}/><BrightnessContrast contrast={.08}/>
      <Vignette offset={.25} darkness={.45}/><SMAA/>
    </EffectComposer>}
    {referee&&<Referee game={game} look={referee} preview={preview&&{x:0}}/>}
    {looks.map((l,i)=><Fighter key={i+l.id} index={i} game={game} look={l} preview={preview&&{x:looks.length>1?(i?2.35:-2.35):0}}/>)}
    <directionalLight position={[-6,4,-6]} intensity={2} color="#6fa8ff"/><directionalLight position={[6,4,-5]} intensity={1.6} color="#ff8a70"/>
    <Sweat game={game}/><Camera game={game} preview={preview} view={view} me={me}/>
  </>;
}
