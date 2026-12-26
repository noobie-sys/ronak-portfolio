// The room video is the background. One small scroll plays it to the next section, where it stops and the live layer comes in.
import { Film, LightFilm, Loop } from './player.js?v=2';
import { VIDEOS, DESIGNS, CASES, SERVICES, REVIEWS, TOOLS, BRANDS, STORY, LINES, LOGOS, LINKS, EMAIL, PHONE, HELLO } from './data.js?v=10';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, mod = (a, n) => ((a % n) + n) % n;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10), wait = ms => new Promise(r => setTimeout(r, ms));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const aboutPhotos = () => $$('#photo img').forEach(x => { if (x.dataset.src) { x.src = x.dataset.src; delete x.dataset.src; } });
const data = await (await fetch('film/film.json', { cache: 'no-cache' })).json();
const canvas = $('#film'), small = matchMedia('(hover: none)').matches || !!navigator.connection?.saveData, sharp = !new URLSearchParams(location.search).has('light') && await Film.can(data);
const film = sharp ? new Film(canvas, $('#stops'), data, small) : new LightFilm(canvas, $('#stops'), data, 'low', small);
const S = data.stops.map(s => s.frame), NAMES = ['', 'home', 'reels', 'designs', 'toolkit', 'about', 'story', 'contact', 'end'], LAST = S.length - 1;
const FOCUS = [960, 950, 960, 960, 960, 1222, 960, 700, 960];     // what stays in view when a phone crops the picture
// the design wall has three turns while the camera rests: designs, case studies, services
const WALL = ['designs', 'cases', 'services'], cur = () => here === 3 ? WALL[turnNo] : NAMES[here]; let turnNo = 0;

/* ---------- size ---------- */
let W, H, R, tall, fit, dirty = true;
function size() {
  W = innerWidth; H = innerHeight; tall = W / H < .85; R = 100 * (tall ? Math.min(W / 1080, H / 1700) : Math.min(W / 1920, H / 1080));
  document.documentElement.style.fontSize = R + 'px'; body.classList.toggle('tall', tall);
  const s = Math.max(W / 1920, H / 1080); fit = { s, x: 0, y: (H - 1080 * s) / 2, spare: 1920 * s - W }; dirty = true;
  $('#kit').style.transform = `scale(${Math.min(1, W * .94 / (744 * s))})`;
}

/* ---------- the room in 3D: where a point of the back wall is on the picture ---------- */
// the film has a slight lens curve (it came with the colour grade), so every point laid over it gets the same curve
const bend = (k, x, y) => { if (!data.lens) return [x, y]; const a = (x - 959.5) / 960, b = (y - 539.5) / 960, r = Math.min(data.lens.r2, a * a + b * b), g = data.lens[k], s = g[0] + r * (g[1] + r * (g[2] + r * g[3])); return [959.5 + a * s * 960, 539.5 + b * s * 960]; };
function project(c, [x, y, z]) {
  const [cx, cy, cz, yaw, pit, l] = c, sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), dx = x - cx, dy = y - cy, dz = z - cz;
  const f = -sy * cp * dx + co * cp * dy + sp * dz, r = co * dx + sy * dy, u = sy * sp * dx - co * sp * dy + cp * dz;
  const [px, py] = bend('out', 960 + 540 * r / f * l, 540 - 540 * u / f * l); return [fit.x + px * fit.s, fit.y + py * fit.s, f];
}
function quad(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {      // lays a w × h box onto four corners
  const a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, k = a * e - b * d, g = (c * e - b * f) / k, i = (a * f - c * d) / k;
  return `matrix3d(${(x1 - x0 + g * x1) / w},${(y1 - y0 + g * y1) / w},0,${g / w},${(x3 - x0 + i * x3) / h},${(y3 - y0 + i * y3) / h},0,${i / h},0,0,1,0,${x0},${y0},0,1)`;
}
const pins = [
  { e: $('#screen'), w: 1630, h: 918, x: .93, y: -.21, z: 1.107, m: .697 },
  { e: $('#name'), w: 1160, h: 540, x: .93, y: -.012, z: 1.985, m: 2.24, max: .87 },
  { e: $('#photo'), w: 660, h: 815, x: .93, y: -.02, z: 2.2, m: .44 },
  // the résumé sticky notes: on the corner of the monitor in Contact, and on the desk (phones: on the wall) at the very end
  { e: $('#memo'), w: 300, h: 300, get x() { return tall ? .75 : 1.222; }, y: -.216, get z() { return tall ? 1.11 : .97; }, get m() { return tall ? .185 : .155; }, turn: -.07 },
  { e: $('#memo2'), w: 300, h: 300, get x() { return tall ? .93 : .27; }, get y() { return tall ? 0 : -.565; }, get z() { return tall ? 1.32 : .772; }, get m() { return tall ? .2 : .215; }, turn: .09, get flat() { return !tall; } },
];
// the headline is a fixed size on the wall, but never wider than most of the screen (phones)
function room(p) { const c = data.cams[S[1]], a = project(c, [p.x - .5, p.y, p.z]), b = project(c, [p.x + .5, p.y, p.z]); return Math.min(1, p.max * W / ((b[0] - a[0]) * p.m)); }
function pin(c) {
  for (const p of pins) {
    const k = p.e.id === 'photo' && tall ? .8 : p.max ? room(p) : 1, a = p.m / 2 * k, b = p.m * p.h / p.w / 2 * k;
    const s = Math.sin(p.turn || 0), o = Math.cos(p.turn || 0), q = [[-a, b], [a, b], [a, -b], [-a, -b]].map(([x, z]) => [x * o - z * s, x * s + z * o]).map(([x, z]) => project(c, p.flat ? [p.x + x, p.y + z, p.z] : [p.x + x, p.y, p.z + z]));
    const on = q.every(v => v[2] > .08) && Math.max(...q.map(v => v[0])) > 0 && Math.min(...q.map(v => v[0])) < W && Math.max(...q.map(v => v[1])) > 0 && Math.min(...q.map(v => v[1])) < H;
    if (on) p.e.style.transform = quad(p.w, p.h, q);
    if (on !== p.on) { p.on = on; p.e.style.visibility = on ? 'visible' : 'hidden'; }
  }
}
// the headline, letter by letter, then the purple name tag below it
(() => {
  let n = 0; const row = t => `<div class="row">${[...t].map(c => c === ' ' ? '<i class="sp"></i>' : `<span class="l" style="--i:${n++}">${c}</span>`).join('')}</div>`;
  $('#name').innerHTML = `<div aria-hidden="true">${row('Addicted')}${row('to MOTION')}<div class="tag"><b>Ronak Bisht</b>, AI video editor &amp; designer</div></div>`;
})();

/* ---------- Contact never quite stops: the camera keeps backing away, the words stay on the wall and get smaller with it, and they fade when the camera flies up ---------- */
const FLOW = data.marks;      // pictures after Contact: where the chair comes in, and where the camera starts to fly up
const mouse = matchMedia('(hover: hover)').matches; let flow = null;
const busy = () => over() || document.hidden || $('#bubble').classList.contains('open') || (mouse && !!$('#contact a:hover, #contact button:hover, #bubble:hover, #memo:hover'));
function flowStep(dt) {
  const words = here === 7, to = words && !flow.hurry && busy() ? 0 : words && flow.hurry ? 2.5 : 1;      // someone is about to tap something: wait for them
  flow.v += (to - flow.v) * Math.min(1, dt * 3); const p = Math.min(S[LAST], pos + flow.v * 60 * dt); if (film.ready(p + 1)) pos = p;
  if (words && pos > S[7] + FLOW.chair) { stop = LAST; from = 7; body.classList.add('slow'); $('#phone').classList.remove('in'); $('#bubble').classList.remove('open'); }
  if (words && pos > S[7] + FLOW.rise) leave();
  if (!here) { rate = flow.v; flow = null; }      // the words are gone: the film plays on to the end by itself
}
// the words of Contact are held to one point of the wall, so they shrink as the camera backs away
let hold = null;
function wordsOnWall(c) {
  if (here !== 7) return; const w = $('#contact .words');
  if (!hold || hold.W !== W || hold.H !== H) {
    const c0 = data.cams[S[7]], [cx, cy, cz, yaw, pit, l] = c0, X = W / 2, Y = R * (tall ? 4.4 : 1.7), fx = -clamp(FOCUS[7] * fit.s - W / 2, 0, Math.max(0, fit.spare));
    const [ux, uy] = bend('back', (X - fx) / fit.s, (Y - fit.y) / fit.s), u = (ux - 960) / 540 / l, v = (540 - uy) / 540 / l, sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), d = [-sy * cp + u * co + v * sy * sp, co * cp + u * sy - v * co * sp, sp + v * cp], t = -cy / d[1];
    hold = { W, H, X, Y, at: [cx + d[0] * t, 0, cz + d[2] * t] }; hold.k = project(c0, hold.at)[2] / l; w.style.transformOrigin = `${X}px ${Y}px`;
  }
  const [x, y, f] = project(c, hold.at), k = Math.min(1, hold.k / (f / c[5]));
  w.style.transform = pos <= S[7] ? '' : `translate(${x - hold.X}px,${y - hold.Y}px) scale(${k})`;
}
// the desk phone in the picture, and where it goes as the camera backs away
const spotOf = ([cx, cy, cz, yaw, pit, l], [x, y, z]) => { const sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), dx = x - cx, dy = y - cy, dz = z - cz, f = -sy * cp * dx + co * cp * dy + sp * dz; return [...bend('out', 960 + 540 * (co * dx + sy * dy) / f * l, 540 - 540 * (sy * sp * dx - co * sp * dy + cp * dz) / f * l), f]; };
const DESK = (() => { const [cx, cy, cz, yaw, pit, l] = data.cams[S[7]], u = (700 - 960) / 540 / l, v = (540 - 914) / 540 / l, sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), d = [-sy * cp + u * co + v * sy * sp, co * cp + u * sy - v * co * sp, sp + v * cp], t = (.768 - cz) / d[2]; return [cx + d[0] * t, cy + d[1] * t, .768]; })();
function followPhone(c) {
  const c0 = data.cams[S[7]], [x, y, f] = spotOf(c, DESK), [x0, y0, f0] = spotOf(c0, DESK), k = f0 / f, far = [DESK[0], DESK[1] + .06, DESK[2]], flat = (spotOf(c, far)[1] - y) / (spotOf(c0, far)[1] - y0) / k, ph = $('#phone');
  ph.style.transform = `translate(${x - x0 * k}px,${y - y0 * k}px) scale(${k})`; ph.style.setProperty('--fk', Math.pow(k, -.6)); $('#lit').style.scale = `1 ${flat}`;
}

