// Peer-to-peer rooms. The host runs the fight; the guest sends inputs and receives state.
import Peer from 'peerjs';
const H = import.meta.env.VITE_PEER_HOST; // optional: your own PeerServer
const opts = H ? { host: H, port: +(import.meta.env.VITE_PEER_PORT || 9000), path: '/', secure: false } : {};
const ID = c => 'fight-night-arena-' + c;

export function connect(join, on) {
  const code = join || Array.from(crypto.getRandomValues(new Uint8Array(5)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
  const peer = join ? new Peer(opts) : new Peer(ID(code), opts);
  let conn, closed = false, timer, beat, seen;
  const close = () => { closed = true; clearTimeout(timer); clearInterval(beat); peer.destroy(); };
  const end = msg => { if (!closed) { close(); on.end(msg); } };
  const wire = c => { conn = c; c.on('open', () => { clearTimeout(timer); seen = Date.now(); on.open();
    // a closed tab or dropped network often sends no close event, so both sides ping each other
    beat = setInterval(() => { if (Date.now() - seen > 12000) end('The other player left.'); else c.send({ t: 'ping' }); }, 2000); });
    c.on('data', d => { seen = Date.now(); if (d.t !== 'ping') on.data(d); }); c.on('close', () => end('The other player left.')); c.on('error', () => end('Connection lost.')); };
  if (join) timer = setTimeout(() => end('Could not reach the host. A firewall may be blocking the connection.'), 20000);
  peer.on('open', () => { if (join) wire(peer.connect(ID(code), { reliable: true, serialization: 'json' })); });
  peer.on('connection', c => { if (join || conn) c.close(); else wire(c); });
  peer.on('error', e => end(e.type === 'peer-unavailable' ? 'No room has that code.' : `Could not connect (${e.type}).`));
  return { role: join ? 'guest' : 'host', code, close, send: d => conn?.open && conn.send(d) };
}
