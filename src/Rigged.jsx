import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { MOVES } from './game';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const URL_ = '/models/fighter.glb';
let moves; fetch('/models/moves.json').then(r => r.json()).then(j => { moves = j; }).catch(() => {});
// [start, impact, end] seconds inside the fist-fight motion
const CUTS = { jab: [1.15, 1.57, 2], cross: [2.3, 2.73, 3], right: [.25, .5, .8], hit: [2.95, 3.15, 3.35] };
// which motion file, and what time in it
function pick(a, T) {
  if (!a) return null;
  if (a.state === 'special' && moves.combo) return { frames: moves.combo.frames, t: .35 + 1.4 * a.t / MOVES.special.dur };
  if (a.state === 'down' && !a.thrown && moves.ko) return { frames: moves.ko.frames, hy: moves.ko.hy, t: Math.min(3.6, 1.9 + a.t * 1.4) };
  const t = sample(a, T);
  return typeof t === 'number' ? { frames: moves.frames, t } : null;
}
function sample(a, T) {
  if (!a) return null;
  const s = a.state, m = MOVES[s];
  if (s === 'idle') return (T * .25) % .5 < .25 ? (T * .25) % .5 : .5 - (T * .25) % .5;
  const cut = s === 'punch' ? CUTS[['right', 'jab', 'cross'][a.n % 3]] : s === 'hit' && a.part === 'body' ? CUTS.hit : null;
  if (!cut) return null;
  const [start, peak, end] = cut, hit = m.hit || m.dur / 2;
  return a.t < hit ? start + (peak - start) * a.t / hit : peak + (end - peak) * Math.min(1, (a.t - hit) / (m.dur - hit));
}
const std = (color, roughness = .5) => new THREE.MeshStandardMaterial({ color, roughness });
const add = (bone, geo, mat, pos, scale) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (scale) m.scale.set(...scale); m.castShadow = true; bone.add(m); };

function dress(scene, look) {
  const model = clone(scene), bone = n => model.getObjectByName('mixamorig' + n);
  if (look.model) { // imported boxer: already wears its gloves, shorts and shoes
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model), rest = [];
    model.traverse(o => o.isBone && rest.push([o, o.quaternion.clone(), o.position.clone(), o.getWorldQuaternion(new THREE.Quaternion()), o.quaternion.clone()]));
    return { model, bone, rest, k: 1.95 * (look.tall || 1) / (b.max.y - b.min.y) };
  }
  const kit = { Ch42_Shirt: look.female ? look.bottom : look.trim, Ch42_Shorts: look.bottom, Ch42_Sneakers: look.boots };
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    o.material = o.material.clone();
    if (/Body/.test(o.name)) { const s = new THREE.Color(look.skin), base = new THREE.Color('#c79a80'); o.material.color.setRGB(Math.min(1, s.r / base.r), Math.min(1, s.g / base.g), Math.min(1, s.b / base.b)); o.material.roughness = .48; }
    if (/Hair/.test(o.name)) o.material.color.set(look.hair).multiplyScalar(4);
    if (kit[o.name]) { o.material.map = null; o.material.color.set(kit[o.name]); }
  });
  const box = new THREE.Box3().setFromObject(model), k = 1.95 * (look.tall || 1) / (box.max.y - box.min.y);
  const glove = std(look.glove, .28), white = std('#eeeeee', .7), boot = std(look.boots, .45);
  for (const side of ['Left', 'Right']) {
    const hand = bone(side + 'Hand'), shin = bone(side + 'Leg'), len = bone(side + 'Foot').position.length();
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) bone(side + 'Hand' + f + '1')?.scale.setScalar(.05);
    add(hand, new THREE.SphereGeometry(8, 24, 18), glove, [0, 9, 0], [1, 1.25, .9]);
    add(hand, new THREE.CapsuleGeometry(2.8, 5, 4, 10), glove, [side === 'Left' ? -6 : 6, 6, 3]);
    add(hand, new THREE.CylinderGeometry(5, 4.5, 9, 20), white, [0, 0, 0]);
    add(shin, new THREE.CylinderGeometry(6, 5, len * .42, 20), boot, [0, len * .8, 0]);
    for (let i = 0; i < 5; i++) add(shin, new THREE.BoxGeometry(4.5, .5, .5), white, [0, len * (.64 + i * .075), 5.9 - i * .15]);
  }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = look.trim; g.fillRect(0, 0, 1024, 64); g.fillStyle = look.bottom; g.font = '900 46px Impact'; g.textAlign = 'center'; g.fillText(look.name.toUpperCase(), 512, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  add(bone('Hips'), new THREE.CylinderGeometry(15.5, 16, 6, 40, 1, true, Math.PI), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }), [0, 7, 0], [1, 1, .78]);
  model.updateMatrixWorld(true);
  if (look.female && look.hairStyle === 'pony') {
    const head = bone('Head'), mat = std(new THREE.Color(look.hair), .8);
    add(head, new THREE.SphereGeometry(5.5, 16, 12), mat, [0, 14, -11]);
    add(head, new THREE.CapsuleGeometry(3.5, 24, 6, 12), mat, [0, 1, -15], [1, 1, .8]);
  } else if (look.female) { // long hair and a slimmer build
    const head = bone('Head'), mat = std(new THREE.Color(look.hair), .8);
    add(head, new THREE.SphereGeometry(10, 24, 18), mat, [0, 9, -4], [1.05, 1.1, .85]);
    add(head, new THREE.SphereGeometry(5.5, 16, 12), mat, [0, 15, -11]);
    add(head, new THREE.CapsuleGeometry(4, 20, 6, 12), mat, [0, 2, -14], [1, 1, .8]);
    for (const x of [-1, 1]) add(head, new THREE.CapsuleGeometry(3.6, 20, 6, 12), mat, [x * 9.2, 0, -1], [.85, 1, 1.25]);
  }
  const rest = []; model.traverse(o => o.isBone && rest.push([o, o.quaternion.clone(), o.position.clone(), o.getWorldQuaternion(new THREE.Quaternion()), o.quaternion.clone()]));
  return { model, bone, rest, k };
}

