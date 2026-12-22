// The room itself: walls, window and evening light, bed, rug, plant, curtains, the name on the wall.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { W, D, H, SUN_DIR, std, phys, box, rbox, cyl, sphere, group, place, interactive, clamp } from './kit.js';
import { floorTex, warmWoodTex, noiseTex, weaveTex, quiltTex, furTex, skyTex, aoTex, blobTex, canvasTex, loadTex, rnd, rr } from './tex.js';
import { BED_ART, WALL_SUB, byId } from '../data.js';

export const WIN = { x0: 2.2, x1: 3.3, y0: 1.0, y1: 2.2 };
// The name on the back wall: centre, baseline of its lower line, width of the block, space between the two lines,
// and the height of a capital in the small line under it.
export const NAME = { x: 1.08, y: 1.72, w: 1.24, gap: .055, sub: .054 };

export function buildRoom(scene, { mobile, api }) {
  const R = { tick: [], lights: {} };
  const noise = noiseTex(256, .55, [6, 6]);

  // ---------- shell ----------
  const ao = aoTex(); ao.channel = 0;
  const wallMat = std({ color: 0x9468c4, roughness: .93, bumpMap: noise, bumpScale: .55, aoMap: ao, aoMapIntensity: .9 });
  const ceilMat = std({ color: 0x8468c8, roughness: 1, aoMap: ao, aoMapIntensity: .9 });
  const fl = floorTex();
  const floorMat = mobile
    ? std({ map: fl.map, roughnessMap: fl.rough, roughness: 1.25, aoMap: ao, aoMapIntensity: .8 })
    : phys({ map: fl.map, roughnessMap: fl.rough, roughness: 1.05, clearcoat: .5, clearcoatRoughness: .2, aoMap: ao, aoMapIntensity: .8 });
  const white = std({ color: 0xf1ebe4, roughness: .62 });

  const T = 0.12;
  const shell = group(scene);
  shell.add(
    box(W + .3, .1, D + .3, floorMat, { x: W / 2, y: -.05, z: D / 2, cast: false }),
    box(W + .3, .1, D + .3, ceilMat, { x: W / 2, y: H + .05, z: D / 2 }),
    // back wall: four blocks round the window (they stop the sun), faced with one smooth sheet
    box(WIN.x0, H, T, wallMat, { x: WIN.x0 / 2, y: H / 2, z: -T / 2 - .012 }),
    box(W - WIN.x1, H, T, wallMat, { x: (W + WIN.x1) / 2, y: H / 2, z: -T / 2 - .012 }),
    box(WIN.x1 - WIN.x0, WIN.y0, T, wallMat, { x: (WIN.x0 + WIN.x1) / 2, y: WIN.y0 / 2, z: -T / 2 - .012 }),
    box(WIN.x1 - WIN.x0, H - WIN.y1, T, wallMat, { x: (WIN.x0 + WIN.x1) / 2, y: (H + WIN.y1) / 2, z: -T / 2 - .012 }),
    box(T, H, D + .3, wallMat, { x: -T / 2, y: H / 2, z: D / 2, cast: false }),
    box(T, H, D + .3, wallMat, { x: W + T / 2, y: H / 2, z: D / 2 }),          // this one stops the sun too
    box(W + .3, H, T, wallMat, { x: W / 2, y: H / 2, z: D + T / 2, cast: false }),
    // skirting boards
    box(WIN.x0, .09, .018, white, { x: WIN.x0 / 2, y: .045, z: .009, cast: false }),
    box(.018, .09, D, white, { x: .009, y: .045, z: D / 2, cast: false }),
    box(.018, .09, D, white, { x: W - .009, y: .045, z: D / 2, cast: false }),
    box(W, .09, .018, white, { x: W / 2, y: .045, z: D - .009, cast: false }),
  );

  { // the smooth face of the back wall, with the window cut out
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(0, H); s.lineTo(0, 0);
    const hole = new THREE.Path(); hole.moveTo(WIN.x0, WIN.y0); hole.lineTo(WIN.x0, WIN.y1); hole.lineTo(WIN.x1, WIN.y1); hole.lineTo(WIN.x1, WIN.y0); hole.lineTo(WIN.x0, WIN.y0);
    s.holes.push(hole);
    const g = new THREE.ShapeGeometry(s);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W, p.getY(i) / H);
    const face = new THREE.Mesh(g, wallMat); face.receiveShadow = true;
    shell.add(face);
  }
  // soft dark patches where furniture meets the floor
  const blob = blobTex();
  const shade = (parent, x, z, w, d, o = .5) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x0a0414, alphaMap: blob, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); m.renderOrder = 1; parent.add(m); return m; };
  shade(scene, 1.075, .5, 2.4, 1.4, .5); shade(scene, 2.87, 1.15, 2.0, 2.8, .55); shade(scene, .42, 3.72, .8, .8, .45); shade(scene, 1.9, 1.0, .65, .55, .45);
  R.shade = shade;

  // ---------- window: wooden frame, four panes, deep sill ----------
  const wood = std({ map: warmWoodTex(), roughness: .5 });
  const ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wx = (WIN.x0 + WIN.x1) / 2, wy = (WIN.y0 + WIN.y1) / 2;
  const win = group(scene);
  win.add(
    box(ww + .14, .075, .2, wood, { x: wx, y: WIN.y1 + .012, z: -.04 }),
    box(ww + .14, .075, .2, wood, { x: wx, y: WIN.y0 - .012, z: -.04 }),
    box(.075, wh + .1, .2, wood, { x: WIN.x0 - .012, y: wy, z: -.04 }),
    box(.075, wh + .1, .2, wood, { x: WIN.x1 + .012, y: wy, z: -.04 }),
    box(.045, wh, .05, wood, { x: wx, y: wy, z: -.06 }),
    box(ww, .045, .05, wood, { x: wx, y: wy + .14, z: -.06 }),
    rbox(ww + .3, .05, .3, .016, wood, { x: wx, y: WIN.y0 - .05, z: .1 }),
  );
  // little succulent on the sill
  const pot = group(win, { x: WIN.x0 + .3, y: WIN.y0 - .025, z: .14 });
  pot.add(cyl(.045, .035, .07, white, { y: .035 }));
  const succ = std({ color: 0x5f9d58, roughness: .6 });
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    pot.add(place(new THREE.Mesh(new THREE.ConeGeometry(.014, .07, 6), succ), { x: Math.cos(a) * .02, y: .1, z: Math.sin(a) * .02, rz: -Math.cos(a) * .5, rx: Math.sin(a) * .5 }));
  }
  pot.add(place(new THREE.Mesh(new THREE.ConeGeometry(.014, .08, 6), succ), { y: .11 }));

  // sky beyond the glass: his sunset by day, stars by night, cross-faded by the switch
  const skyDay = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.2), new THREE.MeshBasicMaterial({ map: loadTex('assets/img/room/sky-sunset.jpg'), fog: false }));
  skyDay.position.set(4.0, 2.0, -3);
  const skyNight = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.2), new THREE.MeshBasicMaterial({ map: skyTex(true), transparent: true, opacity: 0, fog: false }));
  skyNight.position.set(4.0, 2.0, -2.98);
  scene.add(skyDay, skyNight);
  R.skyDay = skyDay; R.skyNight = skyNight;

  // ---------- curtains ----------
  const curtainMat = std({ color: 0xd8432a, roughness: .82, side: THREE.DoubleSide, bumpMap: weaveTex([30, 60]), bumpScale: .4, emissive: 0x8a1c06, emissiveIntensity: .3 });
  const tieMat = std({ color: 0xead9b6, roughness: .8 });
  const top = 2.4;
  function curtain(fixedX, dir, topW) {
    const g = new THREE.PlaneGeometry(1, 1, 80, 48);
    const p = g.attributes.position;
    const bottom = .06, vt = .47;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + .5, v = .5 - p.getY(i);
      const s = (t) => t * t * (3 - 2 * t);
      const wdt = v < vt ? THREE.MathUtils.lerp(topW, .11, s(v / vt)) : THREE.MathUtils.lerp(.11, .27, s((v - vt) / (1 - vt)));
      const amp = .012 + .032 * (wdt / topW);
      p.setXYZ(i, fixedX + dir * u * wdt, THREE.MathUtils.lerp(top, bottom, v), .1 + Math.sin(u * Math.PI * 9) * amp + Math.sin(u * 23 + v * 3) * .004);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, curtainMat);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    scene.add(rbox(.15, .05, .1, .022, tieMat, { x: fixedX + dir * .06, y: top - (top - bottom) * vt, z: .1 }));
  }
  curtain(1.98, 1, .52);
  curtain(W - .03, -1, .47);
  const rodMat = std({ color: 0xb06a3a, roughness: .4 });
  scene.add(cyl(.014, .014, W - 1.82, rodMat, { x: (W + 1.86) / 2, y: top + .02, z: .1, rz: Math.PI / 2 }, 12));
  scene.add(sphere(.026, rodMat, { x: 1.9, y: top + .02, z: .1 }));

  // ---------- bed ----------
  const bed = group(scene);
  const sheet = std({ color: 0xf4efe9, roughness: .95, bumpMap: weaveTex([24, 24]), bumpScale: .25 });
  const bx = 2.87, bedTop = .555;
  bed.add(
    rbox(1.46, 1.0, .07, .035, wood, { x: bx, y: .5, z: .075 }),
    box(1.44, .22, 2.12, wood, { x: bx, y: .13, z: 1.14 }),
    rbox(1.4, .26, 2.06, .07, sheet, { x: bx, y: .37, z: 1.15 }),
    rbox(1.475, .075, .32, .036, sheet, { x: bx - .005, y: bedTop + .012, z: .84 }),                 // sheet folded back over the duvet
    rbox(.6, .17, .4, .08, sheet, { x: bx - .37, y: .62, z: .34, rx: -.42 }),
    rbox(.6, .17, .4, .08, sheet, { x: bx + .37, y: .62, z: .34, rx: -.42 }),
    rbox(.4, .4, .14, .066, std({ color: 0xe8632e, roughness: .9, bumpMap: weaveTex([10, 10]), bumpScale: .4 }), { x: bx - .02, y: .71, z: .47, rx: -.5, rz: .06 }),
  );
  { // quilted duvet: flat on top, rolling over the side and the foot of the bed, puffed up in every square
    const x0 = bx - .715, wTop = 1.44, z0 = .92, lTop = 1.3, dropL = .36, dropF = .38, rad = .065, cells = 5, seg = mobile ? 40 : 64;
    const g = new THREE.PlaneGeometry(1, 1, seg, seg), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) + .5, b = .5 - p.getY(i);
      const sx = -dropL + a * (wTop + dropL), sz = b * (lTop + dropF);
      const ux = Math.max(0, -sx), uz = Math.max(0, sz - lTop), u = Math.hypot(ux, uz);
      const ex = x0 + Math.max(sx, 0), ez = z0 + Math.min(sz, lTop);
      const puff = .024 * Math.pow(Math.abs(Math.sin(Math.PI * a * cells) * Math.sin(Math.PI * b * cells)), .55);
      if (u === 0) p.setXYZ(i, ex, bedTop + puff, ez);
      else {
        const dx = -ux / u, dz = uz / u, arc = Math.PI * rad / 2, ang = Math.min(u / rad, Math.PI / 2);
        const out = u < arc ? rad * Math.sin(ang) : rad + (u - arc) * .1, down = u < arc ? rad * (1 - Math.cos(ang)) : rad + (u - arc);
        const side = Math.sin(ang) * puff;
        p.setXYZ(i, ex + dx * (out + side), bedTop - down + Math.cos(ang) * puff, ez + dz * (out + side));
      }
      uv.setXY(i, a, b);
    }
    g.computeVertexNormals();
    const quilt = quiltTex(cells, cells);
    const duvetMat = mobile
      ? std({ color: 0x4d35b0, roughness: .9, bumpMap: quilt, bumpScale: 2.4, side: THREE.DoubleSide })
      : phys({ color: 0x4d35b0, roughness: .88, bumpMap: quilt, bumpScale: 2.4, sheen: 1, sheenColor: new THREE.Color(0x9a86ff), sheenRoughness: .45, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, duvetMat); m.castShadow = true; m.receiveShadow = true;
    bed.add(m);
  }
  // his designs, lying on the bed (mostly self-lit so the window light cannot wash them out)
  const artGroup = group(bed);
  const paper = std({ color: 0xfaf7f2, roughness: .9 });
  const spots = [[2.5, 1.55, .3], [2.82, 1.25, -.18], [3.14, 1.62, .12], [2.72, 1.9, -.35], [3.2, 1.2, .4]];
  BED_ART.forEach((id, i) => {
    const item = byId(id); if (!item) return;
    const [x, z, rot] = spots[i];
    const tex = loadTex(item.card);
    const g = group(artGroup, { x, y: bedTop + .028 + i * .0016, z, rx: -Math.PI / 2, rz: rot });
    g.add(place(new THREE.Mesh(new THREE.PlaneGeometry(.215, .265), paper), { cast: false }));
    g.add(place(new THREE.Mesh(new THREE.PlaneGeometry(.196, .245), std({ map: tex, color: 0x777777, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .5, roughness: .8 })), { z: .001, cast: false }));
    interactive(g, { label: item.title, cursor: 'Open', onClick: () => api.openViewer([item], 0), lift: .03 });
  });
  // books + pencil
  const books = group(bed, { x: 3.28, y: bedTop + .026, z: 2.0, ry: .35 });
  [[0x2e2a4f, .03], [0xf0c14b, .026], [0xe8e2da, .022]].forEach(([c, t], i) => {
    books.add(rbox(.17 - i * .012, t, .235 - i * .01, .006, std({ color: c, roughness: .7 }), { y: .016 + i * .028, ry: i * .18 }));
  });
  interactive(books, { label: 'Anime', cursor: 'Open', onClick: () => api.focus('anime'), lift: .03, pin: [0, .14, 0] });
  const pencil = group(bed, { x: 2.98, y: bedTop + .034, z: 1.45, ry: .9 });
  pencil.add(cyl(.005, .005, .15, std({ color: 0xf2b632, roughness: .5 }), { rz: Math.PI / 2 }, 8));
  pencil.add(place(new THREE.Mesh(new THREE.ConeGeometry(.005, .018, 8), std({ color: 0xe9cfa6 })), { x: .084, rz: -Math.PI / 2 }));
  R.bed = bed;

  // ---------- rug (shell fur) ----------
  const rug = group(scene, { x: 1.1, y: 0, z: 1.78 });
  const fur = furTex();
  const layers = mobile ? 7 : 14;
  rug.add(place(new THREE.Mesh(new THREE.CircleGeometry(.79, 56), std({ color: 0x5e4a9e, roughness: 1 })), { y: .003, rx: -Math.PI / 2, cast: false }));
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const m = new THREE.Mesh(new THREE.CircleGeometry(.79 - t * .012, 56), std({
      color: new THREE.Color(0x6f59b4).lerp(new THREE.Color(0xc2b0f2), t), roughness: 1,
      alphaMap: fur, alphaTest: .2 + t * .62,
    }));
    place(m, { y: .006 + t * .034, rx: -Math.PI / 2, cast: false });
    rug.add(m);
  }
  R.rug = rug;

  // ---------- plant: broad glossy leaves on arching stems ----------
  const plant = group(scene, { x: .42, y: 0, z: 3.72 });
  plant.add(cyl(.17, .13, .3, std({ color: 0xece4da, roughness: .7 }), { y: .15 }));
  plant.add(cyl(.155, .155, .02, std({ color: 0x2b1a12, roughness: 1 }), { y: .295 }));
  const leafGeo = new THREE.PlaneGeometry(1, 1, 6, 12);
  { const p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i) + .5;
      const prof = Math.pow(Math.sin(Math.PI * Math.pow(v, .78)), .85) * (1 - .22 * v);
      const x = u * .25 * prof;
      p.setXYZ(i, x, v * .46 - v * v * .05, -v * v * .13 + Math.abs(x) * .42 - Math.abs(x) * Math.abs(x) * 1.1);
    }
    leafGeo.computeVertexNormals(); }
  const leafMats = [0x3b8a47, 0x2f7440, 0x46964e].map(c => (mobile ? std : phys)({ color: c, roughness: .38, side: THREE.DoubleSide, ...(mobile ? {} : { clearcoat: .35, clearcoatRoughness: .3 }) }));
  const stemMat = std({ color: 0x3c7a3e, roughness: .6 });
  const leaves = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + rr(-.22, .22), reach = rr(.16, .46), hgt = rr(.42, .98);
    const stem = group(plant, { y: .3, ry: a });
    const arm = group(stem);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(reach * .15, hgt * .78, 0), new THREE.Vector3(reach, hgt, 0));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, .0065, 6), stemMat); tube.castShadow = true;
    arm.add(tube);
    const tan = curve.getTangent(1);
    const leaf = new THREE.Mesh(leafGeo, leafMats[i % 3]);
    leaf.rotation.order = 'ZYX';
    leaf.rotation.set(0, -Math.PI / 2 + rr(-.3, .3), -Math.atan2(tan.x, tan.y) - rr(.25, .6));
    leaf.position.set(reach, hgt, 0);
    leaf.scale.setScalar(rr(.72, 1.12));
    leaf.castShadow = true; leaf.receiveShadow = true;
    arm.add(leaf);
    leaves.push({ arm, ph: rnd() * 6 });
  }
  R.tick.push((t) => leaves.forEach(l => { l.arm.rotation.z = Math.sin(t * .7 + l.ph) * .016; }));
  interactive(plant, { label: 'Still alive 🌱', onClick: () => api.say('Watered on Tuesdays. Mostly.') });

  // ---------- backpack ----------
  const bag = group(scene, { x: 1.9, y: 0, z: 1.0, ry: -.35 });
  const bagMat = std({ color: 0x2f5b4a, roughness: .85, bumpMap: weaveTex([14, 14]), bumpScale: .5 });
  bag.add(rbox(.3, .42, .17, .07, bagMat, { y: .21 }));
  bag.add(rbox(.24, .17, .06, .03, std({ color: 0x24493b, roughness: .85 }), { y: .14, z: .1 }));
  bag.add(rbox(.1, .03, .02, .01, std({ color: 0xe8a13a, roughness: .6 }), { y: .34, z: .09 }));
  bag.add(new THREE.Mesh(new THREE.TorusGeometry(.045, .01, 8, 20, Math.PI), std({ color: 0x1d3a2f, roughness: .8 })).translateY(.42));

  // ---------- the name on the wall: two lines of solid letters, each fitted to the same width; neon by night ----------
  const nameMat = (mobile ? std : phys)({ color: 0xf7f2ec, roughness: .4, emissive: 0xff8fd0, emissiveIntensity: 0, ...(mobile ? {} : { clearcoat: .4, clearcoatRoughness: .25 }) });
  const letters = [];
  R.nameMat = nameMat; R.nameIn = 1;

  // the line under it: a different voice. Small italic serif in warm gold, written on from left to right,
  // with the colour drifting through it and a glint that crosses every few seconds.
  const subU = {
    map: { value: null }, time: { value: 0 }, reveal: { value: 1 }, gain: { value: 1 },
    colA: { value: new THREE.Color(0xffd27a) }, colB: { value: new THREE.Color(0xff9a5c) }, colAmp: { value: new THREE.Color(0xfff1dc) },
  };
  const subMat = new THREE.ShaderMaterial({
    uniforms: subU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D map; uniform float time, reveal, gain; uniform vec3 colA, colB, colAmp; varying vec2 vUv;
      void main() {
        vec4 t = texture2D(map, vUv);
        float a = max(t.r, t.g);                                   // red = the words, green = the "&"
        float edge = vUv.x + (vUv.y - .5) * .08;                   // a slightly slanted sweep, like the italic
        float pen = reveal * 1.16 - .08;
        float written = 1. - smoothstep(pen - .05, pen, edge);
        float tip = smoothstep(.07, 0., abs(edge - pen)) * step(reveal, .995) * step(.005, reveal);
        float glint = smoothstep(.11, 0., abs(edge - (fract(time / 4.6) * 2.2 - .6)));
        vec3 col = mix(colA, colB, .5 + .5 * sin(vUv.x * 5. - time * .9));
        col = mix(col, colAmp, t.g / max(a, .001));
        col += (glint * .5 + tip * .9) * vec3(1., .95, .86);
        gl_FragColor = vec4(col * gain, a * written);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  R.subU = subU;
  const subMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), subMat);
  subMesh.visible = false; subMesh.renderOrder = 2;
  subMesh.onBeforeRender = () => { subU.time.value = performance.now() / 1000; };
  scene.add(subMesh);
  const drawSub = () => {
    const [first, ...rest] = WALL_SUB, words = [first, ...rest.flatMap(w => ['&', w])];
    const px = 168, face = `italic 600 ${px}px "Playfair Display", Georgia, "Times New Roman", serif`;
    const probe = document.createElement('canvas').getContext('2d'); probe.font = face;
    const space = px * .3, widths = words.map(w => probe.measureText(w).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + space * (words.length - 1);
    const cw = Math.ceil(total + px * .5), ch = Math.ceil(px * 1.5);
    const old = subU.map.value;
    subU.map.value = canvasTex(cw, ch, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); g.font = face; g.textBaseline = 'alphabetic';
      let x = (cw - total) / 2;
      words.forEach((w, i) => { g.fillStyle = w === '&' ? '#0f0' : '#f00'; g.fillText(w, x, ch * .68); x += widths[i] + space; });
    }, { srgb: false });   // a plain mask, not a colour picture
    if (old) old.dispose();
    const m = NAME.sub / (px * .7);   // metres per pixel: NAME.sub is the height of a capital letter on the wall
    subMesh.scale.set(cw * m, ch * m, 1);
    subMesh.position.set(NAME.x, NAME.y - NAME.sub * 2.55 + (.68 - .5) * ch * m, .014);
  };
  drawSub();
  if (document.fonts && document.fonts.load) document.fonts.load('italic 600 168px "Playfair Display"').then(drawSub, () => {});

  // k: 0 hidden → 1 all on the wall: the letters land one after another, then the small line is written under them
  R.setName = (k) => {
    R.nameIn = k;
    const kn = clamp(k / .8, 0, 1);
    letters.forEach((l, i) => { const e = clamp(kn * (letters.length + 3) - i, 0, 3) / 3, s = e === 0 ? 0 : 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2); l.visible = e > 0; l.scale.setScalar(Math.max(.001, s)); l.position.z = .004 + (1 - e) * .12; });
    subU.reveal.value = clamp((k - .72) / .28, 0, 1); subMesh.visible = k > .72;
  };
  const LINES = ['RONAK', 'BISHT'], TEXT = LINES.join(' ');
  new FontLoader().load('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json', (font) => {
    const d = font.data, track = .045, adv = (ch) => (d.glyphs[ch] || d.glyphs['?']).ha / d.resolution;
    const probe = new TextGeometry('H', { font, size: 1, depth: .01 }); probe.computeBoundingBox();
    const capK = probe.boundingBox.max.y; probe.dispose();   // height of a capital, for a letter size of 1
    const sizes = LINES.map(line => NAME.w / [...line].reduce((sum, ch) => sum + adv(ch) + track, -track));
    const base = LINES.map((_, i) => NAME.y + sizes.slice(i + 1).reduce((sum, sz) => sum + sz * capK + NAME.gap, 0));   // the last line sits on NAME.y
    LINES.forEach((line, li) => {
      const size = sizes[li];
      let x = NAME.x - NAME.w / 2;
      [...line].forEach((ch) => {
        const a = adv(ch) * size;
        const g = new TextGeometry(ch, { font, size, depth: .034, curveSegments: 8, bevelEnabled: true, bevelThickness: .006, bevelSize: .004, bevelSegments: 3 });
        g.translate(-a / 2, 0, .005);
        const m = new THREE.Mesh(g, nameMat); m.castShadow = true; m.receiveShadow = true;
        m.position.set(x + a / 2, base[li], .004);
        scene.add(m); letters.push(m);
        x += a + track * size;
      });
    });
    R.setName(R.nameIn);
    if (R.onName) R.onName();
  }, undefined, () => { // no font: paint the name flat on the wall instead
    const tex = canvasTex(2048, 420, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 300px Geist, system-ui, sans-serif'; g.fillText(TEXT, w / 2, h * .78); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.62 * 420 / 2048), std({ map: tex, transparent: true, roughness: .9, alphaTest: .03 }));
    m.position.set(NAME.x, NAME.y + .16, .004); scene.add(m);
  });

  // ---------- lights: one low sun through the window, one soft warm key from the window, purple air ----------
  RectAreaLightUniformsLib.init();
  const sun = new THREE.DirectionalLight(0xffc8a0, 5);
  const mid = new THREE.Vector3(W / 2, H / 2, D / 2);
  sun.position.copy(mid).addScaledVector(SUN_DIR, -7);
  sun.target.position.copy(mid);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1536 : 4096, mobile ? 1536 : 4096);
  Object.assign(sun.shadow.camera, { left: -3.45, right: 3.45, top: 3.45, bottom: -3.45, near: .5, far: 14 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .012;
  scene.add(sun, sun.target);

  const key = new THREE.SpotLight(0xffc9b4, 16, 0, 1.15, 1, .9);
  key.position.set(wx, WIN.y1 - .22, .16);
  key.target.position.set(1.2, .6, 2.0);
  if (!mobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = .25; key.shadow.camera.far = 7;
    key.shadow.bias = -.0025; key.shadow.normalBias = .03;
  }
  scene.add(key, key.target);

  const hemi = new THREE.HemisphereLight(0xf2d6f4, 0xc090a8, 1.5);
  scene.add(hemi);

  // a little of the curtain's red spilling on the wall beside it
  const spill = new THREE.PointLight(0xff5a3a, .15, 2.6, 1.4);
  spill.position.set(W - .3, 1.45, .55);
  scene.add(spill);

  R.lights = { sun, key, hemi, spill };
  return R;
}