/* ---------- moving between sections ---------- */
let pos = 0, rate = 0, stop = 0, from = 0, here = 0, last = performance.now(), jumping = false, opened = false;
const moving = () => pos !== S[stop];
const near = () => Math.abs(S[stop] - pos) / Math.max(1, Math.abs(S[stop] - S[from])) < .2;      // the end of a move already takes the next scroll
function go(i, k) {
  i = clamp(i, 1, LAST); if (jumping) return;
  if (flow && here === 7 && i === LAST) { flow.hurry = true; return; }      // a scroll during the drift just moves things along
  if (i === stop) { if (i === 3 && here === 3 && k != null) hangTurn(k); return; } opened = true;
  if (i === 3) turnNo = k ?? (stop > 3 ? WALL.length - 1 : 0);
  flow = null; body.classList.remove('slow');
  if (calm || Math.abs(i - stop) > 1) return jump(i);
  from = stop; stop = i; leave();
}
// one scroll: the next turn of the wall if there is one, or the next section
let turnAt = 0;      // one flick of a trackpad is one turn, even when its tail comes late
function next(d) { if (here === 3 && performance.now() - turnAt < 700) return; if (here === 3 && stop === 3 && WALL[turnNo + d]) hangTurn(turnNo + d); else go(stop + d); }
function hangTurn(k) { if (k === turnNo) return; turnAt = performance.now(); hideSec(); turnNo = k; showSec(); }
async function jump(i) {
  jumping = true; leave(); $('#cut').classList.add('on'); await wait(300);
  from = stop = i; pos = S[i]; rate = 0; still(i); const t = performance.now(); while (Math.abs(film.shown - S[i]) > 3 && performance.now() - t < (film.ready(S[i]) ? 1500 : 6000)) await wait(30);
  $('#cut').classList.remove('on'); jumping = false; if (i === 7 && !calm) flow = { v: 0 };
}
// a sharp still for the stops that have no loop
function still(i) { if (i > 4) body.style.setProperty('--lit', `url(${new URL('film/contact.webp', location.href)})`); if (i > 3) aboutPhotos(); if (i > 1) $('#box').style.backgroundImage = 'url(img/box.webp)'; film.stops.forEach((s, k) => { if (LOOPS[data.stops[k].name]) s.f = -1; }); film.loadStops(i); [i, i + 1, i - 1].forEach(k => fetchLoop(NAMES[k])); }
function hideSec() { const n = cur(); $('#' + n)?.classList.remove('in'); sections[n]?.leave?.(); }
function showSec() { const n = cur(); body.dataset.at = n; $('#' + n)?.classList.add('in'); sections[n]?.enter?.(); $$('#dots button').forEach(b => b.classList.toggle('on', +b.dataset.s === here && (here !== 3 || +b.dataset.k === turnNo))); }
function leave() { if (!here) return; hideSec(); here = 0; body.dataset.at = ''; }
function enter(i) {
  here = i; turnAt = performance.now(); body.classList.remove('slow'); const n = NAMES[i]; if (n === 'reels' || (tall && n === 'story')) soften(); hold = null; showSec(); still(i); $('#dots').classList.add('in');
}
const soft = $('#soft').getContext('2d');
// the window behind the videos: grey first, then dark pink (#080307 in the shadows, #270c1d in the light)
function soften() {
  try { soft.globalCompositeOperation = 'source-over'; soft.drawImage(canvas, 0, 0, 192, 108); } catch (e) { return; }
  for (const [how, colour] of [['saturation', '#808080'], ['multiply', '#1f0916'], ['lighter', '#080307']]) { soft.globalCompositeOperation = how; soft.fillStyle = colour; soft.fillRect(0, 0, 192, 108); }
}

