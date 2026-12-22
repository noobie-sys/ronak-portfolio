#!/usr/bin/env python3
"""Turns the "Portfolio Website - Best Work" folder into light web copies for the site.

Run from anywhere:   python3 tools/build-work.py
Reads   ../Portfolio Website - Best Work/work.json
Writes  assets/work/v/*   (video: full, 6-second silent loop, poster)
        assets/work/g/*   (image: full, small card for the 3D wall)
        js/work.js        (the list the site reads)

Change PICK to choose which videos are shown, HOLD to keep pieces back until a client says yes.
Finished files are skipped, so running it again only makes what is missing.
"""
import json, os, re, shutil, subprocess, sys
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parent.parent
SRC = SITE.parent / 'Portfolio Website - Best Work'
OUT_V, OUT_G = SITE / 'assets/work/v', SITE / 'assets/work/g'
FF = shutil.which('ffmpeg') or str(Path.home() / '.local/bin_ff/ffmpeg')
FP = shutil.which('ffprobe') or str(Path.home() / '.local/bin_ff/ffprobe')

# ---- video: section order, and the pieces shown in each (file name without .mp4). Range first, not volume.
VIDEO_CATS = [
    ('ai', 'AI videos', 'AI Videos', [
        'double-seven-diwali-family-film', 'nutri-root-meal-shake-ad', 'raftaar-mausi-ki-sardi-day-1', 'akaari-jewellery-film',
        'kiraye-ka-ghar-story-film', 'double-seven-mustard-oil-ad', 'eirya-building-film', 'raftaar-beat-the-heat', 'money-talk-kids-story']),
    ('talking', 'Talking head', 'Talking Head', [
        'the-night-marketer-the-funeral', 'the-night-marketer-page-2-of-google', 'lendingplate-get-ready-with-me', 'styling-tips', 'dshoe-lounge-boots-guide']),
    ('motion', 'Motion graphics', 'Motion Graphics', [
        'veda-connection-diwali-slot-machine', 'hands-on-design-expo-invite', 'ui-morph-loop', 'arjuna-estates-the-legacy',
        'the-night-marketer-quotation-hand-off', 'vani-prakashan-dilip-kumar-book-launch', 'the-night-marketer-getting-sales-feels-tough']),
    ('3d', '3D', '3D', ['the-dream-act-1', '3d-portfolio-motion', 'cnn-laptop-cleaning-cell', 'cnn-tank-wheel-gantry-robot']),
    ('2d', '2D animation', '2D Animation', [
        'the-night-marketer-diwali-windows-film', 'dshoe-lounge-christmas-invitation', 'wagawoom-road-trip-film', 'holiday-greetings']),
    ('product', 'Product ads', 'Product and Brand Ads', [
        'veda-connection-enamel-collection', 'fronk-royale-monk-strap-film', 'alphonso-mango-tub', 'rajdhani-trusted-since-1966',
        'raftaar-summer-drinks', 'vinyasa-house-home-decor']),
    ('beauty', 'Beauty & bridal', 'Beauty and Bridal', [
        'daisy-maroon-bride-film', 'daisy-film-strips', 'daisy-step-by-step-ivory-saree', 'daisy-lotus-transition']),
    ('events', 'Events', 'Weddings and Events', ['wedding-film', 'aarushi-verma-new-year-ad', 'trousseau-workshop']),
    ('docu', 'Documentary', 'Interviews and Documentary', ['dekho-meri-dilli-trade-fair', 'dilli-haat-accessible-for-everyone', 'saras-aari-zardozi']),
    ('kinetic', 'Kinetic type', 'Kinetic Type and Podcast Edits', ['adhd-podcast-clip', 'purpose-from-birth', 'the-night-marketer-fonts-that-feel-like']),
    ('youtube', 'YouTube', 'YouTube', ['better-with-the-same-face', 'is-posture-hiding-your-height', 'do-jaw-trainers-work']),
    ('social', 'Social reels', 'Social Reels and UGC', ['uniqlo-top-3-picks', 'nice-packaging-ribbon-rose-bouquet', 'bakery-food-review']),
]
# The line under a video's title, where the client alone does not say enough.
VIDEO_META = {
    'kiraye-ka-ghar-story-film': 'Animated look', 'money-talk-kids-story': 'Illustrated story', 'raftaar-beat-the-heat': 'Raftaar · cartoon style',
    'ui-morph-loop': 'App & SaaS UI motion', 'the-night-marketer-quotation-hand-off': 'The Night Marketer · collage',
    'the-dream-act-1': 'Personal showreel · Blender', '3d-portfolio-motion': 'Personal · Blender',
    'wagawoom-road-trip-film': 'Wagawoom · paper collage', 'holiday-greetings': '2D animation', 'alphonso-mango-tub': 'Product ad',
    'trousseau-workshop': 'Event film', 'dilli-haat-accessible-for-everyone': 'Documentary',
    'cnn-laptop-cleaning-cell': 'CNN · machine explainer', 'cnn-tank-wheel-gantry-robot': 'CNN · machine explainer',
    'better-with-the-same-face': 'Faceless channel · full long-form', 'is-posture-hiding-your-height': 'Faceless channel · Short',
    'do-jaw-trainers-work': 'Faceless channel · Short', 'uniqlo-top-3-picks': 'UGC reel', 'bakery-food-review': 'UGC reel',
}

