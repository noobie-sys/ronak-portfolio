// The room is H.264 video cut into tiny groups of 8 pictures. The browser's own video hardware unpacks a group whenever
// one of its pictures is needed, so the film can play forwards, backwards or stand anywhere, and every picture is exact.
export class Clip {
  constructor(d, keep) { this.d = d; this.keep = keep; this.blobs = new Map(); this.maps = new Map(); this.busy = new Set(); this.want = 0; this.dir = 1; this.dead = false; this.open(); }
  open() { this.dec = new VideoDecoder({ output: f => this.got(f), error: e => this.fail(e) }); this.dec.configure({ codec: this.d.codec, codedWidth: this.d.w, codedHeight: this.d.h, optimizeForLatency: true }); }
  fail(e) { this.busy.clear(); if (this.dead || (this.fails = (this.fails || 0) + 1) > 5) { console.warn('film decoder', e); return; } this.open(); this.fill(this.want); }
  add(at, sizes, buf) { let o = 0; sizes.forEach((z, i) => { this.blobs.set(at + i, new Uint8Array(buf, o, z)); o += z; }); }
  // a finished picture: copied off the decoder at once, so the decoder never waits for us
  got(f) {
    const k = Math.round(f.timestamp * 60 / 1e6);
    createImageBitmap(f).then(b => { f.close(); if (this.dead) { b.close(); return; } this.maps.get(k)?.close(); this.maps.set(k, b); this.trim(); this.onpic?.(k); }, () => f.close());
  }
  far(k) { return Math.abs(k - this.want) + ((k - this.want) * this.dir < 0 ? 8 : 0); }
  trim() { while (this.maps.size > this.keep) { let far = -1, fd = -1; this.maps.forEach((_, k) => { const d = this.far(k); if (d > fd) { fd = d; far = k; } }); this.maps.get(far).close(); this.maps.delete(far); } }
  group(g) {
    if (this.busy.has(g) || this.busy.size > 2 || this.dec.state !== 'configured') return; const n = this.d.gop, a = g * n; if (!this.blobs.has(a)) return;
    this.busy.add(g); for (let k = a; k < a + n && this.blobs.has(k); k++) this.dec.decode(new EncodedVideoChunk({ type: k === a ? 'key' : 'delta', timestamp: Math.round(k * 1e6 / 60), data: this.blobs.get(k) }));
    const d = this.dec; d.flush().then(() => { setTimeout(() => { if (d === this.dec) { this.busy.delete(g); if (!this.dead) this.fill(this.want); } }, 0); }, () => {});
  }
  need(list) { for (const k of list) if (!this.maps.has(k)) this.group(Math.floor(k / this.d.gop)); }
  fill(f) { this.want = f; this.need(this.ahead(f)); }
  close() { this.dead = true; this.maps.forEach(b => b.close()); this.maps.clear(); if (this.dec.state !== 'closed') this.dec.close(); }
}
// a loop of the living room
export class Loop extends Clip {
  constructor(d, L, buf, small) { super({ w: d.w, h: d.h, codec: L.codec, gop: L.gop }, small ? 20 : 26); this.length = L.sizes.length; this.add(0, L.sizes, buf); }
  far(k) { return (k - this.want + this.length) % this.length; }
  ahead(f) { return [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (f + i) % this.length); }
}
// the whole film
export class Film extends Clip {
  constructor(canvas, stopsEl, data, small) {
    const d = data[small ? 'sd' : 'hd']; super(d, small ? 26 : 34); this.g = canvas.getContext('2d', { alpha: false }); canvas.width = d.w; canvas.height = d.h; this.end = data.cams.length - 1; this.shown = -1; this.loops = d.loops; stillPictures(this, stopsEl, data);
    this.first = new Promise(r => { this.onpic = () => { r(); this.onpic = null; }; }); this.load();
  }
  static async can(data) { try { return 'VideoDecoder' in window && (await VideoDecoder.isConfigSupported({ codec: data.hd.codec, codedWidth: 1920, codedHeight: 1080 })).supported; } catch { return false; } }
  // pieces of a second or so arrive one after the other: the one the visitor stands in first, then what comes next
  async load() {
    const left = [...this.d.packs], next = () => { let k = 0, best = 1e9; left.forEach((p, i) => { const m = p.at + p.sizes.length - 1, d = m < this.want ? (this.want - m) * 3 + 300 : p.at - this.want; if (d < best) { best = d; k = i; } }); return left.splice(k, 1)[0]; };
    const worker = async () => {
      while (left.length && !this.dead) {
        const p = next();
        try { const r = await fetch(p.file); if (!r.ok) throw new Error(r.status); this.add(p.at, p.sizes, await r.arrayBuffer()); this.fill(this.want); }
        catch (e) { p.tries = (p.tries || 0) + 1; if (p.tries < 6) { left.push(p); await new Promise(r => setTimeout(r, 700 * p.tries)); } else console.warn('film piece', p.file, e); }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }
  ready(f) { return this.blobs.has(Math.min(this.end, Math.max(0, Math.round(f)))); }
  ahead(f) { if (this.plan) return this.plan; const o = []; for (let k = 0; k < 14; k++) { const a = f + k * this.dir; if (a >= 0 && a <= this.end) o.push(a); } return o; }
  show(f) {
    f = Math.round(f); if (f !== this.want) this.dir = f > this.want ? 1 : -1; this.fill(f);
    let best = -1, bd = 1e9; this.maps.forEach((_, k) => { const d = Math.abs(k - f); if (d < bd) { bd = d; best = k; } });
    if (best >= 0 && best !== this.shown) { this.g.drawImage(this.maps.get(best), 0, 0, this.d.w, this.d.h); this.shown = best; }
    return stillOn(this, f);
  }
}
// sharp still pictures for the places where the camera rests
function stillPictures(o, host, data) {
  host.innerHTML = ''; o.stops = data.stops.map(s => { const im = new Image(); im.alt = ''; im.decoding = 'async'; host.append(im); return { im, src: s.file, f: s.frame, on: false, ok: false }; });
  o.loadStops = i => [i, i + 1, i - 1].forEach(k => { const s = o.stops[k]; if (s && s.f >= 0 && !s.im.src) { s.im.src = s.src; s.im.decode().then(() => { s.ok = true; }, () => {}); } });
}
function stillOn(o, f) { o.stops.forEach(s => { const on = s.ok && s.f === o.shown && f === s.f; if (on !== s.on) { s.on = on; s.im.classList.toggle('on', on); } }); return o.shown; }

// The light player, for browsers without a video decoder: plays the room as WebP pictures.
// Frames arrive in packs: every sixth frame of the whole film first, so any spot can be shown almost at once,
// then the rest, nearest first. Only the frames around the current one are kept unpacked in memory.
export class LightFilm {
  constructor(canvas, stopsEl, data, kind, small) {
    this.c = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.d = data[kind]; this.loops = this.d.loops; this.kind = kind; this.keep = small ? 20 : 30;
    canvas.width = this.d.w; canvas.height = this.d.h;
    this.blobs = new Map(); this.maps = new Map(); this.busy = new Set();
    this.shown = -1; this.want = 0; this.dir = 1; this.dead = false;
    stopsEl.innerHTML = '';
    this.stops = data.stops.map((s) => { const im = new Image(); im.alt = ''; im.decoding = 'async'; stopsEl.append(im); return { im, src: s.file, f: s.frame, on: false, ok: false }; });
    this.first = new Promise(r => { this.gotFirst = r; });
    this.load();
  }
  async load() {
    const packs = [...this.d.packs], next = () => {
      // coarse packs in story order, then the fine ones nearest to where the visitor is
      let k = packs.findIndex(p => p.coarse);
      if (k < 0) { let best = 1e9; packs.forEach((p, i) => { const m = p.frames[p.frames.length >> 1], d = Math.abs(m - this.want); if (d < best) { best = d; k = i; } }); }
      return packs.splice(k, 1)[0];
    };
    const worker = async () => {
      while (packs.length && !this.dead) {
        const p = next();
        try {
          const buf = await (await fetch(p.file)).arrayBuffer(); let o = 0;
          p.frames.forEach((f, i) => { this.blobs.set(f, new Blob([new Uint8Array(buf, o, p.sizes[i])], { type: 'image/webp' })); o += p.sizes[i]; });
          this.fill(this.want);
        } catch (e) { console.warn('film pack', p.file, e); }
      }
    };
    await Promise.all([worker(), worker()]);
  }
  loadStops(i) { [i, i + 1, i - 1].forEach(k => { const s = this.stops[k]; if (s && !s.im.src) { s.im.src = s.src; s.im.decode().then(() => { s.ok = true; }, () => {}); } }); }
  ready() { return true; }
  unpack(f) {
    if (this.maps.has(f) || this.busy.has(f) || !this.blobs.has(f) || this.busy.size > 5) return;
    this.busy.add(f);
    createImageBitmap(this.blobs.get(f)).then(b => {
      this.busy.delete(f); if (this.dead) { b.close(); return; }
      this.maps.set(f, b); this.gotFirst();
      if (this.maps.size > this.keep) { // let go of the frame furthest from here
        let far = -1, fd = -1; this.maps.forEach((_, k) => { const d = Math.abs(k - this.want) + ((k - this.want) * this.dir < 0 ? (this.plan ? 1000 : 4) : 0); if (d > fd) { fd = d; far = k; } });
        this.maps.get(far).close(); this.maps.delete(far);
      }
      this.fill(this.want);
    }, () => this.busy.delete(f));
  }
  // unpack the frame we need, then the ones coming up in the direction of travel, then a few behind
  fill(f) {
    if (this.plan) { let hit = false; for (const k of this.plan) if (this.blobs.has(k)) { this.unpack(k); hit = true; } if (hit) return; }
    const reach = this.keep - 8; let any = false;
    for (let k = 0; k <= reach; k++) { const a = f + k * this.dir * (this.step || 1), b = f - k * this.dir; if (this.blobs.has(a)) { this.unpack(a); any = true; } if (k < 7 && this.blobs.has(b)) { this.unpack(b); any = true; } }
    if (!any) { let best = -1, bd = 1e9; this.blobs.forEach((_, k) => { const d = Math.abs(k - f); if (d < bd) { bd = d; best = k; } }); if (best >= 0) this.unpack(best); }
  }
  // returns the frame really on screen, so the live layer can stand exactly where the picture was taken
  show(f) {
    f = Math.round(f);
    if (f !== this.want) { this.dir = f > this.want ? 1 : -1; this.step = Math.max(1, Math.min(12, Math.round(Math.abs(f - this.want)))); this.want = f;   // a fast flick looks further ahead, in bigger steps
      this.fill(f); }
    let best = -1, bd = 1e9;
    this.maps.forEach((_, k) => { const d = Math.abs(k - f); if (d < bd) { bd = d; best = k; } });
    if (best >= 0 && best !== this.shown) { this.g.drawImage(this.maps.get(best), 0, 0, this.d.w, this.d.h); this.shown = best; }
    this.stops.forEach(s => { const on = s.ok && s.f === this.shown && f === s.f; if (on !== s.on) { s.on = on; s.im.classList.toggle('on', on); } });
    return this.shown;
  }
  destroy() { this.dead = true; this.maps.forEach(b => b.close()); this.maps.clear(); this.blobs.clear(); }
}