/* ---------- the living room: while the camera rests, a short loop plays (light, steam, notes, curtains, chair) ---------- */
const live = { name: '', t: 0, v: 0, maps: new Map(), busy: new Set(), packs: {}, fade: 0, snap: document.createElement('canvas') }, LOOPS = film.loops || {}, film2 = canvas.getContext('2d', { alpha: false });
live.snap.width = canvas.width; live.snap.height = canvas.height;
async function fetchLoop(n) {
  const L = LOOPS[n]; if (!L || live.packs[n]) return; live.packs[n] = [];
  for (const s = S[NAMES.indexOf(n)]; !film.ready(s) || !film.ready(pos);) await wait(120);      // the film itself comes first on a slow line
  try { const buf = await (await fetch(L.file)).arrayBuffer(); if (sharp) { live.packs[n] = { L, buf, length: L.sizes.length }; return; } let o = 0; live.packs[n] = L.sizes.map(z => { const b = new Blob([new Uint8Array(buf, o, z)], { type: 'image/webp' }); o += z; return b; }); } catch { delete live.packs[n]; }
}
function liveStep(dt) {
  const n = !moving() && !jumping && !calm && here ? NAMES[here] : '';
  if (n !== live.name) {
    if (live.name && live.v > 0) { live.snap.getContext('2d').drawImage(canvas, 0, 0); live.fade = 1; }      // the last picture melts into the camera move
    if (live.clip) { live.clip.close(); live.clip = null; live.maps = new Map(); } live.maps.forEach(b => b.close()); live.maps.clear(); live.name = n; live.t = live.v = 0;
  }
  const P = live.packs[n], L = LOOPS[n];
  if (n && P?.length && !over()) {
    const N = P.length, f = live.t * N, k = Math.floor(f) % N, k2 = (k + 1) % N;
    if (sharp) { if (!live.clip) { live.clip = new Loop(film.d, P.L, P.buf, small); live.maps = live.clip.maps; } live.clip.fill(k); }
    else for (let a = 0; a < 5; a++) { const q = (k + a) % N; if (!live.maps.has(q) && !live.busy.has(n + q) && live.busy.size < 4) { live.busy.add(n + q); createImageBitmap(P[q]).then(b => { live.busy.delete(n + q); if (live.name === n) live.maps.set(q, b); else b.close(); }, () => live.busy.delete(n + q)); } }
    if (!sharp) live.maps.forEach((b, q) => { if (mod(q - k, N) > 6) { b.close(); live.maps.delete(q); } });
    if (live.maps.has(k) && live.maps.has(k2)) {
      const g = film2, u = f - Math.floor(f); g.drawImage(live.maps.get(k), 0, 0); if (u > .02) { g.globalAlpha = u; g.drawImage(live.maps.get(k2), 0, 0); g.globalAlpha = 1; }
      live.v = Math.min(1, live.v + dt / 1.2); live.t = (live.t + dt * live.v / L.seconds) % 1;
      if (n === 'reels' && (live.k = (live.k || 0) + 1) % 5 === 0) soften();
    }
  } else if (live.fade > 0) {
    const b = film.maps.get(film.shown); live.fade -= dt / .32; if (b) { film2.drawImage(b, 0, 0); if (live.fade > 0) { film2.globalAlpha = live.fade; film2.drawImage(live.snap, 0, 0); film2.globalAlpha = 1; } }
  }
}

function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!flow && !calm && LAST > 7 && stop === 7 && from < 7 && here === 7 && !jumping && pos < S[7] && rate > 0 && pos + rate * 60 * dt >= S[7]) flow = { v: rate };      // Contact is not a stop: the film just keeps going
  if (flow && !jumping) { flowStep(dt); film.plan = Array.from({ length: 16 }, (_, k) => clamp(Math.round(pos) + k, 0, S[LAST])); }
  else if (moving() && !jumping) {
    const d = Math.sign(S[stop] - pos), sp = LAST > 7 && d < 0 && pos > S[7] ? 3 : 1;      // the slow ending rewinds faster
    rate += (d * sp - rate) * Math.min(1, dt * 14); let p = pos + rate * 60 * dt;
    if ((S[stop] - p) * d <= 0 && rate * d > 0) { p = S[stop]; rate = 0; } if (film.ready(p) || !film.ready(pos)) pos = clamp(p, 0, S[LAST]); else rate *= .8;      // slow line: wait for the next piece instead of skipping
   
    film.plan = Array.from({ length: 16 }, (_, k) => clamp(Math.round(pos + d * k * sp), 0, S[LAST]));
  } else film.plan = null;
  if (!jumping && stop && !here && Math.abs(S[stop] - pos) < 26) enter(stop);
  if (tick.h !== here) { tick.h = here; $('#photo').classList.toggle('up', NAMES[here] === 'about'); }      // the photo hangs on the wall only while About is open
  const f = film.show(pos), cam = data.cams[f];
  if (f >= 0 && (f !== tick.f || dirty)) {
    tick.f = f; dirty = false;
    if (NAMES[here] === 'reels' || (tall && NAMES[here] === 'story')) soften();
    let i = 0; while (i < LAST - 1 && f >= S[i + 1]) i++; const u = ease(clamp((f - S[i]) / (S[i + 1] - S[i]))), fx = mix(FOCUS[i], FOCUS[i + 1], u);
    fit.x = -clamp(fx * fit.s - W / 2, 0, Math.max(0, fit.spare)); const op = `${fit.spare > .5 ? -fit.x / fit.spare * 100 : 50}% 50%`;
    canvas.style.objectPosition = op; film.stops.forEach(s => { s.im.style.objectPosition = op; }); $('#soft').style.objectPosition = op;
    $('#plate').style.transform = `translate(${fit.x}px,${fit.y}px) scale(${fit.s})`;
    pin(cam); if (f > S[7] - 40) { followPhone(cam); wordsOnWall(cam); }
    $('#name').classList.toggle('up', f > S[1] * .7); $('#name').style.opacity = f > S[1] + 34 ? 0 : 1; body.classList.toggle('home-dim', f > S[1] * .7 && f < S[1] + 34);
    $('#s-hello').classList.toggle('show', f < S[1] * .5); $('#s-free').classList.toggle('show', f > S[6] + 60 && (f <= S[7] || here === 7) && !body.classList.contains('slow') && !tall);
    const t = !tall && f > S[6] - 75 && f < S[6] + 45; $('#tl-home').classList.toggle('show', t); $('#tl-home').style.visibility = t ? 'visible' : 'hidden';
    const hx = fit.x + 430 * fit.s; if (!tall) { $('#about').style.setProperty('--hx', Math.max(R * .8, hx) + 'px'); $('#about').style.setProperty('--hy', fit.y + 540 * fit.s + 'px'); }
  }
  liveStep(dt); sections.reels.paint(); sections.story.run(dt);
  requestAnimationFrame(tick);
}

/* ---------- sections ---------- */
// the main groups are always there; the others wait in a small menu behind "More"
function chips(host, list, pick) {
  const sec = host.parentNode, menu = el('div', 'menu'), more = el('button', 'more', '<span>More</span>'); menu.hidden = true;
  const set = (i, b) => { $$('button', host).forEach(x => x.classList.toggle('on', x === b)); $$('button', menu).forEach(x => x.classList.toggle('on', +x.dataset.i === i)); $('span', more).textContent = b === more ? list[i].label : 'More'; shut(); pick(i); };
  const shut = () => { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); };
  list.forEach((c, i) => { const b = el('button', i ? '' : 'on', c.label); b.dataset.i = i; b.onclick = () => set(i, c.main ? b : more); (c.main ? host : menu).append(b); });
  more.setAttribute('aria-expanded', 'false'); more.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; more.setAttribute('aria-expanded', String(!menu.hidden)); }; if (list.some(c => !c.main)) { host.append(more); sec.append(menu); }
  addEventListener('click', e => { if (!e.target.closest('.menu')) shut(); }); return shut;
}
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1700); };
const copy = async (t, say) => { try { await navigator.clipboard.writeText(t); toast(say); } catch { toast(t); } };
const sections = {};
// anything that opens on top is one step in the browser history, so the phone's back button closes it instead of leaving the site
const layers = []; const layer = close => { layers.push(close); history.pushState({ layer: layers.length }, ''); }, shutLayer = () => { if (layers.length) history.back(); };
addEventListener('popstate', () => layers.pop()?.());

