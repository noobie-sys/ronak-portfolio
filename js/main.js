// Ronak Bisht · the room. Scroll drives the camera; this file wires the page to the 3D world.
import { World, SHOTS } from './world/world.js?v=11';
import { hot, clamp } from './world/kit.js';
import { Sound } from './sound.js?v=1';
import { EMAIL, VIDEOS, DESIGNS, STORY } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const { gsap, Lenis } = window;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none)').matches;
const N = SHOTS.length;
const NAMES = ['The room', 'Work', 'Designs', 'Toolkit', 'About', 'Story', 'Contact'];
const pad = (n) => String(n).padStart(2, '0');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const sound = new Sound();
let world = null, lenis = null, shot = 0, locked = 0;

/* ---------- small UI helpers ---------- */
const toast = $('#toast'); let toastT = 0;
function say(msg) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400); }
function copyEmail() {
  const done = () => { say(`Copied ${EMAIL} ✓`); sound.play('chime'); };
  (navigator.clipboard ? navigator.clipboard.writeText(EMAIL) : Promise.reject()).then(done, () => { say(EMAIL); });
}
const clockFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
function tickClock() { const t = clockFmt.format(new Date()).replace(',', ''); $$('[data-clock]').forEach(e => { e.textContent = t; }); }
tickClock(); setInterval(tickClock, 20000);
$('#year').textContent = new Date().getFullYear();

// headlines arrive word by word: wrap each word once, keep the lit word as it is
$$('.h[data-split]').forEach(h => {
  let w = 0;
  [...h.childNodes].forEach(node => {
    if (node.nodeType === 1) { node.classList.add('w'); node.style.setProperty('--w', w++); return; }
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(tok => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) { frag.append(' '); return; }
      const s = el('span', 'w', tok); s.style.setProperty('--w', w++); frag.append(s);
    });
    node.replaceWith(frag);
  });
});
$$('.panel').forEach(p => $$('.in', p).forEach((e, i) => e.style.setProperty('--i', i)));

/* ---------- scroll = film ---------- */
const segPx = () => (document.documentElement.scrollHeight - innerHeight) / (N - 1);
function goto(i, fast) {
  i = clamp(i, 0, N - 1);
  if (world && world.free.on) setFree(false);
  const y = i * segPx();
  if (lenis) lenis.scrollTo(y, { duration: fast ? .01 : 1.5, easing: (t) => 1 - Math.pow(1 - t, 4), force: true });
  else scrollTo(0, y);
}
function lock(on) { locked += on ? 1 : -1; if (!lenis) return; locked > 0 ? lenis.stop() : lenis.start(); }

const panels = $$('.panel'), menu = $$('.bar-menu a');
const dots = $('#dots');
NAMES.forEach((n, i) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.append(el('span', '', n)); b.addEventListener('click', () => goto(i)); dots.append(b); });
const dotBtns = $$('button', dots);
function setShot(i) {
  if (i === shot && panels[i].dataset.ready) return;
  const prev = shot; shot = i;
  document.body.dataset.shot = i;
  menu.forEach(a => a.classList.toggle('on', +a.dataset.go === i));
  dotBtns.forEach((b, k) => b.classList.toggle('on', k === i));
  panels[i].dataset.ready = 1;
  if (prev !== i) { sound.play('whoosh'); setTimeout(() => sound.play('thump'), 420); history.replaceState(null, '', i ? `#${SHOTS[i].key}` : location.pathname); }
}
function showPanels(s) {
  const i = Math.round(s), near = Math.abs(s - i) < .3;
  panels.forEach((p, k) => p.classList.toggle('on', k === i && near && !html.classList.contains('intro')));
  setShot(i);
}

// one flick of the wheel carries the camera to the next shot
let snapT = 0, lastY = 0, dir = 1;
function settle() {
  if (!lenis || locked > 0 || (world && world.free.on)) return;
  const seg = segPx(), s = scrollY / seg, f = s - Math.floor(s);
  if (f < .02 || f > .98) return;
  const to = dir > 0 ? (f > .16 ? Math.ceil(s) : Math.floor(s)) : (f < .84 ? Math.floor(s) : Math.ceil(s));
  lenis.scrollTo(to * seg, { duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4) });
}
function onScroll() {
  const y = scrollY; if (y !== lastY) dir = y > lastY ? 1 : -1; lastY = y;
  clearTimeout(snapT); snapT = setTimeout(settle, 130);
}

