// Only your own recordings in public/voices are played.
// Channels: one per player for button voices, one for game events, one for "between".
let ctx, master, muted = false, cast = [], me = 0, greeted = false, roar = null;
const files = {}, channels = {};
const MOVES = ['punch', 'kick', 'block', 'dodge', 'grab', 'takedown', 'special'];
// load each voice ahead of the first click so it starts without delay
export const setCast = (ids, mine = 0) => { cast = ids; me = mine; if (ctx) ids.forEach(id => MOVES.forEach(m => clip(`${id}/${m}`))); };
async function read(name) { for (const ext of ['mp3', 'wav', 'ogg', 'm4a']) { try { const r = await fetch(`/voices/${name}.${ext}`); if (r.ok) return await ctx.decodeAudioData(await r.arrayBuffer()); } catch {} } return null; }
const clip = name => files[name] || (files[name] = read(name));

// restarts the channel at once; the latest call plays to the end
async function say(channel, names) {
  let buf = null;
  for (const name of names) if ((buf = await clip(name))) break;
  if (!buf) return;
  channels[channel]?.stop();
  const src = ctx.createBufferSource();
  src.buffer = buf; src.connect(master); src.start(); channels[channel] = src;
}

export function initAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  [...MOVES, 'start', 'down', 'between'].forEach(clip);
}
export const mute = m => { muted = m; if (master) master.gain.value = m ? 0 : 1; };
export const stopVoices = () => { for (const k in channels) { channels[k].stop(); delete channels[k]; } crowd(false); window.speechSynthesis?.cancel(); };
export const pauseAudio = p => { if (ctx) p ? ctx.suspend() : ctx.resume(); };
export const greet = () => { if (!greeted) { greeted = true; say('event', ['start']); } };

// crowd roar is used only during a knockdown
function crowd(on) {
  if (!on) { roar?.stop(); roar = null; return; }
  if (roar) return;
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0), f = ctx.createBiquadFilter(), v = ctx.createGain();
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  roar = ctx.createBufferSource(); roar.buffer = b; roar.loop = true; f.type = 'bandpass'; f.frequency.value = 700; v.gain.value = .14;
  roar.connect(f).connect(v).connect(master); roar.start();
}

export function play(e) {
  if (!ctx) return;
  const [type, a, b] = e.split(':');
  if (type === 'crowd') crowd(true);
  else if (type === 'crowdoff') crowd(false);
  else if (type === 'count') { if (!muted && window.speechSynthesis) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(a)); } }
  else if (type === 'v') { if (ctx.state === 'running') say('move' + b, [`${cast[b]}/${a}`, a]); }
  else if (type === 'down' && +a === me) say('event', [`${cast[me]}/down`, 'down']);
  else if (type === 'between') say('between', ['between']);
}