sections.reels = (() => {
  const row = $('#row'), vid = document.createElement('video'); Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: 'auto' });
  const KINDS = VIDEOS;
  let kind = 0, at = 0, cards = [], live = false, seen = -1, g = null, tok = 0;
  const items = () => KINDS[kind].items;
  function build() {
    row.innerHTML = ''; cards = items().map((v, i) => { const e = el('button', 'reel'); e.setAttribute('aria-label', v.title); e.style.backgroundImage = `url(${v.poster})`; e.onclick = () => { if (dragged) return; i === at ? view(items(), i) : move(i); }; row.append(e); return { e, v, d: null }; });
  }
  function lay(pop) {
    const n = cards.length, w = [], boxes = {};
    cards.forEach((c, i) => { let d = mod(i - at + Math.floor((n - 1) / 2), n) - Math.floor((n - 1) / 2); c.nd = d; boxes[d] = c; });
    const dim = (c, d) => { const a = c.v.w / c.v.h, k = Math.abs(d), h = tall ? [12.4, 9.4, 7][Math.min(k, 2)] : [6.9, 5.1, 4][Math.min(k, 2)], m = tall ? [9, 6.4, 5][Math.min(k, 2)] : [10.6, 4.6, 3.4][Math.min(k, 2)]; const ww = Math.min(m, h * a); return [ww, ww / a]; };
    cards.forEach(c => {
      const d = c.nd, k = Math.abs(d), [cw, ch] = dim(c, d); let x = 0;
      if (d) { const s = Math.sign(d); x = boxes[0] ? dim(boxes[0], 0)[0] / 2 : 0; for (let j = 1; j < k; j++) if (boxes[j * s]) x += .28 + dim(boxes[j * s], j)[0]; x = s * (x + .28 + cw / 2); }
      const o = [1, .4][k] ?? 0, st = c.e.style, far = c.d !== null && Math.abs(d - c.d) > 2;
      if (far || pop) st.transition = 'none';
      st.width = cw + 'rem'; st.height = ch + 'rem'; st.transform = `translateX(${x}rem) scale(${pop ? .8 : 1})`; st.opacity = pop || far ? 0 : o; st.zIndex = 5 - k; st.pointerEvents = o ? 'auto' : 'none'; c.e.tabIndex = o ? 0 : -1; c.e.classList.toggle('mid', !d);
      if (far || pop) { c.e.offsetWidth; st.transition = ''; st.transitionDelay = pop ? k * 90 + 'ms' : ''; st.transform = `translateX(${x}rem)`; st.opacity = o; if (pop) setTimeout(() => { st.transitionDelay = ''; }, 700); }
      c.d = d;
    });
    start();
  }
  async function start() {
    const my = ++tok; cards.forEach(c => { c.e.classList.remove('play'); }); g = null; vid.pause(); await wait(260); if (my !== tok || !live) return;
    const c = cards[at], cv = el('canvas'); cv.width = c.v.w >= c.v.h ? 640 : 360; cv.height = Math.round(cv.width * c.v.h / c.v.w); $$('canvas', row).forEach(x => x.remove()); c.e.append(cv); vid.src = c.v.loop; seen = -1; g = { x: cv.getContext('2d', { alpha: false }), cv, e: c.e }; vid.play().catch(() => {});
  }
  // the clip plays off the page and is painted in: a 30 fps clip on the page would slow the whole site to 30 fps
  const paint = () => { if (!g || vid.readyState < 2 || vid.currentTime === seen) return; seen = vid.currentTime; g.x.drawImage(vid, 0, 0, g.cv.width, g.cv.height); g.e.classList.add('play'); };
  const move = i => { at = mod(i, cards.length); lay(); };
  let x0 = null, dragged = false;
  row.addEventListener('pointerdown', e => { x0 = e.clientX; dragged = false; }); addEventListener('pointermove', e => { if (x0 !== null && Math.abs(e.clientX - x0) > R * .7) { dragged = true; const s = e.clientX < x0 ? 1 : -1; x0 = null; move(at + s); } }); addEventListener('pointerup', () => { x0 = null; setTimeout(() => { dragged = false; }, 0); });
  const shut = chips($('#vk'), KINDS, i => { kind = i; at = 0; build(); lay(true); });
  $('#reels .l').onclick = () => move(at - 1); $('#reels .r').onclick = () => move(at + 1);
  return { enter() { live = true; build(); lay(true); }, leave() { live = false; shut(); tok++; vid.pause(); g = null; cards.forEach(c => { c.e.style.opacity = 0; }); }, paint, step: d => move(at + d), lay: () => live && lay(), pause: () => vid.pause(), resume: () => { if (live && g) vid.play().catch(() => {}); }, get state() { return { kind, at, n: cards.length, time: vid.currentTime }; } };
})();

// a frame comes down as if it hung on a thread: drops, swings a little, settles; and it is pulled up again
function hangUp(host, e, f, i, delay = 0) {
  const r = [2.6, -2.2, 1.8, -2.5, 2.1][f.col % 5] * (i % 2 ? .8 : 1), T = (y, a) => `translate(${f.x}rem,${y}rem) rotate(${a}deg)`;
  e.style.cssText = `width:${f.w}rem;height:${f.h}rem;transform:${T(f.y, 0)};transform-origin:50% ${-f.y - 1}rem`; host.append(e);
  e.animate([{ transform: T(f.y - H / R - 1, r), easing: 'cubic-bezier(.18,.72,.3,1)' }, { transform: T(f.y, -r * .7), offset: .5, easing: 'ease-in-out' }, { transform: T(f.y, r * .36), offset: .68, easing: 'ease-in-out' }, { transform: T(f.y, -r * .15), offset: .85, easing: 'ease-in-out' }, { transform: T(f.y, 0) }], { duration: calm ? 1 : 1700, delay: calm ? 0 : delay + f.col * 90 + (i % 2) * 60, fill: 'backwards' });
}
const takeDown = list => list.forEach((f, i) => { const a = f.e.animate([{}, { transform: `translate(${f.x}rem,${-f.h - 1}rem) rotate(0deg)` }], { duration: 420, delay: i * 14, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }); a.onfinish = () => f.e.remove(); f.e.style.pointerEvents = 'none'; });
// a row of frames, centred on the wall: [width, height] in rem
const inRow = (sizes, cx, cy, gap = .3) => { let x = cx - (sizes.reduce((s, [w]) => s + w, 0) + gap * (sizes.length - 1)) / 2; return sizes.map(([w, h], col) => { const o = { x, y: cy - h / 2, w, h, col }; x += w + gap; return o; }); };

