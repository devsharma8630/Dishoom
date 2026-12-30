import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import Scene, { ARENAS } from './Scene';
import { Menu, Select, Arenas, Settings, Manager, blankChar, Online } from './Menus';
import { BUILTIN, loadAll } from './characters';
import { Fighter } from './Character';
import { connect } from './net';
import { newMatch, step, LEVELS } from './game';
import { initAudio, play, mute, setCast, greet, stopVoices, pauseAudio } from './audio';
import './style.css';

const ACTS=['punch','kick','block','dodge','grab','takedown','special'];
const KEYS=[
  {f:'KeyW',b:'KeyS',l:'KeyA',r:'KeyD',KeyJ:'punch',KeyK:'kick',KeyL:'block',Space:'dodge',KeyU:'grab',KeyI:'takedown',KeyO:'special'},
  {f:'ArrowUp',b:'ArrowDown',l:'ArrowLeft',r:'ArrowRight',...Object.fromEntries(ACTS.flatMap((a,i)=>[['Digit'+(i+1),a],['Numpad'+(i+1),a]]))}];

function Loop({game,held,queue,paused,net,remote}){
  const out=useRef({ev:[],at:0});
  useFrame((_,dt)=>{
    const g=game.current;
    const n=net.current;
    if(paused&&!n){queue.current=[null,null];return;}
    const inputs=KEYS.map((K,i)=>{const h=c=>held.current.has(c);
      return {f:h(K.f)-h(K.b),s:h(K.r)-h(K.l),block:Object.keys(K).some(c=>K[c]==='block'&&h(c)),action:queue.current[i]};});
    queue.current=[null,null];
    if(n?.role==='guest'){ n.send({t:'in',...inputs[0]}); return; }
    if(n){ inputs[1]={...remote.current}; remote.current.action=null; }
    step(g,Math.min(dt,.05),inputs);
    const ev=g.events.splice(0); ev.forEach(play);
    if(n){ const o=out.current; o.ev.push(...ev); if(performance.now()-o.at>33){ const {events,aiInput,side,f,...rest}=g;
      n.send({t:'state',ev:o.ev.splice(0),s:{...rest,f:f.map(({tips,zones,...a})=>a)}}); o.at=performance.now(); } }
  });
  return null;
}

const MOBILE=matchMedia('(pointer:coarse)').matches;
const fullscreen=()=>{ if(MOBILE) document.documentElement.requestFullscreen?.()?.then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{}); };

const VIEWS=['classic','first','shoulder'], VIEW_NAMES={classic:'Classic',first:'First person',shoulder:'Shoulder'};
const nextView=v=>VIEWS[(VIEWS.indexOf(v)+1)%3];
const savedView=()=>{try{const v=localStorage.getItem('arena-view');return VIEWS.includes(v)?v:'classic';}catch{return 'classic';}};