/* ---------- chips ---------- */
// one chip per kind of work. No counts: the point is the range, not the volume. AI work wears a small spark.
function chipRow(host, list, onPick) {
  host.classList.toggle('many', list.length > 5);
  list.forEach((c, i) => {
    const b = el('button', 'chip' + (i ? '' : ' on')); b.type = 'button'; b.setAttribute('role', 'tab');
    if (c.ai) b.append(el('i', '', '✦'));
    b.append(c.label);
    b.addEventListener('click', () => {
      $$('.chip', host).forEach(x => x.classList.toggle('on', x === b)); onPick(i);
      if (host.scrollWidth > host.clientWidth) host.scrollTo({ left: b.offsetLeft - (host.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });   // phones: the row slides to the chip
    });
    host.append(b);
  });
}
$('#reelKinds').textContent = VIDEOS.length; $('#designKinds').textContent = DESIGNS.length;
chipRow($('#reelChips'), VIDEOS, (i) => world.reels.setCategory(i));
$('#reelPrev').addEventListener('click', () => world.reels.step(-1));
$('#reelNext').addEventListener('click', () => world.reels.step(1));
$('#reelOpen').addEventListener('click', () => world.reels.open());
chipRow($('#designChips'), DESIGNS, (i) => world.gallery.setCategory(i));
$('#wallPrev').addEventListener('click', () => world.gallery.step(-1));
$('#wallNext').addEventListener('click', () => world.gallery.step(1));

/* ---------- toolkit: the case on the desk. Tools say what they are for; only brands open work. ---------- */
$$('#tileChips .chip').forEach(b => b.addEventListener('click', () => { $$('#tileChips .chip').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); world.toolbox.setSet(b.dataset.set); }));
function onTool(def, set) {
  const name = $('#toolName'), use = $('#toolUse');
  if (!def) { name.textContent = ''; use.textContent = set === 'tools' ? `${touch ? 'Tap' : 'Hover'} a tool to see what I use it for` : `${touch ? 'Tap' : 'Click'} a brand to open its work`; return; }
  name.textContent = def.name;
  use.textContent = set === 'tools' ? def.use : def.work.length ? `${def.work.length} piece${def.work.length > 1 ? 's' : ''} · ${touch ? 'tap' : 'click'} to open` : 'Work coming soon';
}
onTool(null, 'tools');

/* ---------- viewer ---------- */
const viewer = $('#viewer'), stage = $('#viewStage');
let vList = [], vI = 0;
function showItem() {
  const it = vList[vI];
  stage.innerHTML = '';
  let node;
  if (it.type === 'video') { node = el('video'); Object.assign(node, { src: it.src, poster: it.poster, controls: true, autoplay: true, playsInline: true, loop: true }); }
  else { node = el('img'); node.src = it.src; node.alt = it.title; }
  stage.append(node);
  $('#viewTitle').textContent = it.title; $('#viewMeta').textContent = it.meta || '';
  $('#viewCount').textContent = vList.length > 1 ? `${pad(vI + 1)} / ${pad(vList.length)}` : '';
  $('#viewPrev').style.visibility = $('#viewNext').style.visibility = vList.length > 1 ? 'visible' : 'hidden';
}
function openViewer(list, i = 0) {
  if (!list || !list.length) return;
  vList = list; vI = i; showItem();
  if (!viewer.classList.contains('open')) { viewer.classList.add('open'); viewer.setAttribute('aria-hidden', 'false'); lock(true); }
}
function closeViewer() {
  if (!viewer.classList.contains('open')) return;
  viewer.classList.remove('open'); viewer.setAttribute('aria-hidden', 'true'); stage.innerHTML = ''; lock(false);
}
const vStep = (d) => { vI = (vI + d + vList.length) % vList.length; showItem(); sound.play('tick'); };
$('#viewClose').addEventListener('click', closeViewer);
$('#viewPrev').addEventListener('click', () => vStep(-1));
$('#viewNext').addEventListener('click', () => vStep(1));
viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target === stage) closeViewer(); });

/* ---------- focus: the room dims and blurs, one thing comes forward ---------- */
const focus = $('#focus'), focusCard = $('#focusCard'), focusBody = $('#focusBody');
let focusStoryOn = false;
function openFocus(fill, wide) {
  focusBody.innerHTML = ''; fill(focusBody);
  [...focusBody.children].forEach((c, i) => c.style.setProperty('--i', i));
  $$('.f-col', focusBody).forEach(col => [...col.children].forEach((c, i) => c.style.setProperty('--i', i + 1)));
  focusCard.classList.toggle('wide', !!wide); focusCard.scrollTop = 0;
  if (focus.classList.contains('open')) return;
  focus.classList.add('open'); focus.setAttribute('aria-hidden', 'false'); html.classList.add('focusing');
  lock(true); if (world) { world.paused = true; world.setHover(null); } sound.play('slide');
}
function closeFocus() {
  if (!focus.classList.contains('open')) return;
  focus.classList.remove('open'); focus.setAttribute('aria-hidden', 'true'); html.classList.remove('focusing');
  focusStoryOn = false; lock(false); if (world) world.paused = false;
}
function focusName(name) { const t = $(`#t-${name}`); if (!t) return; focusStoryOn = false; openFocus(body => body.append(t.content.cloneNode(true))); }
$('#focusClose').addEventListener('click', closeFocus);
focus.addEventListener('click', (e) => { if (e.target === focus) closeFocus(); });