sections.designs = (() => {
  const host = $('#wall'), KINDS = DESIGNS; let kind = 0, page = 0, live = false, frames = [];
  const per = () => tall ? 6 : 8, pages = () => Math.ceil(KINDS[kind].items.length / per());
  // how many frames hang in each column
  const PLAN = { 1: [1], 2: [1, 1], 3: [1, 1, 1], 4: [1, 2, 1], 5: [1, 1, 1, 1, 1], 6: [1, 2, 2, 1], 7: [1, 2, 1, 2, 1], 8: [1, 2, 2, 2, 1] }, WIDE = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [2, 2, 2, 2] };
  function layout(list) {
    const E = .22, gap = .32, asp = it => it.w / it.h, mean = list.reduce((s, i) => s + asp(i), 0) / list.length; let cols;
    if (tall) { const k = Math.ceil(list.length / 2); cols = list.length < 3 ? [list] : [list.slice(0, k), list.slice(k)]; }
    else { const p = (mean > 1.2 ? WIDE : PLAN)[list.length]; let o = 0; cols = p.map(n => list.slice(o, o += n)); }
    const more = tall ? Math.max(0, $('#dk').offsetHeight / R - 2.2) : 0;      // a long name puts the buttons on a third row
    const AW = tall ? 9.7 : 15.6, AH = tall ? Math.max(9, H / R - 7.6) - more : 6.95, CY = tall ? H / R / 2 + .5 - more / 2 : H / R / 2 + .32, one = tall ? 6 : 4.4;
    const need = (c, w) => c.reduce((s, i) => s + (w - E) / asp(i) + E, 0) + gap * (c.length - 1);      // height of a column of width w
    const width = (c, h) => { let a = .8, b = 9; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; need(c, m) > h ? b = m : a = m; } return a; };
    let ws = cols.map(c => Math.min(width(c, c.length > 1 ? AH : one), mean > 1.2 ? 5.6 : 4.4));
    if (tall) { const m = Math.min(...ws); ws = ws.map(() => m); }
    let k = 1; const fits = q => ws.reduce((s, w) => s + w * q, 0) + gap * (ws.length - 1) <= AW && cols.every((c, i) => need(c, ws[i] * q) <= AH); while (!fits(k) && k > .3) k -= .01; ws = ws.map(w => w * k);
    const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1); let x = W / R / 2 - total / 2; const out = [];
    cols.forEach((c, i) => { let y = CY - need(c, ws[i]) / 2; c.forEach(it => { const h = (ws[i] - E) / asp(it) + E; out.push({ it, x, y, w: ws[i], h, col: i }); y += h + gap; }); x += ws[i] + gap; }); return out;
  }
  const lift = () => { wallWait.t = performance.now(); takeDown(frames); frames = []; };
  function hang(delay = 0) {
    const all = KINDS[kind].items, list = all.slice(page * per(), page * per() + per());
    frames = layout(list).map((f, i) => {
      const e = el('button', 'fr', `<span><img alt="" draggable="false" src="${f.it.card || f.it.src}"></span>`); e.setAttribute('aria-label', f.it.title); hangUp(host, e, f, i, delay);
      e.onclick = () => view(all, all.indexOf(f.it)); return { ...f, e };
    });
    $('#designs .l').disabled = page < 1; $('#designs .r').disabled = page >= pages() - 1;
  }
  const show = d => { lift(); hang(d); }, turn = d => { const p = clamp(page + d, 0, pages() - 1); if (p !== page) { page = p; show(200); } };
  const shut = chips($('#dk'), KINDS, i => { kind = i; page = 0; show(220); }); $('#designs .l').onclick = () => turn(-1); $('#designs .r').onclick = () => turn(1);
  return { enter() { live = true; hang(wallWait()); }, leave() { live = false; shut(); lift(); }, step: turn, lay() { if (live) { frames.forEach(f => f.e.remove()); hang(); frames.forEach(f => f.e.getAnimations().forEach(a => a.finish())); } }, get state() { return { kind, page, frames: frames.map(f => ({ x: f.x, y: f.y, w: f.w, h: f.h, id: f.it.id })), pages: pages() }; } };
})();

// after the frames of the turn before have gone up, the next ones come down
const wallWait = () => performance.now() - wallWait.t < 600 ? 240 : 0; wallWait.t = -1e4;
const eye = it => it.views ? `<i class="eye"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2.500 12.500C6 5.500 18 5.500 21.500 12.500"/><circle cx="12" cy="13.200" r="3" fill="currentColor"/></svg>${it.views}</i>` : '';
sections.cases = (() => {
  const host = $('#cases .hang'), tell = $('#cases .tell'), bar = $('#cases .chips'); let k = 0, live = false, frames = [], t;
  const words = c => { tell.innerHTML = `<h3>${c.title}</h3><p>${c.job}</p><p>${c.did}</p><button type="button">See how I made it</button>`; $('button', tell).onclick = () => openCase(k); };
  // three equal frames, all three are finished reels
  function hang(delay = 0) {
    const c = CASES[k], wide = W / R / 2, w = tall ? 3.02 : 2.82, sizes = c.show.map(it => [w, (w - .22) / (it.w / it.h) + .22]);
    frames = inRow(sizes, tall ? wide : wide - 2.95, tall ? 7.6 : H / R / 2 + .3, tall ? .22 : .32).map((f, i) => { const it = c.show[i], e = el('button', 'fr film', `<span><img alt="" draggable="false" src="${it.card || it.poster}">${eye(it)}</span>`); e.setAttribute('aria-label', it.title); hangUp(host, e, f, i, delay); e.onclick = () => view(c.show, i); return { ...f, e }; });
    clearTimeout(t); tell.classList.remove('on'); t = setTimeout(() => { words(c); tell.classList.add('on'); }, calm ? 0 : delay + 380);
  }
  const set = i => { takeDown(frames); k = i; hang(220); };
  chips(bar, CASES.map(c => ({ ...c, main: true })), set);
  return { enter() { live = true; hang(wallWait()); }, leave() { live = false; wallWait.t = performance.now(); clearTimeout(t); tell.classList.remove('on'); takeDown(frames); frames = []; }, step: d => $$('button', bar)[mod(k + d, CASES.length)].click(), lay() { if (live) { frames.forEach(f => f.e.remove()); hang(); frames.forEach(f => f.e.getAnimations().forEach(a => a.finish())); } }, get state() { return { k, n: frames.length }; } };
})();
sections.services = (() => {
  const host = $('#services .hang'), bar = $('#services .chips'), TABS = [{ label: 'Services', main: true }, ...(REVIEWS.length ? [{ label: 'Client reviews', main: true }] : [])]; let k = 0, live = false, frames = [];
  function hang(delay = 0) {
    const wide = W / R / 2, mid = tall ? Math.max(10.35, H / R / 2 + .3) : H / R / 2 + .3, L = k ? REVIEWS.slice(0, tall ? 2 : 3) : SERVICES; let at;
    if (tall) at = k ? L.map((_, i) => ({ x: wide - 4.5, y: mid - 5.3 + i * 5.4, w: 9, h: 5.1, col: i })) : L.map((_, i) => { const p = Math.min(5.9, (H / R - 4) / 3), h = p - 1.55, y0 = 3.5 + 1.3 + (H / R - 4.2 - 1.3 - p * 2 - h) / 2; return { x: wide + (i % 2 ? .14 : -4.84), y: y0 + (i >> 1) * p, w: 4.7, h, col: i % 2 }; });
    else if (k) at = inRow(L.map(() => [4.9, 4.7]), wide, mid);
    else at = L.map((_, i) => ({ x: wide - 6.05 + (i % 3) * 4.2, y: H / R / 2 - 1.65 + (i / 3 | 0) * 3.5, w: 3.7, h: 2.2, col: i % 3 }));
    frames = at.map((f, i) => { const s = L[i], e = el(k ? 'div' : s.ask ? 'a' : 'button', 'fr note' + (k ? ' said' : ' svc'), k ? `<span><q>${s.text}</q><b>${s.name}</b><i>${s.role || ''}</i></span>` : `<span><b>${s.title}</b><i>${s.text}</i></span><img alt="" draggable="false" src="img/services/${s.icon}.webp" style="animation-delay:${-i * 1.1}s">`); hangUp(host, e, f, i, delay); if (s.ask) Object.assign(e, { href: `https://wa.me/${PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(s.ask)}`, target: '_blank', rel: 'noopener' }); else if (!k) e.onclick = () => view(s.work, 0); return { ...f, e }; });
  }
  if (TABS.length > 1) chips(bar, TABS, i => { takeDown(frames); k = i; hang(220); }); else bar.remove();
  return { enter() { live = true; hang(wallWait()); }, leave() { live = false; wallWait.t = performance.now(); takeDown(frames); frames = []; }, step: d => TABS[k + d] && $$('button', bar)[k + d].click(), lay() { if (live) { frames.forEach(f => f.e.remove()); hang(); frames.forEach(f => f.e.getAnimations().forEach(a => a.finish())); } }, get state() { return { k, n: frames.length }; } };
})();

