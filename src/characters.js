const base={role:'fighter',image:null,crop:{x:.5,y:.45,s:.6},tall:1,trunks:true,cap:false};
const b=(id,nick,name,rating,cm,lb,reach,skin,hair,hairStyle,beard,bottom,trim,glove,boots,wide)=>({...base,id,portrait:`/portraits/${id}.jpg`,nick,name,rating,cm,lb,reach,skin,top:skin,hair,hairStyle,beard,bottom,trim,glove,boots,wide,tall:cm/183});
const ref=(id,name,skin,hair,hairStyle,top,extra)=>({...base,id,portrait:`/portraits/${id}.jpg`,role:'referee',name,skin,hair,hairStyle,beard:'none',top,bottom:'#17181d',boots:'#22232a',trunks:false,glove:null,trim:'#111111',wide:1,...extra});
export const BUILTIN=[
  b('b1','Anchor','Hale',86,185,188,190,'#8d5638','#0e0b0a','short','full','#8f1224','#f2f2f2','#d91f35','#151515',1.08),
  b('b2','Flint','Reyes',82,178,168,181,'#c48a66','#17100d','flat','stubble','#101114','#d4a93a','#e8e8e8','#8f1224',1),
  b('b3','Thunder','Mensah',89,193,215,203,'#5f3824','#0b0908','shaved','full','#0d0d10','#c9a227','#c9a227','#111111',1.18),
  b('b4','Frost','Lenko',80,188,201,192,'#e2b394','#c9b48a','shaved','mustache','#eef0f2','#c8202f','#c8202f','#eeeeee',1.12),
  b('b5','Cobra','Menon',84,175,154,178,'#a8714c','#100c0b','short','mustache','#0f6b45','#111111','#19a866','#111111',.94),
  b('b6','Mason','Brandt',78,183,190,185,'#d9a484','#5a3820','bald','full','#123a8c','#eeeeee','#1f5fe0','#eeeeee',1.14),
  b('b7','Spark','Alvarez',83,172,147,174,'#b57a55','#1a110c','flat','none','#e36a12','#111111','#f07c1a','#111111',.92),
  b('b8','Wall','Haddad',85,190,224,196,'#bd8663','#151010','short','full','#3c1a5c','#d9d9d9','#111111','#d9d9d9',1.24),
  ...[['g1','Comet','Silva',85,172,139,174,'#b9825f','#2a140c','#b3123f','#111111'],['g2','Valkyrie','Berg',83,176,148,179,'#e3b49a','#d8b468','#1769c2','#f2f2f2'],
    ['g3','Tempest','Okafor',87,174,146,180,'#6e432c','#0e0a09','#e0a612','#111111'],['g4','Viper','Tanaka',81,165,127,167,'#d9a67f','#15100e','#6b21a8','#eeeeee']]
    .map(([id,nick,name,r,cm,lb,reach,skin,hair,col,trim])=>({...b(id,nick,name,r,cm,lb,reach,skin,hair,'short','none',col,trim,col,'#151515',.9),female:true})),
  {...b('b9','Bull','Kovac',87,186,218,193,'#c99478','#111111','bald','none','#10152e','#4a63d8','#111111','#111111',1.15),role:'referee',model:'/models/boxer3.glb'},
  ...[['g5','Falcon','Moreno',82,169,135,170,'#c08a63','#1b100b','#111111','#d4af37'],['g6','Ember','Nair',80,163,125,165,'#a9704c','#0d0a09','#c2410c','#111111'],
    ['g7','Storm','Kim',86,170,132,172,'#e0b393','#3a2418','#0f766e','#eeeeee'],['g8','Jade','Diallo',88,178,150,182,'#5a3826','#0c0908','#15803d','#eeeeee']]
    .map(([id,nick,name,r,cm,lb,reach,skin,hair,col,trim])=>({...b(id,nick,name,r,cm,lb,reach,skin,hair,'short','none',col,trim,col,'#151515',.9),female:true})),
  ref('r1','Official Novak','#d6a283','#2a1c14','short','#ffffff',{stripes:true}),
  ref('r2','Official Grant','#7a4a31','#77716c','shaved','#7fa8e8',{bowtie:true})];
const OLD=['ref','f2','f3','f4','f5','f6','anvil','swift','plainref'];
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('arena',1);r.onupgradeneeded=()=>r.result.createObjectStore('c',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const run=async(mode,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('c',mode),q=f(t.objectStore('c'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error);});};
export const save=ch=>run('readwrite',s=>s.put(ch));
export const remove=id=>run('readwrite',s=>s.delete(id));
export const loadAll=async()=>{const m=new Map(BUILTIN.map(x=>[x.id,x]));(await run('readonly',s=>s.getAll())).forEach(x=>m.set(x.id,x));return [...m.values()].map(x=>x.id==='b9'?{...x,role:'referee'}:x).filter(x=>!OLD.includes(x.id));};