/* ---------- story: four chapters. Tapping one dims the room and its work arrives. ---------- */
let storyI = STORY.length - 1;
const storyChips = $('#storyChips');
STORY.forEach((c, i) => { const b = el('button', 'chip'); b.type = 'button'; b.append(el('small', '', c.year), c.title.replace(/^The /, '')); b.addEventListener('click', () => openStory(i)); storyChips.append(b); });
function setStory(i) {
  storyI = (i + STORY.length) % STORY.length;
  $$('.chip', storyChips).forEach((b, k) => b.classList.toggle('on', k === storyI));
  if (world) world.screen.setStory(storyI);
}
function openStory(i) {
  setStory(i); focusStoryOn = true; sound.play('tick');
  const c = STORY[storyI];
  openFocus(body => {
    const when = el('p', 'eyebrow', c.when);
    const grid = el('div', 'f-work');
    c.work.forEach((it, k) => {
      const b = el('button', 'f-thumb'); b.type = 'button'; b.style.setProperty('--k', k); b.setAttribute('aria-label', it.title);
      const im = el('img'); im.src = it.type === 'video' ? it.poster : it.card; im.alt = ''; im.loading = 'lazy';
      b.append(im); if (it.type === 'video') b.append(el('i', '', '▶'));
      b.append(el('span', '', it.title));
      b.addEventListener('click', () => openViewer(c.work, k));
      grid.append(b);
    });
    const nav = el('div', 'f-nav');
    const prev = el('button', 'arrow', '←'), next = el('button', 'arrow', '→');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous chapter'); next.setAttribute('aria-label', 'Next chapter');
    prev.addEventListener('click', () => openStory(storyI - 1)); next.addEventListener('click', () => openStory(storyI + 1));
    nav.append(prev, el('span', '', `Chapter ${pad(storyI + 1)} / ${pad(STORY.length)}`), next);
    // words on the left, the work on the right: the whole chapter in one look
    const wrap = el('div', 'f-story'), col = el('div', 'f-col');
    col.append(when, el('h3', 'f-title', c.title), el('p', 'f-role', c.role), el('p', 'f-text', c.text), nav);
    wrap.append(col, grid); body.append(wrap);
  }, true);
}