const BOX = window.BOX = { x: 585, y: 457, w: 751, h: 606, n: 23 };
sections.toolkit = (() => {
  const box = $('#box'), host = $('#icons'); let set = 'tools', tok = 0, lid = 0, picked = null, open = false;
  Object.assign(box.style, { left: BOX.x + 'px', top: BOX.y + 'px', width: BOX.w + 'px', height: BOX.h + 'px', backgroundSize: `${BOX.w * 6}px ${BOX.h * 4}px` });
  const put = v => { lid = v; const k = clamp(Math.round(v), 0, BOX.n - 1); box.style.backgroundPosition = `${-(k % 6) * BOX.w}px ${-(k / 6 | 0) * BOX.h}px`; };
  const run = (ms, fn, my) => new Promise(r => { const t0 = performance.now(), f = t => { if (my !== tok) return r(); const u = clamp((t - t0) / ms); fn(u); u < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  const spot = i => set === 'tools' ? [960 + (i % 5 - 2) * 116, 574 + (i / 5 | 0) * 116, 1] : [960 + (i % 3 - 1) * 150, 572 + (i / 3 | 0) * 120, 1.06];
  function fill() {
    const L = set === 'tools' ? TOOLS : BRANDS; host.innerHTML = ''; picked = null; $('#pick').hidden = true; $('#pick').classList.remove('on'); body.classList.remove('picking');
    L.forEach((t, i) => { const [x, y, s] = spot(i), e = el('button', '', `<img alt="" draggable="false" src="${t.icon}">`); e.setAttribute('aria-label', t.name); Object.assign(e.style, { left: x + 'px', top: y + 'px', transform: 'translateY(230px) scale(.3)', opacity: 0 }); e.onclick = v => { v.stopPropagation(); pick(i); }; e._s = s; host.append(e); });
  }
  const rise = on => [...host.children].forEach((e, i) => { e.style.transitionDelay = on ? i * 45 + 'ms' : '0ms'; e.style.transform = on ? `scale(${e._s})` : 'translateY(230px) scale(.3)'; e.style.opacity = on ? 1 : 0; });
  // one tap: everything else goes dark, the tool flies to the middle, its name and what it is for stand below it
  const P = $('#pick'), ic = $('#p-i'), list = () => set === 'tools' ? TOOLS : BRANDS;
  const fly = (i, open) => { const a = host.children[i].getBoundingClientRect(), b = ic.getBoundingClientRect(), t = `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`; return ic.animate(open ? [{ transform: t }, { transform: 'none' }] : [{ transform: 'none' }, { transform: t }], { duration: calm ? 1 : open ? 560 : 300, easing: open ? 'cubic-bezier(.2,.9,.25,1)' : 'cubic-bezier(.5,0,.3,1)', fill: open ? 'none' : 'forwards' }); };
  const words = i => { const t = list()[i]; ic.src = t.icon; $('#p-n').textContent = t.name; $('#p-u').textContent = t.use || ''; $('#p-w').hidden = !(t.work && t.work.length); };
  function pick(i) {
    if (i === picked) return; const was = picked; picked = i; ic.getAnimations().forEach(a => a.cancel()); [...host.children].forEach((e, k) => { e.style.visibility = k === i ? 'hidden' : ''; });
    if (i == null) { P.classList.remove('on'); body.classList.remove('picking'); if (was != null) { host.children[was].style.visibility = 'hidden'; const e = host.children[was]; const done = () => { e.style.visibility = ''; P.hidden = picked == null; }; fly(was, false).onfinish = done; } return; }
    words(i); P.hidden = false; P.offsetWidth; if (was == null) layer(() => pick(null)); P.classList.add('on'); body.classList.add('picking'); if (was == null) fly(i, true); else ic.animate([{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.25,1)' });
  }
  const turn = d => pick(mod(picked + d, list().length));
  P.onclick = e => { if (e.target.closest('.arr')) turn(e.target.closest('.r') ? 1 : -1); else if (e.target.closest('#p-w')) view(BRANDS[picked].work, 0); else shutLayer(); };
  $$('#toolkit [data-set]').forEach(b => { b.onclick = async () => { if (set === b.dataset.set) return; $$('#toolkit [data-set]').forEach(x => x.classList.toggle('on', x === b)); const my = tok; rise(false); await wait(230); set = b.dataset.set; fill(); host.offsetWidth; if (my === tok) rise(true); }; });
  return {
    async enter() {
      const my = ++tok; put(0); fill(); await wait(330); if (my !== tok) return; $('#kit').classList.add('in');
      await run(calm ? 1 : 420, u => { const b = 1 - Math.pow(1 - u, 3); box.style.transform = `translateY(${-70 * (1 - b)}px)`; $('#boxshadow').style.opacity = b; }, my); await wait(120); if (my !== tok) return;
      setTimeout(() => { if (my === tok) rise(true); }, 300); await run(calm ? 1 : 780, u => { const s = 1.4, v = u - 1; put(21 * Math.min(1.045, 1 + v * v * ((s + 1) * v + s))); }, my); if (my === tok) open = true;
    },
    leave() { tok++; open = false; rise(false); if (picked != null) shutLayer(); $('#kit').classList.remove('in'); }, get state() { return { set, lid, open, picked, n: host.children.length }; }, close: () => shutLayer(), turn,
  };
})();

// the photo on the wall is three designs of the same picture; they change by themselves, a tap shows the next one
sections.about = (() => {
  const L = $$('#photo img'); let k = 0, t;
  const next = () => { const a = L[k]; k = mod(k + 1, L.length); const b = L[k]; L.forEach(x => x.classList.remove('was', 'now')); a.classList.add('was'); b.offsetWidth; b.classList.add('now'); }, run = () => { clearInterval(t); if (!calm) t = setInterval(() => { if (!over()) next(); }, 3600); };
  $('#photo').onclick = () => { next(); run(); };
  return { enter() { aboutPhotos(); run(); }, leave() { clearInterval(t); }, get state() { return { k }; } };
})();
$('#more').onclick = () => { $('#card').hidden = false; layer(() => { $('#card').hidden = true; }); }; $('#card').onclick = e => { if (e.target.id === 'card' || e.target.closest('.x')) shutLayer(); };

sections.story = (() => {
  const wave = k => { let d = ''; for (let x = 6; x < 396; x += 9) { const z = x + k * 131, a = 92 * (.1 + .34 * Math.abs(Math.sin(z * .071) * Math.cos(z * .023 + 1) + .3 * Math.sin(z * .41))); d += `M${x},${46 - a}V${46 + a}`; } return `<svg viewBox="0 0 400 92" preserveAspectRatio="none"><path d="${d}" stroke="#62c9a8" stroke-width="4"/></svg>`; };
  const C = ['#7c5cc6', '#c2607e', '#d98a4a', '#ffcf7d'], D = ['#43356f', '#6a3547', '#6f4727', '#6b5630'], tl = el('div', 'tl', '<div class="top"><div class="who"><img alt=""><span></span></div><div class="when"></div><div class="what"></div></div><div class="tracks"></div><div class="head"></div>');
  const clips = STORY.map((s, i) => { const b = el('button', 'clip', `<span class="y">${s.year}</span><span class="n">${s.title}</span><span class="w">${wave(i)}</span>`); b.style.cssText = `--c:${C[i]};--d:${D[i]};${i === 3 ? '--t:#1a0f33' : ''}`; b.onclick = () => { auto = false; pick(i); goal = i + .9; }; $('.tracks', tl).append(b); return b; });
  let k = -1, head = .1, goal = null, auto = false, on = false;
  const text = i => { const s = STORY[i], im = $('.who img', tl); im.setAttribute('src', LOGOS[i] || ''); $('.who span', tl).textContent = s.title; $('.when', tl).textContent = `${s.role}, ${s.when}`; $('.what', tl).textContent = LINES[i]; };
  function pick(i) { if (i === k) return; k = i; clips.forEach((c, j) => c.classList.toggle('on', j === i)); tl.classList.add('sw'); clearTimeout(pick.t); pick.t = setTimeout(() => { text(k); tl.classList.remove('sw'); }, 150); }
  const X = v => { const i = clamp(Math.floor(v), 0, 3), g = [1.35, 1.15, 1, 1.35], w = 1510 - 30, sum = 4.85; let x = 60; for (let j = 0; j < i; j++) x += g[j] / sum * w + 10; return x + (v - i) * g[i] / sum * w; };
  const draw = () => { $('.head', tl).style.transform = `translateX(${X(head)}px)`; };
  pick(0); text(0); draw();
  return {
    mount() { (tall ? $('#story') : $('#tl-home')).append(tl); }, enter() { on = true; auto = true; goal = null; head = .1; pick(0); draw(); }, leave() { on = false; auto = false; },
    // it plays by itself once, like a real timeline, and stops at today; a tap takes over
    run(dt) { if (auto && on) { head = Math.min(3.9, head + dt * .42); pick(Math.floor(head)); if (head >= 3.9) auto = false; draw(); } else if (goal !== null) { head += (goal - head) * Math.min(1, dt * 9); if (Math.abs(goal - head) < .002) { head = goal; goal = null; } draw(); } },
    step(d) { auto = false; const i = clamp(k + d, 0, 3); pick(i); goal = i + .9; }, get state() { return { k, head, auto, title: $('.who span', tl).textContent }; },
  };
})();

sections.contact = (() => {
  const ph = $('#phone'); let t; $('#num').textContent = PHONE; const n = PHONE.replace(/[^+\d]/g, '');
  $('#a-call').href = 'tel:' + n; $('#a-copy').onclick = () => copy(PHONE, 'Number copied');
  $$('a.wa').forEach(a => { a.href = `https://wa.me/${n.slice(1)}?text=${encodeURIComponent(HELLO)}`; a.target = '_blank'; a.rel = 'noopener'; });
  // opens an email, and copies the address too for people without a mail app
  $$('a.mail').forEach(a => { a.href = `mailto:${EMAIL}?subject=${encodeURIComponent('A project for you')}`; a.addEventListener('click', () => copy(EMAIL, 'Email address copied too')); });
  $('#ask').onclick = e => { e.stopPropagation(); $('#bubble').classList.add('open'); }; addEventListener('click', e => { if (!e.target.closest('#bubble')) $('#bubble').classList.remove('open'); });
  $('#l-in').href = LINKS.linkedin; $('#l-be').href = LINKS.behance; $('#l-ig').href = LINKS.instagram;
  return { enter() { t = setTimeout(() => ph.classList.add('in'), 420); }, leave() { clearTimeout(t); ph.classList.remove('in'); $('#bubble').classList.remove('open'); } };
})();

$('#again').onclick = () => go(1); $('#hint').onclick = () => go(2);

/* ---------- the big view ---------- */
let vl = [], vi = 0; const V = $('#view');
function view(list, i) { vl = list; vi = i; if (V.hidden) layer(closeV); V.hidden = false; sections.reels.pause(); showV(); }
function showV() {
  const it = vl[vi], b = $('#v-box'); $('video', b)?.pause(); b.innerHTML = '';
  if (it.type === 'video') { const v = el('video'); Object.assign(v, { controls: true, playsInline: true, poster: it.poster, src: it.src, autoplay: true, loop: true }); b.append(v); v.play().catch(() => {}); } else { const m = el('img'); m.alt = it.title; m.src = it.src; b.append(m); }
  $('#v-say b').textContent = it.title; $('#v-say span').textContent = it.line;
  $$('#view .arr').forEach(a => { a.style.display = vl.length > 1 ? '' : 'none'; });
}
const closeV = () => { $('#v-box video')?.pause(); $('#v-box').innerHTML = ''; V.hidden = true; sections.reels.resume(); }, turnV = d => { vi = mod(vi + d, vl.length); showV(); };
$('#view .x').onclick = shutLayer; $('#view .l').onclick = () => turnV(-1); $('#view .r').onclick = () => turnV(1); V.onclick = e => { if (e.target === V || e.target.id === 'v-box') shutLayer(); };
const over = () => !V.hidden || !$('#card').hidden || !$('#case').hidden, picking = () => $('#pick').classList.contains('on');

/* ---------- a case study, opened as a page of its own ---------- */
const CP = $('#case'); let caseOff = null;
function openCase(k) { if (CP.hidden) { layer(closeCase); CP.hidden = false; sections.reels.pause(); } fillCase(k); $('.x', CP).focus({ preventScroll: true }); }
function closeCase() { caseOff?.(); caseOff = null; CP.hidden = true; $('.col', CP).innerHTML = ''; }
function fillCase(k) {
  caseOff?.(); const c = CASES[k], nx = CASES[mod(k + 1, CASES.length)], col = $('.col', CP), tool = t => TOOLS.find(x => x.key === t);
  const shot = (s, n) => `<figure><div class="ph">${s.clip ? `<video muted loop playsinline preload="none" poster="${s.poster}" src="${s.clip}"></video>` : `<img alt="" loading="lazy" src="${s.poster}">`}</div>${s.h ? `<figcaption><b><u>${n}</u>${s.h}</b><span>${s.p}</span></figcaption>` : ''}</figure>`;
  const head = c.title.replace(/\S+$/, `<em>${c.key}</em>`), hero = c.show[0];
  col.innerHTML = `<header><div><small>Case study</small><h1>${head}</h1><p>${c.job}</p><dl><dt>Client</dt><dd>${c.label}</dd><dt>I made</dt><dd>${c.made}</dd><dt>Tools</dt><dd class="tl2">${c.tools.map(t => `<img src="${tool(t).icon}" alt="${tool(t).name}" title="${tool(t).name}">`).join('')}</dd></dl></div><button type="button" class="ph film hero" aria-label="Play ${hero.title}"><video muted loop playsinline preload="none" poster="${hero.poster}" src="${hero.loop}"></video>${eye(hero)}</button></header>
  <section class="two"><div><h2>The <em>Problem</em></h2><p>${c.problem}</p></div><div><h2>My <em>Idea</em></h2><p>${c.idea}</p></div></section>
  <section><h2>${c.how}</h2><div class="trio">${c.steps.map((s, i) => shot(s, i + 1)).join('')}</div></section>
  ${c.compare ? `<section class="cmp"><div class="ab ph"><canvas width="540" height="960"></canvas><i class="ln"></i><b class="a">Raw</b><b class="b">Edited</b><input type="range" min="0" max="100" value="50" step=".5" aria-label="Compare raw and edited"></div><div><h2>${c.compare.h}</h2><p>${c.compare.p}</p></div></section>` : ''}
  ${c.more ? `<section><h2>${c.more.h}</h2><p class="mid">${c.more.p}</p><div class="trio">${c.more.clips.map(s => shot(s)).join('')}</div></section>` : ''}
  ${c.result ? `<section class="res"><strong>${c.result.big}</strong><p>${c.result.p}</p><button type="button" class="pill see">Watch it</button></section>` : ''}${c.say ? `<section class="res"><h2>${c.say}</h2></section>` : ''}
  <section><h2>More for <em>${c.label}</em></h2><div class="strip" style="--n:${Math.min(6, Math.max(4, c.all.length))}">${c.all.map((it, i) => `<button type="button" class="ph${it.type === 'video' ? ' film' : ''}" data-i="${i}" aria-label="${it.title}"><img alt="" loading="lazy" src="${it.card || it.poster}">${eye(it)}</button>`).join('')}</div></section>
  <section class="end"><h2>Want one like <em>This?</em></h2><div class="pills"><a class="pill on" target="_blank" rel="noopener" href="https://wa.me/${PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi Ronak, I saw your ${c.label} case study. I want something like this.`)}">WhatsApp me</a><button type="button" class="pill nx">Next: ${nx.label}</button></div></section>`;
  CP.scrollTop = 0; $('.hero', col).onclick = () => view(c.show, 0); $$('.strip button', col).forEach(b => { b.onclick = () => view(c.all, +b.dataset.i); }); $('.nx', col).onclick = () => fillCase(mod(k + 1, CASES.length)); if (c.result) $('.see', col).onclick = () => view(c.show, c.show.findIndex(x => x.id === c.result.item));
  // clips play only while they can be seen; text and frames come up softly once
  const io = new IntersectionObserver(L => L.forEach(e => { const v = e.target; e.isIntersecting && !calm ? v.play().catch(() => {}) : v.pause(); }), { root: CP, threshold: .2 }); $$('video', col).forEach(v => io.observe(v));
  const up = new IntersectionObserver(L => L.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); up.unobserve(e.target); } }), { root: CP, threshold: .12 }); $$('header, section', col).forEach(x => up.observe(x));
  let raf = 0; const box = $('.ab', col), vid = document.createElement('video');
  if (box) {      // raw and edited sit side by side in one video, so they are always the same moment
    const cv = $('canvas', box), g = cv.getContext('2d', { alpha: false }), rg = $('input', box), im = new Image(); let mine = false, on = false, x = .5, t0 = performance.now();
    Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: 'none', src: c.compare.src }); im.src = c.compare.poster;
    const draw = () => { const s = vid.readyState > 1 ? vid : im.complete && im.width ? im : null; if (!s) return; const X = Math.round(x * 540); if (X) g.drawImage(s, 0, 0, X, 960, 0, 0, X, 960); if (X < 540) g.drawImage(s, 540 + X, 0, 540 - X, 960, X, 0, 540 - X, 960); box.style.setProperty('--x', x * 100 + '%'); };
    const loop = t => { if (!on) return; if (!mine && !calm) { x = .5 + .32 * Math.sin((t - t0) / 1100); rg.value = x * 100; } draw(); raf = requestAnimationFrame(loop); };
    rg.oninput = () => { mine = true; x = rg.value / 100; draw(); }; rg.onpointerdown = () => { mine = true; }; im.onload = draw;
    new IntersectionObserver(L => { const now = L[L.length - 1].isIntersecting; if (now === on) return; on = now; if (on) { if (!calm) vid.play().catch(() => {}); raf = requestAnimationFrame(loop); } else vid.pause(); }, { root: CP, threshold: .15 }).observe(box);
  }
  caseOff = () => { io.disconnect(); up.disconnect(); cancelAnimationFrame(raf); vid.pause(); vid.removeAttribute('src'); $$('video', col).forEach(v => v.pause()); };
}
$('#case .x').onclick = shutLayer;