# ---- design: section order. Every image in a section is used.
DESIGN_CATS = [
    ('social', 'Social posts', 'Social Media Posts', 'Social post'),
    ('ai-shoots', 'AI product shoots', 'AI Product Shoots', 'AI product shoot'),
    ('carousels', 'Carousels', 'Carousels', 'Carousel'),
    ('meta-ads', 'Meta ads', 'Meta Ads', 'Meta ad'),
    ('stories', 'Stories', 'Stories', 'Instagram story'),
    ('festive', 'Festive posts', 'Festive Posts', 'Festive post'),
    ('banners', 'Web banners', 'Website and App Banners', 'Web banner'),
    ('listings', 'Product listings', 'Product Listing Images', 'Listing image'),
    ('blog', 'Blog covers', 'Blog Covers', 'Blog cover'),
    ('thumbs', 'Thumbnails', 'YouTube Thumbnails', 'YouTube thumbnail'),
    ('posters', 'Posters', 'Posters and Magazine Covers', 'Poster'),
    ('illustration', 'Illustration', 'Illustration', 'Illustration'),
    ('branding', 'Branding', 'Branding', 'Brand identity'),
    ('packaging', 'Packaging', 'Packaging and Print', 'Packaging & print'),
    ('event-design', 'Event design', 'Event Design', 'Event design'),
    ('invitations', 'Invitations', 'Invitations', 'Invitation'),
    ('3d-renders', '3D renders', '3D Renders', '3D render'),
]
CAROUSEL_TITLES = {
    'veda-sacred-stillness': 'Sacred Stillness', 'veda-hariyali-teej': 'Hariyali Teej', 'veda-jau-kheti': 'Jau Kheti',
    'tnm-shopify-hot-store': 'Shopify: hot store', 'tnm-shopify-editorial-blue': 'Shopify: editorial blue',
    'tnm-shopify-museum-shop': 'Shopify: museum shop', 'vani-prakashan-dilip-kumar': 'Dilip Kumar book',
}

# ---- held back until Ronak confirms the client is fine with it (see the folder's README).
#      Whole sections by key, plus every piece marked needs_client_ok in work.json.
HOLD_SECTIONS = {'beauty', 'invitations'}
SHOW_HELD = '--with-held' in sys.argv
# Pieces Ronak has said yes to, one by one ("Show all of them", 23 Dec 2026). A new piece in a held section, or a new
# needs_client_ok piece, still waits for his yes: add its file name (without the ending) here once he gives it.
APPROVED = {
    'cnn-laptop-cleaning-cell', 'cnn-tank-wheel-gantry-robot', 'wedding-film',
    'daisy-maroon-bride-film', 'daisy-film-strips', 'daisy-step-by-step-ivory-saree', 'daisy-lotus-transition',
    'invite-mahila-sangeet', 'invite-haldi-02', 'invite-mehandi-01', 'invite-ladies-sangeet', 'invite-vidai',
}
def is_held(key, stem, needs_ok=False):
    return (key in HOLD_SECTIONS or needs_ok) and stem not in APPROVED and not SHOW_HELD

ALIAS = {'The Night Marketer': ['TNM'], 'Veda Connection': ['Veda'], 'American Micronic': [], 'Dibha and snack brands': ['Snacks', 'Dibha']}
GENERIC = re.compile(r'^(post|poster|thumbnail|story|cover|guide|logo|features|food|lifestyle|illustration|shopify ad|invite)?$', re.I)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(' '.join(map(str, cmd[:6])) + '\n' + r.stderr[-800:])
    return r.stdout