/* ---------- hover label that follows the pointer ---------- */
const tip = $('#tip');
function hover(def) {
  html.classList.toggle('hot', !!def);
  if (!def || !def.label) { tip.classList.remove('show'); return; }
  tip.innerHTML = ''; tip.append(def.label);
  if (def.cursor) tip.append(el('small', '', def.cursor));
  tip.classList.add('show'); sound.play('tick');
}
addEventListener('pointermove', (e) => { tip.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - tip.offsetWidth - 10)}px, ${e.clientY + 20}px)`; });

/* ---------- controls ---------- */
const btnSound = $('#btnSound'), btnNight = $('#btnNight'), btnFree = $('#btnFree');
btnSound.addEventListener('click', () => { const on = btnSound.getAttribute('aria-pressed') !== 'true'; btnSound.setAttribute('aria-pressed', on); sound.enable(on); if (on) { sound.play('chime'); say('Sound on'); } });
function setNight(on) { btnNight.setAttribute('aria-pressed', on); html.dataset.time = on ? 'night' : 'day'; world.setNight(on); sound.play('pop'); sound.setNight(on); }
btnNight.addEventListener('click', () => setNight(btnNight.getAttribute('aria-pressed') !== 'true'));
function setFree(on) {
  btnFree.setAttribute('aria-pressed', on); $('span', btnFree).textContent = on ? 'Back to the tour' : 'Look around';
  html.classList.toggle('free', on); world.setFree(on); lock(on); sound.play('whoosh');
}
btnFree.addEventListener('click', () => setFree(btnFree.getAttribute('aria-pressed') !== 'true'));
// buttons that live in cards too: copy the email, open a card
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-copy]')) copyEmail();
  const f = e.target.closest('[data-focus]'); if (f) focusName(f.dataset.focus);
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); goto(+g.dataset.go); }
});

/* ---------- keys ---------- */
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (film.on) {   // the film owns the keys: Esc skips once the button is up, M mutes, nothing scrolls the page behind it
    if (e.key === 'Escape' && film.canSkip) film.end(true); else if (e.key === 'm' || e.key === 'M') film.mute();
    if ([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
    return;
  }
  if (html.classList.contains('intro')) { world && world.skipIntro(); return; }
  const viewing = viewer.classList.contains('open'), focused = focus.classList.contains('open');
  if (e.key === 'Escape') { if (viewing) closeViewer(); else if (focused) closeFocus(); else if (world.free.on) setFree(false); return; }
  if (viewing) { if (e.key === 'ArrowRight') vStep(1); if (e.key === 'ArrowLeft') vStep(-1); return; }
  if (focused) { if (focusStoryOn && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) openStory(storyI + (e.key === 'ArrowRight' ? 1 : -1)); return; }
  if (world.free.on) return;
  if (e.key.length === 1 && /[a-z0-9]/i.test(e.key) || ['Enter', 'Backspace', 'Tab'].includes(e.key)) { world.desk.keys.press(e.code); sound.play('key'); }
  const next = ['ArrowDown', 'PageDown', ' '].includes(e.key), prev = ['ArrowUp', 'PageUp'].includes(e.key);
  if (next || prev) { e.preventDefault(); world.desk.keys.press(e.code); goto(shot + (next ? 1 : -1)); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const d = e.key === 'ArrowRight' ? 1 : -1; world.desk.keys.press(e.code);
    if (shot === 1) world.reels.step(d); else if (shot === 2) world.gallery.step(d); else if (shot === 5) setStory(storyI + d);
  }
});

/* ---------- dots pinned to things in the room (About + free look) ---------- */
const pinsEl = $('#pins'); let pins = [];
const aboutTop = $('.p-about .top'), aboutBottom = $('.p-about .bottom');
function buildPins() {
  pins = hot.filter(d => d.pin).map(def => {
    const b = el('button', 'pin', def.label); b.type = 'button'; b.tabIndex = -1;
    b.addEventListener('click', () => { sound.play('click'); def.onClick && def.onClick(); });
    pinsEl.append(b);
    return { def, b, p: { x: 0, y: 0, ok: false } };
  });
}
function placePins() {
  const show = (world.free.on || (shot === 4 && Math.abs(world.s - 4) < .12)) && !html.classList.contains('intro');
  // in the About shot the labels never sit on the words
  const keep = show && !world.free.on ? [aboutTop.getBoundingClientRect(), aboutBottom.getBoundingClientRect()] : [];
  pins.forEach(({ def, b, p }) => {
    if (show) { world.project(def, p); b.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; }
    const under = keep.some(r => p.x > r.left - 60 && p.x < r.right + 60 && p.y > r.top - 22 && p.y < r.bottom + 22);
    b.classList.toggle('show', show && p.ok && !under);
  });
}

/* ---------- the opening film ---------- */
// Plays before the room. With sound if the browser allows it, otherwise muted with a "Tap for sound" button.
// "Skip intro" comes up 5 seconds in; skipping and the end of the film both lead into the room.
const film = { on: false, canSkip: false, end: null, mute() {} };
const skipBtn = $('#skip');
function playFilm() {
  return new Promise((done) => {
    const v = $('#filmVideo'), soundBtn = $('#filmSound'), barEl = $('#filmBar');
    const small = innerWidth < 760 || (navigator.connection && navigator.connection.saveData);
    let over = false, skipT = 0, startT = 0;
    const finish = (skipped) => {
      if (over) return; over = true; clearTimeout(skipT); clearTimeout(startT);
      film.on = false; film.canSkip = false;
      v.pause(); html.classList.remove('filming'); skipBtn.classList.remove('show'); lock(false);
      setTimeout(() => { v.removeAttribute('src'); v.load(); }, 1000);   // let go of the video once it has faded out
      done(!!skipped);
    };
    const unmute = () => { v.muted = false; soundBtn.hidden = true; };
    film.on = true; film.end = finish; film.mute = () => { v.muted = !v.muted; soundBtn.hidden = !v.muted; };
    lock(true); html.classList.add('filming');
    v.addEventListener('ended', () => finish(false));
    v.addEventListener('error', () => finish(true));
    v.addEventListener('timeupdate', () => { if (v.duration) barEl.style.transform = `scaleX(${v.currentTime / v.duration})`; });
    v.addEventListener('playing', () => {
      if (skipT) return;
      clearTimeout(startT); html.classList.remove('boot');
      skipT = setTimeout(() => { if (!over) { film.canSkip = true; skipBtn.classList.add('show'); } }, 5000);
    });
    soundBtn.addEventListener('click', (e) => { e.stopPropagation(); unmute(); });
    $('#opener').addEventListener('click', () => { if (v.muted) unmute(); });
    v.src = `assets/video/intro-${small ? 720 : 1080}.mp4`;
    v.muted = false;
    v.play().catch(() => { v.muted = true; soundBtn.hidden = false; return v.play(); }).catch(() => finish(true));
    startT = setTimeout(() => finish(true), 9000);   // a film that cannot start in 9 seconds is not worth the wait
  });
}

/* ---------- boot ---------- */
const api = {
  say, copyEmail, openViewer, hover, goto, setStory, openStory, onTool,
  focus: focusName,
  sfx: (n) => sound.play(n),
  onReel(item, i, n) { $('#reelTitle').replaceChildren(item.title, el('small', '', `${pad(i + 1)} / ${pad(n)}`)); $('#reelMeta').textContent = item.meta; },   // the count sits beside the name, so the credit line has room
  onGallery(def, page, pages) { const from = page * 5 + 1, to = Math.min(def.items.length, page * 5 + 5); $('#wallTitle').textContent = def.label; $('#wallMeta').textContent = `${pad(from)}–${pad(to)} of ${def.items.length}`; $('#wallPrev').style.visibility = $('#wallNext').style.visibility = pages > 1 ? 'visible' : 'hidden'; },
  introDone() { html.classList.remove('intro'); skipBtn.classList.remove('show'); },
};

async function boot() {
  const bar = $('#ldBar'); bar.style.transform = 'scaleX(.3)';
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const frameWait = () => new Promise(r => requestAnimationFrame(() => r()));
  const fonts = ['700 100px Geist', '600 100px Geist', '500 30px Geist', '400 30px Geist', '500 26px "Geist Mono"', '700 50px Caveat'];
  const sky = new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = 'assets/img/room/sky-sunset.jpg'; });
  await Promise.race([Promise.all([...fonts.map(f => document.fonts.load(f)), sky]), wait(2500)]);
  bar.style.transform = 'scaleX(.6)';
  await frameWait();

  world = new World($('#gl'), api);
  window.__rb = { world, goto, setNight, setFree, sound, openStory, focus: focusName, closeFocus, film };
  buildPins(); setStory(storyI);
  bar.style.transform = 'scaleX(.85)';

  lenis = new Lenis({ lerp: .11, wheelMultiplier: 1, smoothWheel: true });
  lenis.on('scroll', onScroll);
  addEventListener('scroll', onScroll, { passive: true });

  const start = location.hash ? SHOTS.findIndex(s => s.key === location.hash.slice(1)) : 0;
  if (start > 0) { html.classList.remove('intro'); goto(start, true); world.s = start; }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!film.on) {   // the room waits, dark, while the film plays over it
      lenis.raf(now);
      world.s = world.intro.on ? 0 : clamp(scrollY / segPx(), 0, N - 1); // the opening always plays from the top
      showPanels(world.s);
      world.update(dt);
      placePins();
    }
    if (!document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); } });
  window.__rb.frame = () => frame(performance.now());

  // build one frame behind the loader, let the room photograph itself for its reflections, then open
  await frameWait(); await frameWait();
  world.update(.016);
  world.captureEnv();
  bar.style.transform = 'scaleX(1)';
  const opening = html.classList.contains('intro') && !reduce;
  if (opening) world.startIntro(); else html.classList.remove('intro');
  world.update(.016);
  requestAnimationFrame(frame);

  // skip: the film first (only once its button is up), then the short camera move that follows it
  const skip = () => { if (film.on) { if (film.canSkip) film.end(true); } else world.skipIntro(); };
  skipBtn.addEventListener('click', skip);
  addEventListener('wheel', () => { if (html.classList.contains('intro') && !film.on) skip(); }, { passive: true });
  addEventListener('touchmove', () => { if (html.classList.contains('intro') && !film.on) skip(); }, { passive: true });

  if (opening) {
    const skipped = await playFilm();         // film → black monitor → "PORTFOLIO" → the camera pulls back into the room
    world.startIntro(skipped);
    if (!skipped) skipBtn.classList.add('show');
    html.classList.remove('boot');
  } else setTimeout(() => html.classList.remove('boot'), 200);
}
boot().catch((err) => {
  console.error(err);
  html.classList.remove('boot', 'intro');
  panels.forEach(p => p.classList.add('on'));
  document.body.classList.add('no3d');
  say('3D could not start on this device.');
});