function App(){
  const [view,setView]=useState(savedView), seen=useRef({hp:100,n:0});
  useEffect(()=>{try{localStorage.setItem('arena-view',view);}catch{}},[view]);
  const [screen,setScreen]=useState('menu'), [mode,setMode]=useState('ai'), [level,setLevel]=useState('Medium');
  const [chars,setChars]=useState(BUILTIN), [sel,setSel]=useState({p1:'b1',p2:'b3',ref:'b9',arena:'Championship',dup:false}), [draft,setDraft]=useState(null), [paused,setPaused]=useState(false), [shadows,setShadows]=useState(!MOBILE), [pads,setPads]=useState(true), [muted,setMuted]=useState(false), [,tick]=useState(0);
  const find=(id,role,i=0)=>chars.find(c=>c.id===id&&c.role===role)||chars.filter(c=>c.role===role)[i];
  const net=useRef(null), remote=useRef({}), [room,setRoom]=useState({code:'',status:''}), [mine,setMine]=useState('b1'), [live,setLive]=useState(null);
  const looks=live?live.ids.map(id=>BUILTIN.find(c=>c.id===id&&c.role==='fighter')||BUILTIN[0]):[find(sel.p1,'fighter'),find(sel.p2,'fighter',1)], referee=find(sel.ref,'referee'), clash=!live&&!sel.dup&&looks[0].id===looks[1].id;
  const reload=()=>loadAll().then(setChars);
  useEffect(()=>{reload().catch(()=>{});},[]);
  const editing=screen==='chars'&&draft;
  const game=useRef(newMatch({mode:'ai',level:'Medium'})), held=useRef(new Set()), queue=useRef([null,null]);
  const press=c=>{held.current.add(c);KEYS.forEach((K,i)=>{const move=K[c]; if(!move) return; if(move!=='block') queue.current[i]=move;
    // the voice starts on the click itself, even if the move is still busy
    const g=game.current; if(g.phase==='fight'&&!(g.mode==='ai'&&i===1)) play(`v:${move}:${net.current?.role==='guest'?1:i}`);});};
  const release=c=>held.current.delete(c);
  useEffect(()=>{
    const down=e=>{
      if(e.code==='KeyC'&&!e.repeat&&e.target.tagName!=='INPUT') setView(nextView);
      // testing shortcuts, only in "npm run dev": 9 knocks down Player 2, 0 knocks down Player 1
      if(import.meta.env.DEV&&(e.code==='Digit9'||e.code==='Digit0')&&game.current.phase==='fight') game.current.pending=e.code==='Digit9'?1:0;
      if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();if(e.code==='Escape')setPaused(p=>!p);else if(!e.repeat)press(e.code);};
    const up=e=>release(e.code), blur=()=>held.current.clear();
    addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',blur);
    const id=setInterval(()=>tick(n=>n+1),100);
    return()=>{removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',blur);clearInterval(id);};
  },[]);
  const start=()=>{fullscreen();initAudio();stopVoices();greet();game.current=newMatch({mode,level});setPaused(false);setScreen('fight');document.activeElement.blur();};
  setCast(looks.map(l=>l.id), net.current?.role==='guest'?1:0);
  useEffect(()=>{pauseAudio(paused&&!live);},[paused,live]);
  const g=game.current, fighting=screen==='fight';
  const pad=(code,label)=><button key={code} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);press(code);}} onPointerUp={()=>release(code)} onPointerCancel={()=>release(code)}>{label}</button>;
  const leave=()=>{net.current?.close();net.current=null;setLive(null);setRoom({code:'',status:''});if(mode==='online')setMode('ai');};
  const begin=cfg=>{initAudio();stopVoices();greet();game.current=newMatch({mode:'online',level});remote.current={};setLive(cfg);setMode('online');setSel(s=>({...s,arena:cfg.arena}));setPaused(false);setScreen('fight');document.activeElement?.blur();};
  const open=join=>{ leave(); fullscreen(); initAudio();
    const n=connect(join,{
      open:()=>{ if(join) n.send({t:'hello',id:mine}); setRoom(r=>({...r,status:'Connected. Starting…'})); },
      data:d=>{ if(n.role==='host'){ if(d.t==='hello'){ const cfg={ids:[mine,d.id],arena:sel.arena}; n.send({t:'start',...cfg}); begin(cfg); }
            else if(d.t==='in') remote.current={f:d.f,s:d.s,block:d.block,action:d.action||remote.current.action}; }
        else if(d.t==='start') begin(d); else if(d.t==='state'){ Object.assign(game.current,d.s); d.ev.forEach(play); } },
      end:msg=>{ net.current=null; setLive(null); setMode('ai'); setScreen('online'); setRoom({code:'',status:msg}); }});
    net.current=n; setRoom({code:join?'':n.code,status:join?'Joining…':'Waiting for your opponent. Send them this code.'});
  };
  const again=()=>{ if(!net.current) return start(); net.current.send({t:'start',...live}); begin(live); };
  const go=s=>{stopVoices();if(net.current||live)leave();if(screen==='fight'){game.current=newMatch({mode,level});setPaused(false);} setScreen(s);};
  const play2=m=>{setMode(m);go('select');};
  const sound=()=>{mute(!muted);setMuted(!muted);};
  const me=net.current?.role==='guest'?1:0, ko=g.phase==='down'?g.ko:null;
  const myCount=ko&&(live?ko.k===me:mode==='ai'?ko.k===0:true), upKey=!live&&mode==='pvp'&&ko?.k===1?'Digit4':'Space';
  const hp=g.f[me].hp; if(hp<seen.current.hp) seen.current.n++; seen.current.hp=hp; // red flash when hit in first person
  const flash=view==='first'&&g.phase!=='down'&&g.phase!=='over'&&seen.current.n;
  const winner=g.result?g.result.winner:g.wins[0]===g.wins[1]?null:g.wins[0]>g.wins[1]?0:1;
  return <main onContextMenu={e=>e.preventDefault()}>
    <Canvas shadows={!MOBILE} dpr={MOBILE?1:[1,1.5]} camera={{position:[0,4,8],fov:45}}>
      <Scene view={fighting?view:'classic'} me={me} game={game} arena={sel.arena} shadows={shadows} preview={screen==='select'?'select':screen==='chars'&&'chars'}
        looks={editing?(draft.role==='fighter'?[draft]:[]):looks} referee={editing?(draft.role==='referee'?draft:null):screen==='select'?null:referee}/>
      {fighting&&<Loop game={game} held={held} queue={queue} paused={paused} net={net} remote={remote}/>}
    </Canvas>
    {screen==='menu'&&<Menu online={()=>go('online')} play={play2} mode={mode} go={go} custom={()=>{setDraft(draft||looks[0]);go('chars');}}/>}
    {screen==='select'&&<Select {...{chars,sel,setSel,mode,level,setLevel,looks,referee,clash,start,go}} levels={LEVELS} reload={reload} add={()=>{setDraft(blankChar());go('chars');}}/>}
    {screen==='online'&&<Online {...{mine,setMine,room,open,go}}/>}
    {screen==='arena'&&<Arenas arenas={ARENAS} sel={sel} setSel={setSel} go={go}/>}
    {screen==='settings'&&<Settings {...{go,muted,sound,shadows,setShadows,pads,setPads,sel,setSel,level,setLevel}} levels={LEVELS}/>}
    {screen==='chars'&&<Manager chars={chars} draft={draft} setDraft={setDraft} reload={reload} back={()=>go('menu')}/>}
    {fighting&&<>
      <header>{[0,1].map(i=><div key={i} className={'hud p'+i}>
        {(looks[i].image||looks[i].portrait)&&<img src={looks[i].image||looks[i].portrait} alt="" style={{objectPosition:`${looks[i].crop.x*100}% 30%`}}/>}
        <div><b>{looks[i].name}</b>
          <div className="hp" role="meter" aria-label="Health" aria-valuenow={g.f[i].hp}><s style={{width:g.f[i].hp+'%'}}/><i style={{width:g.f[i].hp+'%'}}/></div>
          <div className="st" aria-label="Stamina"><i style={{width:g.f[i].st+'%'}}/></div>
          <span className="pips">{[0,1,2].map(n=><em key={n} className={g.wins[i]>n?'on':''}/>)} {live?(i===(net.current?.role==='guest'?1:0)?'You':'Rival'):i===0?'P1':mode==='ai'?'CPU':'P2'}</span></div></div>)}
        <time>{Math.ceil(Math.max(0,g.time))}<small>Round {g.round} of 5</small></time></header>
      <div className="topctl"><button className="pause" onClick={e=>{e.currentTarget.blur();live?go('menu'):setPaused(true);}}>{live?'Leave match':'❚❚ Pause'}</button><button onClick={e=>{e.currentTarget.blur();setView(nextView);}} title="Change camera (C)">📷 {VIEW_NAMES[view]}</button></div>
      {!!flash&&<div className="flash" key={flash}/>}
      {g.phase==='count'&&<div className="call" key={Math.ceil(g.pt-.8)}>{g.pt>.8?Math.ceil(g.pt-.8):'FIGHT!'}<small>{looks[0].name} vs {looks[1].name}</small></div>}
      {g.phase==='roundEnd'&&<div className="call">Time<small>{g.winner===null?'Nobody takes the round':looks[g.winner].name+' takes the round'}</small></div>}
      {ko&&<div className="ko"><b key={ko.count}>{ko.tko?'TKO':ko.count||'Down!'}</b><p>{looks[ko.k].name} is down</p>
        {!ko.tko&&<><div className="rise"><i style={{width:ko.meter+'%'}}/></div>
          {myCount&&<button className="primary" onPointerDown={()=>{press(upKey);release(upKey);}}>Get up! Tap {upKey==='Space'?'Space':'4'}</button>}</>}</div>}
      {paused&&!live&&<section className="modal"><h2>Paused</h2><button onClick={()=>setPaused(false)}>Resume</button><button onClick={start}>Restart match</button>
        <button onClick={sound}>{muted?'Turn sound on':'Turn sound off'}</button><button onClick={()=>go('select')}>Change fighters</button><button onClick={()=>go('menu')}>Quit to menu</button></section>}
      {g.phase==='over'&&<section className="modal"><h2>{winner===null?'Draw':looks[winner].name+' wins'+(g.result?' by '+g.result.method:'')}</h2>
        <table><tbody>{g.stats.map((s,i)=><tr key={i}><th>{looks[i].name}</th><td>{s.hits}/{s.thrown} landed</td><td>{Math.round(s.dmg)} damage</td></tr>)}</tbody></table>
        {!live?<><button onClick={again}>Rematch</button><button onClick={()=>go('select')}>Change fighters</button></>:net.current?.role==='host'?<button onClick={again}>Rematch</button>:<p>Waiting for the host to start a rematch.</p>}<button onClick={()=>go('menu')}>Main menu</button></section>}
      <p className="rotate">Turn your phone sideways for a better view</p>
      {pads&&<footer>
        <div className="dpad">{[['KeyW','▲'],['KeyA','◀'],['KeyS','▼'],['KeyD','▶']].map(([c,l])=>pad(c,l))}</div>
        <div className="acts">{ACTS.map(a=>{const c=Object.keys(KEYS[0]).find(k=>KEYS[0][k]===a);return pad(c,<>{a}<kbd>{c.replace('Key','')}</kbd></>);})}</div>
      </footer>}</>}
  </main>;
}
// ?shot=<id> renders one head close-up, used to make the portrait images
function Shot({c}){
  const game=useRef(newMatch({}));
  return <Canvas camera={{position:[0,.5+1.83*(c.tall||1),1.05],rotation:[0,0,0],fov:36}}><color attach="background" args={['#232838']}/><hemisphereLight args={['#fff','#443',1.6]}/><directionalLight position={[2,3,3]} intensity={1.6}/><Fighter game={game} index={0} look={c} preview={{x:0}}/></Canvas>;
}
const shot=BUILTIN.find(c=>c.id===new URLSearchParams(location.search).get('shot'));
createRoot(document.getElementById('root')).render(shot?<main><Shot c={shot}/></main>:<App/>);