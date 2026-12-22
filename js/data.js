// All the words and work on the site live here. Edit this file to change content.

export const EMAIL = 'ronakbisht84@gmail.com';
export const LINKS = {
  behance: 'https://www.behance.net/ronakbisht',
  instagram: 'https://www.instagram.com/ronakgraphic.999/',
  spotify: 'https://open.spotify.com/playlist/3yXSVTAIa4t8dH3luyQ3CW',
  resume: 'assets/Ronak-Bisht-Resume.pdf',
};

// The work itself (every video and design, with its files) is listed in work.js, which tools/build-work.py makes
// from the "Portfolio Website - Best Work" folder. This file decides how it is grouped and where it shows up.
import { VIDEO_WORK, DESIGN_WORK } from './work.js?v=1';

// the small line under the name on the wall
export const WALL_SUB = ['Designer', 'Editor'];   // the small line under the name on the wall, joined with "&"

export const VIDEOS = VIDEO_WORK.map(c => ({ ...c, items: c.items.map(v => ({ type: 'video', ...v })) }));
export const DESIGNS = DESIGN_WORK.map(c => ({ ...c, items: c.items.map(d => {
  const it = { type: 'image', ...d };
  // a carousel hangs on the wall as its first slide and opens as the whole set
  if (d.slides) it.slides = d.slides.map((sl, i) => ({ type: 'image', id: `${d.id}-${i + 1}`, title: d.title, meta: `${d.client} · slide ${i + 1} of ${d.slides.length}`, ...sl }));
  return it;
}) }));

const ALL = [...VIDEOS.flatMap(c => c.items), ...DESIGNS.flatMap(c => c.items)];
export const byId = id => ALL.find(x => x.id === id);
const ids = list => list.map(byId).filter(Boolean);
// everything made for one client, video and design taken in turn
const byClient = (name, max = 14) => {
  const v = VIDEOS.flatMap(c => c.items).filter(x => x.client === name), d = DESIGNS.flatMap(c => c.items).filter(x => x.client === name), out = [];
  for (let i = 0; out.length < max && (i < v.length || i < d.length); i++) { if (v[i]) out.push(v[i]); if (d[i] && out.length < max) out.push(d[i]); }
  return out;
};

// Tools say what they are for; they do not open work.
export const TOOLS = [
  { key: 'ps', use: 'Social creatives, thumbnails and retouching', name: 'Photoshop', icon: 'assets/img/tools/ps.svg' },
  { key: 'ai', use: 'Logos, packaging and vector work', name: 'Illustrator', icon: 'assets/img/tools/ai.svg' },
  { key: 'pr', use: 'Reels, ads and long-form edits', name: 'Premiere Pro', icon: 'assets/img/tools/pr.svg' },
  { key: 'ae', use: 'Motion graphics, captions and kinetic type', name: 'After Effects', icon: 'assets/img/tools/ae.svg' },
  { key: 'id', use: 'Catalogues and print layouts', name: 'InDesign', icon: 'assets/img/tools/id.svg' },
  { key: 'csp', use: 'Illustration and comic-style stories', name: 'Clip Studio Paint', icon: 'assets/img/tools/csp.svg' },
  { key: 'chatgpt', use: 'Scripts, hooks and research', name: 'ChatGPT', icon: 'assets/img/tools/chatgpt.svg' },
  { key: 'claude', use: 'Planning, writing and code-built motion', name: 'Claude', icon: 'assets/img/tools/claude.svg' },
  { key: 'gemini', use: 'AI images and video drafts', name: 'Gemini', icon: 'assets/img/tools/gemini.svg' },
  { key: 'elevenlabs', use: 'Voice-overs for AI films', name: 'ElevenLabs', icon: 'assets/img/tools/elevenlabs.svg' },
];

// Brands open the work made for them.
export const BRANDS = [
  { key: 'tnm', name: 'The Night Marketer', icon: 'assets/img/brands/tnm.png', work: byClient('The Night Marketer') },
  { key: 'raftaar', name: 'Raftaar', icon: 'assets/img/brands/raftaar.jpg', work: byClient('Raftaar') },
  { key: 'veda', name: 'Veda Connection', icon: 'assets/img/brands/veda.png', work: byClient('Veda Connection') },
  { key: 'doubleseven', name: 'Double Seven', icon: 'assets/img/brands/doubleseven.jpg', work: byClient('Double Seven') },
  { key: 'bakeaway', name: 'Bake a Way', icon: 'assets/img/brands/bakeaway.jpg', work: byClient('Bake a Way') },
  { key: 'audela', name: 'Studio Audela', icon: 'assets/img/brands/audela.png', work: [] },
];

// Each chapter of the story, and the pieces that open when it is tapped. Change `work` to choose what shows.
export const STORY = [
  { year: '2022', clip: 'Freelance designer', grow: 2.5, when: 'Mar 2022 – Aug 2024', title: 'Freelance', role: 'Graphic designer',
    text: 'YouTube thumbnails for creators across niches, freelance design projects from concept to delivery, and personal posters to explore new styles.',
    work: ids(['thumbnail-02', 'poster-09', 'thumbnail-07', 'poster-10', 'illustration-07', 'poster-11', 'thumbnail-03', 'self-portrait-with-butterflies']) },
  { year: '2024', clip: 'Veda Connection', grow: 1, when: 'Sep 2024 – Feb 2025', title: 'Veda Connection', role: 'Design intern',
    text: 'Social creatives and short-form video for product clients, plus website imagery, packaging, print catalogues and Instagram Stories.',
    work: ids(['veda-aadiyogi-shiv-idol', 'veda-connection-enamel-collection', 'veda-story-06', 'veda-gold-and-silver-balaji', 'veda-connection-diwali-slot-machine', 'veda-gift-box', 'veda-story-11', 'veda-heart-of-devotion']) },
  { year: '2025', clip: 'Freelance design + edit', grow: 1, when: 'Feb 2025 – Aug 2025', title: 'Freelance', role: 'Designer & editor',
    text: 'Instagram Reels, social creatives, thumbnails and digital assets for creators and brands, from concept to final delivery.',
    work: ids(['styling-tips', 'hot-sauce-wild-and-wonderful', 'dshoe-lounge-boots-guide', 'bake-a-way-paper-bags', 'fronk-royale-monk-strap-film', 'mooz-features-01', 'saras-aari-zardozi', 'b2m-travel-vietnam']) },
  { year: 'Now', clip: 'The Night Marketer', grow: 1.6, when: 'Aug 2025 – now', title: 'The Night Marketer', role: 'Designer & editor', now: true,
    text: 'Short and long-form video for social, campaigns and brands, plus creatives and thumbnails. AI films, Premiere Pro and After Effects, with motion graphics, captions and sound design.',
    work: ids(['the-night-marketer-the-funeral', 'tnm-headlines', 'double-seven-diwali-family-film', 'tnm-shopify-ad-01', 'raftaar-mausi-ki-sardi-day-1', 'tnm-stuck', 'nutri-root-meal-shake-ad', 'akaari-13']) },
];
export const STUDY = [
  { label: 'Diploma in Design · DICE Academy · 2022', grow: 1 },
  { label: 'B.Com · University of Delhi · 2023–26', grow: 2 },
];

// Designs lying on the bed.
export const BED_ART = ['tnm-headlines', 'raftaar-red-bull-range', 'double-seven-post-05', 'b2m-travel-vietnam', 'tnm-stuck'];

export const QUIPS = ['Privacy, bro 🙅‍♂️', 'Why are you lurking? 👀', 'Watch your own screen 😤', 'No peeking 🤫', 'Client work. Top secret 🔒'];