/* ---------- one gesture = one section ---------- */
let quiet = 0, peak = 0, sum = 0, spent = false, spentDir = 0, side = 0;
const same = d => !flow && moving() && !near() && d === Math.sign(S[stop] - pos);
addEventListener('wheel', e => {
  if (!CP.hidden && V.hidden) return;      // an open case study scrolls like a normal page
  if (e.target.closest?.('.chips') && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); if (e.ctrlKey || over()) return; if (picking()) { if (Math.abs(e.deltaY) > 6) sections.toolkit.close(); quiet = performance.now(); spent = true; spentDir = Math.sign(e.deltaY); peak = Math.max(peak, Math.abs(e.deltaY)); return; }
  const now = performance.now(), m = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.3) { if (now - side > 420 && Math.abs(e.deltaX) > 14) { side = now; sections[cur()]?.step?.(Math.sign(e.deltaX)); } else if (Math.abs(e.deltaX) > 3) side = Math.max(side, now - 300); return; }
  const d = e.deltaY * m, a = Math.abs(d), dir = Math.sign(d); if (!dir) return;
  const fresh = now - quiet > 140 || (spent && dir !== spentDir && a > 3) || (spent && a > 12 && a > peak * 1.6);
  if (fresh) { spent = false; sum = 0; peak = 0; } quiet = now; peak = spent ? Math.max(a, peak * .9) : Math.max(peak, a); sum += d;
  if (spent || Math.abs(sum) < 8) return; spent = true; spentDir = dir; if (!same(dir)) next(dir);
}, { passive: false });
let p0 = null;
addEventListener('touchstart', e => { p0 = e.touches.length === 1 && !over() && !picking() ? { x: e.touches[0].clientX, y: e.touches[0].clientY, chip: !!e.target.closest('.chips') } : null; }, { passive: true });
addEventListener('touchmove', e => {
  if (!p0) { if (!over()) e.preventDefault(); return; } const dx = p0.x - e.touches[0].clientX, dy = p0.y - e.touches[0].clientY; if (p0.chip && Math.abs(dx) >= Math.abs(dy)) return; if (e.cancelable) e.preventDefault();
  if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { p0 = null; const d = Math.sign(dy); if (!same(d)) next(d); } else if (Math.abs(dx) > 34 && here === 3) { p0 = null; sections[cur()].step(Math.sign(dx)); }
}, { passive: false });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const h = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!V.hidden) { if (e.key === 'Escape') shutLayer(); else if (h) { e.preventDefault(); turnV(h); } return; } if (!$('#card').hidden || !CP.hidden) { if (e.key === 'Escape') shutLayer(); return; }
  if (picking()) { if (h) sections.toolkit.turn(h); else if (e.key === 'Escape' || e.key.startsWith('Arrow')) sections.toolkit.close(); if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Tab') return; }
  if (h) { sections[cur()]?.step?.(h); return; } if (e.key === ' ' && e.target.closest?.('button, a')) return;
  const d = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (e.key === 'Home' || e.key === 'End') return go(e.key === 'Home' ? 1 : LAST);
  if (d) { e.preventDefault(); if (!e.repeat && !same(d)) next(d); }
});
[['Home', 1], ['Videos', 2], ['Designs', 3, 0], ['Case studies', 3, 1], ['Services', 3, 2], ['Toolkit', 4], ['About', 5], ['Story', 6], ['Contact', 7], ['The end', 8]].forEach(([n, s, k]) => { const b = el('button', '', `<span>${n}</span>`); b.dataset.s = s; if (k != null) b.dataset.k = k; b.setAttribute('aria-label', n); b.onclick = () => go(s, k); $('#dots').append(b); });

/* ---------- start ---------- */
size(); sections.story.mount(); still(0);
addEventListener('resize', () => { size(); sections.story.mount(); sections.reels.lay(); WALL.forEach(n => sections[n].lay()); if (here && tall) soften(); });
const hello = $('#s-hello'), word = 'Portfolio'; hello.firstChild.data = '\u200b';
window.__demo = { go, sections, film, S, get pos() { return pos; }, get stop() { return stop; }, get here() { return cur(); }, get moving() { return moving(); } };
requestAnimationFrame(tick);
film.first.then(async () => {
  const q = +new URLSearchParams(location.search).get('at'); if (q) { hello.firstChild.data = word; opened = true; return jump(clamp(q, 1, LAST)); }
  await wait(450); for (let i = 1; i <= word.length; i++) { hello.firstChild.data = word.slice(0, i); await wait(75); } await wait(900);
  // wait for enough of the video before the camera rolls back
  const t = performance.now(); while (!opened && film.blobs.size < (sharp ? 200 : 90) && performance.now() - t < 6000) await wait(60); if (!opened) go(1);
});
