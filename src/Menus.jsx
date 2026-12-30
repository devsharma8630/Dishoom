import { useState } from 'react';
import { save, remove, BUILTIN } from './characters';

export const blankChar=()=>({...BUILTIN[1],id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),name:'New fighter',image:null,crop:{x:.5,y:.45,s:.6},wide:1,tall:1});
const pic=c=>c.image||c.portrait;
const face=c=>({objectPosition:`${c.crop.x*100}% 30%`});
const Card=({ch,on,onClick,tag})=><button className={'card '+(tag||'')} aria-pressed={on} onClick={onClick}>
  {pic(ch)?<img src={pic(ch)} alt="" style={face(ch)}/>:<i style={{background:ch.bottom}}>{ch.name[0]}</i>}
  <b>{ch.name}</b><small>{ch.role}</small>{tag&&<em>{tag}</em>}</button>;
const Back=({go})=><button className="back" onClick={()=>go('menu')}>‹ Main menu</button>;

export function Menu({online,play,mode,go,custom}){
  return <section className="menu"><h1>Fight<br/>Night<br/>Arena</h1><nav>
    <button className="primary" onClick={()=>play(mode)}>Play</button>
    <button onClick={()=>play('ai')}>Player vs AI</button><button onClick={()=>play('pvp')}>Two player</button><button onClick={online}>Play online</button>
    <button onClick={()=>go('select')}>Character selection</button><button onClick={custom}>Character customization</button>
    <button onClick={()=>go('arena')}>Arena selection</button><button onClick={()=>go('settings')}>Settings</button></nav></section>;
}

export function TopBar({go,at}){
  return <div className="topbar">{[['menu','Home'],['select','Quick fight'],['chars','Customize'],['arena','Arena'],['settings','Options']].map(([s,l])=><button key={s} aria-pressed={at===s} onClick={()=>go(s)}>{l}</button>)}</div>;
}

export function Select({chars,sel,setSel,mode,level,levels,setLevel,looks,referee,clash,start,add,go,reload}){
  const [slot,setSlot]=useState(0), [q,setQ]=useState('');
  const fighters=chars.filter(c=>c.role==='fighter'&&c.name.toLowerCase().includes(q.toLowerCase())), who=looks[slot];
  const choose=c=>{setSel({...sel,[slot?'p2':'p1']:c.id}); setSlot(1-slot);};
  const paint=async o=>{try{await save({...who,...o});await reload();}catch{}};
  const two=mode==='ai'?'CPU':'Player 2';
  const plate=i=>{const c=looks[i];return <button className={'name n'+i} aria-pressed={slot===i} onClick={()=>setSlot(i)}>
    <small>{i?two:'Player 1'}{c.nick&&` · “${c.nick}”`}</small><b>{c.name}</b>{c.rating&&<><strong>{c.rating}</strong><span>HT {c.cm} cm   WT {c.lb} lb   RCH {c.reach} cm</span></>}</button>};
  return <section className="versus"><TopBar go={go} at="select"/>
    <div className="center"><h2>Fighter select</h2>
      <input type="search" aria-label="Search fighters" placeholder="Search fighters" value={q} onChange={e=>setQ(e.target.value)}/>
      <div className="tiles">{fighters.map(c=><Card key={c.id} ch={c} tag={[looks[0].id===c.id&&'P1',looks[1].id===c.id&&'P2'].filter(Boolean).join(' ')} onClick={()=>choose(c)}/>)}</div>
      <div className="kit">{[['glove','Gloves'],['bottom','Shorts'],['boots','Boots']].map(([k,l])=><label key={k}>{l}<input type="color" value={who[k]||'#111111'} onChange={e=>paint({[k]:e.target.value})}/></label>)}</div>
      <div className="refs">{chars.filter(c=>c.role==='referee').map(c=><button key={c.id} aria-pressed={referee.id===c.id} onClick={()=>setSel({...sel,ref:c.id})}>{c.name}</button>)}</div>
      {mode==='ai'&&<select aria-label="Difficulty" value={level} onChange={e=>setLevel(e.target.value)}>{Object.keys(levels).map(l=><option key={l}>{l}</option>)}</select>}
      <button className="primary" disabled={clash} onClick={start}>{clash?'Pick two different fighters':'Ready up'}</button>
      <button onClick={add}>＋ Add new character</button></div>
    {plate(0)}{plate(1)}</section>;
}

export function Arenas({arenas,sel,setSel,go}){
  return <section className="menu"><Back go={go}/><h2>Arena selection</h2><nav>{Object.entries(arenas).map(([n,[a,b]])=>
    <button key={n} className="arena" aria-pressed={sel.arena===n} style={{background:`linear-gradient(110deg,${a},${b})`}} onClick={()=>setSel({...sel,arena:n})}>{n}</button>)}</nav></section>;
}