def fps_of(path):
    out = run([FP, '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', str(path)]).strip().split('\n')[0]
    m = re.search(r'(\d+(?:\.\d+)?)(?:/(\d+(?:\.\d+)?))?', out)   # "30/1", "30000/1001", and odd ones like "30/1,"
    return float(m.group(1)) / float(m.group(2) or 1) if m and float(m.group(2) or 1) else 30.0


def mmss(s): return f'{int(s) // 60}:{int(s) % 60:02d}'


def video_job(v, stem):
    src, cover = SRC / v['file'], SRC / v['cover']
    w, h, secs = v['width'], v['height'], v['seconds']
    shape = 'portrait' if h > w * 1.15 else 'landscape' if w > h * 1.15 else 'square'
    full = {'portrait': 'scale=720:-2', 'landscape': 'scale=-2:720', 'square': 'scale=720:720'}[shape]
    small = {'portrait': (540, 960), 'landscape': (960, 540), 'square': (640, 640)}[shape]
    out, loop, poster = OUT_V / f'{stem}.mp4', OUT_V / f'{stem}-loop.mp4', OUT_V / f'{stem}-poster.jpg'
    long_form = secs > 150
    if not out.exists():
        vf = full + ':flags=lanczos' + (',fps=30' if fps_of(src) > 30.5 else '')
        audio = ['-c:a', 'aac', '-b:a', '80k' if long_form else '96k', '-ac', '2'] if v['has_sound'] else ['-an']
        tmp = out.with_suffix('.part.mp4')
        run([FF, '-y', '-v', 'error', '-i', src, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30' if long_form else '27',
             '-maxrate', '1000k' if long_form else '1800k', '-bufsize', '3600k', '-pix_fmt', 'yuv420p', *audio, '-movflags', '+faststart', tmp])
        tmp.rename(out)
    if not loop.exists():
        start = 0 if secs <= 8 else min(secs * .2, max(0, secs - 6.5))
        tmp = loop.with_suffix('.part.mp4')
        run([FF, '-y', '-v', 'error', '-ss', f'{start:.2f}', '-t', '6', '-i', src, '-vf', f'scale={small[0]}:{small[1]}:flags=lanczos,fps=30', '-an',
             '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-g', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp])
        tmp.rename(loop)
    if not poster.exists():
        im = Image.open(cover).convert('RGB'); im = im.resize(small, Image.LANCZOS); im.save(poster, 'JPEG', quality=82, optimize=True, progressive=True)
    return stem


def image_job(src, stem):
    full, card = OUT_G / f'{stem}.jpg', OUT_G / f'{stem}-card.jpg'
    if full.exists() and card.exists(): return
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGB', im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[3]); im = bg
    im = im.convert('RGB')
    a = im.copy(); a.thumbnail((1500, 1500), Image.LANCZOS); a.save(full, 'JPEG', quality=84, optimize=True, progressive=True)
    b = im.copy(); b.thumbnail((640, 640), Image.LANCZOS); b.save(card, 'JPEG', quality=80, optimize=True)


def design_title(x, noun):
    client, t = x['client'], re.sub(r'\s*\d+\s*$', '', x['title']).strip()
    for name in ([client] + ALIAS.get(client, []) if client else []):
        t = re.sub(r'^' + re.escape(name) + r'\b\s*[-–:]?\s*', '', t, flags=re.I).strip()
    t = re.sub(r'^(thumbnail|invite)\s*-\s*', '', t, flags=re.I).strip()
    t = re.sub(r'\s+final$', '', t, flags=re.I).strip()
    if t.lower() in ('desktop', 'mobile'): t = f'{noun}, {t.lower()}'      # a banner named only by its size
    if GENERIC.match(t):
        # "Akaari AI product shoot", "Mooz listing image": names like AI, Meta and YouTube keep their capitals
        low = noun if noun.split()[0] in ('AI', 'Meta', 'Instagram', 'YouTube', '3D') else noun[0].lower() + noun[1:]
        return (f'{client} {low}' if client and client != 'Personal' else noun), ('' if client else '')
    return t, (client or '')