const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q1 = new THREE.Quaternion(), pq = new THREE.Quaternion(), euler = new THREE.Euler();
// apply a rotation given in the fighter's own space to one bone
function turn(bone, delta) { bone.parent.getWorldQuaternion(pq); bone.quaternion.premultiply(pq).premultiply(delta).premultiply(pq.invert()); bone.updateMatrixWorld(true); }
// point a limb segment along an angle, whatever the bone's local axes are
function aim(bone, child, rx, rz, facing) {
  a.setFromMatrixPosition(bone.matrixWorld); b.setFromMatrixPosition(child.matrixWorld).sub(a).normalize();
  v.set(0, -1, 0).applyEuler(euler.set(rx, 0, rz)).applyQuaternion(facing);
  turn(bone, q1.setFromUnitVectors(b, v));
}

export default function Rigged({ look, drive }) {
  const { scene, animations } = useGLTF(look.model || URL_), root = useRef(), pivot = useRef(), cur = useRef({});
  const rig = useMemo(() => dress(scene, look), [scene, look.model, look.skin, look.hair, look.bottom, look.boots, look.glove, look.trim, look.name, look.tall]);
  const mixer = useMemo(() => { const m = new THREE.AnimationMixer(rig.model); if (animations[0]) m.clipAction(animations[0]).play(); return m; }, [rig]);
  useFrame(({ clock }, dt) => {
    const d = drive(clock.elapsedTime), c = cur.current, e = 1 - Math.exp(-dt * 28), { bone, rest } = rig;
    for (const k in d.q) c[k] = (c[k] ?? d.q[k]) + (d.q[k] - (c[k] ?? d.q[k])) * e;
    root.current.position.set(d.x, .5, d.z); root.current.rotation.y = d.yaw + (d.q.spin || 0); c.tilt -= Math.round((c.tilt - d.q.tilt) / 6.283) * 6.283;
    pivot.current.rotation.x = c.tilt; pivot.current.rotation.z = c.roll || 0; pivot.current.position.y = 1 + c.y;
    rest.forEach(([o, quat, pos]) => { o.quaternion.copy(quat); o.position.copy(pos); });
    if (d.taunt && !look.model) { mixer.update(dt); const h = bone('Hips'), r = rest.find(x => x[0] === h)[2]; h.position.x = r.x; h.position.z = r.z; }
    root.current.updateMatrixWorld(true);
    if (!d.taunt || look.model) {
      const facing = pivot.current.getWorldQuaternion(new THREE.Quaternion());
      turn(bone('Spine'), new THREE.Quaternion().setFromEuler(euler.set(c.lean, c.twist, 0)).premultiply(facing).multiply(facing.clone().invert()));
      for (const [S, s, x] of [['Left', 'L', 1], ['Right', 'R', -1]]) {
        const splay = x * .22 + (c['z' + s] || 0);
        aim(bone(S + 'Arm'), bone(S + 'ForeArm'), c['s' + s], splay, facing);
        aim(bone(S + 'ForeArm'), bone(S + 'Hand'), c['s' + s] + c['e' + s], -x * .15 + (d.q['w' + s] || 0), facing);
        aim(bone(S + 'UpLeg'), bone(S + 'Leg'), c['h' + s], x * .09 + (c['zh' + s] || 0), facing);
        aim(bone(S + 'Leg'), bone(S + 'Foot'), c['h' + s] + c['k' + s], x * .05 + (c['zh' + s] || 0), facing);
      }
    }
    const clip = !d.taunt && moves ? pick(d.a, clock.elapsedTime) : null;
    if (clip) {
      if (clip.hy) { pivot.current.rotation.x = pivot.current.rotation.z = 0; root.current.updateMatrixWorld(true); }
      const i30 = Math.min(clip.frames.length - 1, Math.round(clip.t * 30)), frame = clip.frames[i30], facing = pivot.current.getWorldQuaternion(new THREE.Quaternion());
      moves.names.forEach((n, i) => {
        if (d.a.moving && /Hips|Leg|Foot/.test(n)) return; // keep the distance-driven step cycle
        const o = bone(n), world = new THREE.Quaternion().fromArray(frame[i]).normalize().multiply(rest.find(x => x[0] === o)[3]).premultiply(facing);
        o.quaternion.copy(o.parent.getWorldQuaternion(pq).invert().multiply(world)); o.updateMatrixWorld(true);
      });
      if (clip.hy) { // follow the recorded hip height down to the canvas
        const y = n => a.setFromMatrixPosition(bone(n).matrixWorld).y;
        const standing = 1.0 * (look.tall || 1);
        pivot.current.position.y += .55 + Math.max(.1, clip.hy[i30]) * standing - y('Hips');
      }
    }
    const blend = 1 - Math.exp(-dt * 28); // crossfade from the previous pose
    rest.forEach(r => { r[4].slerp(r[0].quaternion, blend); r[0].quaternion.copy(r[4]); });
    root.current.updateMatrixWorld(true);
    if (!clip?.hy && d.state !== 'getup' && d.state !== 'dodge' && Math.abs(c.tilt) < .1 && c.y < .05) { // keep the standing foot on the canvas
      const low = Math.min(...['LeftToeBase', 'RightToeBase'].map(n => a.setFromMatrixPosition(bone(n).matrixWorld).y));
      pivot.current.position.y += .53 - low;
    }
    if (d.a) { // publish where the gloves, feet and body are, for hit detection
      bone('Head').scale.setScalar(d.a.noHead ? .001 : 1);
      root.current.updateMatrixWorld(true);
      const at = n => new THREE.Vector3().setFromMatrixPosition(bone(n).matrixWorld);
      d.a.tips = { hand: [at('LeftHandMiddle1'), at('RightHandMiddle1')], foot: [at('LeftToeBase'), at('RightToeBase')], elbow: [at('LeftForeArm'), at('RightForeArm')] };
      d.a.zones = [[at('Head'), .27, 'head'], [at('Spine2'), .37, 'body'], [at('Hips'), .33, 'body']];
    }
  });
  return <group ref={root}><group ref={pivot}><group position-y={-1} scale={look.female ? [rig.k * .9, rig.k, rig.k * .93] : rig.k}><primitive object={rig.model} /></group></group></group>;
}
useGLTF.preload(URL_);