export function Settings({go,muted,sound,shadows,setShadows,pads,setPads,sel,setSel,level,levels,setLevel}){
  const toggle=(label,v,f)=><label className="row">{label}<input type="checkbox" checked={v} onChange={f}/></label>;
  return <section className="menu"><Back go={go}/><h2>Settings</h2><nav>
    {toggle('Sound',!muted,sound)}{toggle('High quality graphics (turn off if the game stutters)',shadows,()=>setShadows(!shadows))}
    {toggle('On-screen fight controls',pads,()=>setPads(!pads))}{toggle('Allow the same fighter twice',sel.dup,()=>setSel({...sel,dup:!sel.dup}))}
    <label className="row">AI difficulty<select value={level} onChange={e=>setLevel(e.target.value)}>{Object.keys(levels).map(l=><option key={l}>{l}</option>)}</select></label><small>Fight motion adapted from “Fist Fight A” by adenikinju peace, CC BY 4.0 (sketchfab.com/adenikinjupeace). “BOXER 3” model by PONCHIK, CC BY 4.0, rigged for this game. Motions also adapted from “Russ - Punch To Elbow Combo” by greyHouse34 and “Knocked Out” by user1145, CC BY 4.0.</small></nav></section>;
}

const readImage=file=>new Promise((ok,no)=>{const im=new Image(), u=URL.createObjectURL(file);
  im.onload=()=>{const k=Math.min(1,800/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=im.width*k; c.height=im.height*k; c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg',.88));};
  im.onerror=no; im.src=u;});

export function Manager({chars,draft,setDraft,reload,back}){
  const [msg,setMsg]=useState('');
  const set=o=>setDraft({...draft,...o});
  const act=async(job,done)=>{try{await job();await reload();setMsg(done);}catch{setMsg('Saving failed. Try a smaller file.');}};
  const range=(label,v,min,max,f)=><label>{label}<input type="range" min={min} max={max} step=".01" value={v} onChange={e=>f(+e.target.value)}/></label>;
  const group=(title,body)=><fieldset><legend>{title}</legend>{body}</fieldset>;
  return <section className="editor"><Back go={back}/><h2>Customize</h2>
    <div className="grid">{chars.map(c=><Card key={c.id} ch={c} on={draft?.id===c.id} onClick={()=>setDraft(c)}/>)}</div>
    <button onClick={()=>setDraft(blankChar())}>＋ Add new character</button>
    {draft&&<>
      {group('👤 Identity',<><label>Character name<input value={draft.name} maxLength={24} onChange={e=>set({name:e.target.value})}/></label>
        <label>Category<select value={draft.role} onChange={e=>set({role:e.target.value})}><option value="fighter">Fighter</option><option value="referee">Referee</option></select></label></>)}
      {group('🖼 Reference image',<>{draft.image&&<img className="thumb" src={draft.image} alt="Uploaded reference"/>}
        <input aria-label="Reference image" type="file" accept="image/*" onChange={async e=>{const f=e.target.files[0]; if(f) try{set({image:await readImage(f)})}catch{setMsg('That image could not be read.')}}}/>
        {range('Face position, left to right',draft.crop.x,0,1,x=>set({crop:{...draft.crop,x}}))}
        {range('Face position, up and down',draft.crop.y,0,1,y=>set({crop:{...draft.crop,y}}))}
        {range('Face scale',draft.crop.s,.15,1,s=>set({crop:{...draft.crop,s}}))}</>)}
      {group('🧍 Body proportions',<>{range('Width',draft.wide,.8,1.6,wide=>set({wide}))}{range('Height',draft.tall||1,.88,1.12,tall=>set({tall}))}</>)}
      {group('🎨 Colours',<div className="colors">{[['skin','Skin'],['hair','Hair'],['glove','Gloves'],['bottom','Shorts'],['trim','Waistband'],['boots','Boots'],['top','Shirt']].map(([k,l])=><label key={k}>{l}<input type="color" value={draft[k]||'#111111'} onChange={e=>set(k==='skin'&&draft.trunks?{skin:e.target.value,top:e.target.value}:{[k]:e.target.value})}/></label>)}</div>)}
      {group('✂ Hair and beard',<>{[['hairStyle','Hair style',['short','flat','shaved','bald']],['beard','Beard',['none','stubble','mustache','full']]].map(([k,l,o])=><label key={k}>{l}<select value={draft[k]||o[0]} onChange={e=>set({[k]:e.target.value})}>{o.map(v=><option key={v}>{v}</option>)}</select></label>)}</>)}
      {group('🧊 3D model',<label>Rigged .glb file (optional){draft.glb&&' (attached)'}<input type="file" accept=".glb" onChange={e=>set({glb:e.target.files[0]})}/></label>)}
      <div className="actions"><button className="primary" onClick={()=>act(()=>save(draft),'Saved')}>Save character</button>
        {!BUILTIN.some(b=>b.id===draft.id)&&<button onClick={()=>act(async()=>{await remove(draft.id);setDraft(null);},'Deleted')}>Delete</button>}<span role="status">{msg}</span></div>
    </>}</section>;
}

export function Online({ mine, setMine, room, open, go }) {
  const [typed, setTyped] = useState('');
  return <section className="menu"><Back go={go}/><h2>Play online</h2><nav>
    <label>Your boxer<select value={mine} onChange={e => setMine(e.target.value)}>{BUILTIN.filter(c => c.role === 'fighter').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <button className="primary" onClick={() => open()}>Create room</button>
    {room.code && <h2 style={{ userSelect: 'text', letterSpacing: '.3em' }}>{room.code}</h2>}
    <label>Room code<input value={typed} maxLength={5} onChange={e => setTyped(e.target.value.toUpperCase().trim())}/></label>
    <button disabled={typed.length !== 5} onClick={() => open(typed)}>Join room</button>
    <p role="status">{room.status}</p></nav></section>;
}
