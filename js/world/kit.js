// Small helpers shared by the room builders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const W = 3.6, D = 4.4, H = 2.7;          // room size in metres (x, z, y)
export const SUN_DIR = new THREE.Vector3(-2.75, -1.25, 3.0).normalize(); // the way sunlight travels: in through the window, down to the front-left floor

export const std = (o) => new THREE.MeshStandardMaterial(o);
export const phys = (o) => new THREE.MeshPhysicalMaterial(o);

export function place(m, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, recv = true } = {}) {
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
export const box = (w, h, d, mat, o) => place(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), o);
export const rbox = (w, h, d, r, mat, o) => place(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat), o);
export const cyl = (r1, r2, h, mat, o, seg = 28) => place(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat), o);
export const sphere = (r, mat, o) => place(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat), o);

export function group(parent, o = {}) {
  const g = new THREE.Group();
  g.position.set(o.x || 0, o.y || 0, o.z || 0);
  g.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
  if (parent) parent.add(g);
  return g;
}

// A plane with rounded corners (for screens, cards, notes).
export function roundedPlane(w, h, r, seg = 6) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, seg);
  // uv 0..1 across the plane
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
  return g;
}

// Things the visitor can hover and click.
export const hot = [];
export function interactive(obj, def) {
  obj.userData.hot = def;
  def.object = obj;
  hot.push(def);
  return def;
}
export function removeHot(def) { const i = hot.indexOf(def); if (i >= 0) hot.splice(i, 1); if (def && def.object) delete def.object.userData.hot; }
export function findHot(o) {
  while (o) { if (o.userData && o.userData.hot) return o.userData.hot; o = o.parent; }
  return null;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