def main():
    work = json.load(open(SRC / 'work.json'))
    OUT_V.mkdir(parents=True, exist_ok=True); OUT_G.mkdir(parents=True, exist_ok=True)
    held = []

    # ---------- videos ----------
    by_stem = {Path(v['file']).stem: v for v in work['videos']}
    vcats, jobs = [], []
    for key, label, cat, picks in VIDEO_CATS:
        items = []
        for stem in picks:
            v = by_stem[stem]; assert v['category'] == cat, (stem, v['category'])
            if is_held(key, stem, v['needs_client_ok']): held.append(f'video · {label} · {v["title"]}'); continue
            jobs.append((v, stem))
            who = VIDEO_META.get(stem) or v['client'] or v['note'] or label
            meta = ' · '.join(([ 'AI film' ] if key == 'ai' else []) + [who, mmss(v['seconds'])])
            items.append({'id': stem, 'title': v['title'], 'meta': meta, 'client': v['client'], 'w': v['width'], 'h': v['height'],
                          'poster': f'assets/work/v/{stem}-poster.jpg', 'loop': f'assets/work/v/{stem}-loop.mp4', 'src': f'assets/work/v/{stem}.mp4'})
        if items: vcats.append({'key': key, 'label': label, **({'ai': True} if key == 'ai' else {}), 'items': items})
    done = 0
    with ThreadPoolExecutor(4) as pool:
        for stem in pool.map(lambda a: video_job(*a), jobs):
            done += 1; print(f'video {done}/{len(jobs)}  {stem}', flush=True)

    # ---------- designs ----------
    dcats, seen = [], set()
    for key, label, cat, noun in DESIGN_CATS:
        rows = [x for x in work['graphics'] if x['category'] == cat]
        waiting = [x for x in rows if is_held(key, Path(x['file']).stem)]
        if waiting: held.append(f'design · {label} · {len(waiting)} images')
        rows = [x for x in rows if x not in waiting]
        if not rows: continue
        items = []
        if key == 'carousels':
            sets = OrderedDict()
            for x in rows: sets.setdefault(x['carousel'], []).append(x)
            for name, slides in sets.items():
                slides.sort(key=lambda s: s['file']); out = []
                for n, s in enumerate(slides, 1):
                    stem = f'{name}-{n:02d}'; image_job(SRC / s['file'], stem)
                    out.append({'src': f'assets/work/g/{stem}.jpg', 'card': f'assets/work/g/{stem}-card.jpg'})
                f = slides[0]
                items.append({'id': name, 'title': CAROUSEL_TITLES.get(name, name), 'meta': f'{f["client"]} · {len(slides)} slides', 'client': f['client'],
                              'w': f['width'], 'h': f['height'], 'card': out[0]['card'], 'src': out[0]['src'], 'slides': out})
        else:
            # one from each client in turn, so every set of five on the wall is a mix
            groups = OrderedDict()
            for x in rows: groups.setdefault(x['client'], []).append(x)
            for g in groups.values(): g.sort(key=lambda x: not x['featured'])
            order = []
            while any(groups.values()):
                for g in groups.values():
                    if g: order.append(g.pop(0))
            for x in order:
                stem = Path(x['file']).stem; assert stem not in seen, stem; seen.add(stem)
                image_job(SRC / x['file'], stem)
                title, meta = design_title(x, noun)
                if key == 'posters' and not x['client']: meta = 'Personal design'
                items.append({'id': stem, 'title': title, 'meta': meta or ('' if title == noun else noun), 'client': x['client'], 'w': x['width'], 'h': x['height'],
                              'card': f'assets/work/g/{stem}-card.jpg', 'src': f'assets/work/g/{stem}.jpg'})
        dcats.append({'key': key, 'label': label, **({'ai': True} if key == 'ai-shoots' else {}), 'items': items})
        print(f'design {label}: {len(items)}', flush=True)

    js = ('// Made by tools/build-work.py from the "Portfolio Website - Best Work" folder. Titles and lines can be edited here by hand;\n'
          '// running the tool again rewrites this file.\n'
          f'export const VIDEO_WORK = {json.dumps(vcats, indent=1, ensure_ascii=False)};\n\n'
          f'export const DESIGN_WORK = {json.dumps(dcats, indent=1, ensure_ascii=False)};\n')
    (SITE / 'js/work.js').write_text(js)
    print(f'\n{sum(len(c["items"]) for c in vcats)} videos in {len(vcats)} sections, {sum(len(c["items"]) for c in dcats)} designs in {len(dcats)} sections')
    if held: print('held back:\n  ' + '\n  '.join(held))


if __name__ == '__main__':
    main()
