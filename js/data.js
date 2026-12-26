// All the words and work on the site live here. Edit this file to change content.

export const EMAIL = 'ronakbisht84@gmail.com';
export const LINKS = {
  behance: 'https://www.behance.net/ronakbisht',
  linkedin: 'https://www.linkedin.com/in/ronakbisht999',
  instagram: 'https://www.instagram.com/ronakgraphic.999/',
  spotify: 'https://open.spotify.com/playlist/3yXSVTAIa4t8dH3luyQ3CW',
  resume: 'files/Ronak-Bisht-Resume.pdf',
};

// The work itself is listed in work.js, which tools/build-work.py makes from the "FINAL PORTFOLIO - My Picks" folder (best first).
// The groups, and which of them sit behind "More", are set at the top of that tool.
import { VIDEO_WORK, DESIGN_WORK } from './work.js?v=4';

// Pieces kept off the site for now, and why. Delete a line to bring the piece back.
const HOLD = [
  'practice-piece-egotistical-battle-7878', 'personal-life-8ab3', 'personal-glitch-5b23',      // swear word on screen
  'bake-a-way-the-yummiest-cookies-5738',               // says "Cooming soon"
  'personal-k-like-a-russian-0e9b',                     // says "Russion"
  'veda-connection-ganesha-s-broken-tusk-ddb2',         // says "pursuitof"
  'the-wedding-invitation-0827', 'tu-hi-mujhe-9929',    // the couple has not said yes yet
  'cnn-laptop-cleaning-cell-d9e9', 'cnn-tank-wheel-robot-b4c5',    // CNN has not said yes yet
];
// what one piece of each group is called when it is opened
const KIND = { 'AI ads': 'AI ad', 'Talking heads': 'Talking head reel', 'Motion graphics': 'Motion graphics', '3D & animation': 'Animation', 'Product films': 'Product film', 'Bridal & beauty': 'Bridal reel', Events: 'Event reel', Documentary: 'Documentary reel', Lifestyle: 'Lifestyle reel', 'Podcast & type': 'Podcast edit', YouTube: 'YouTube video', 'Personal edits': 'Edit',
  'Social media': 'Social media post', 'Ad creatives': 'Ad creative', Illustrations: 'Illustration', 'YouTube thumbnails': 'YouTube thumbnail', Posters: 'Poster', Carousels: 'Carousel', Stories: 'Instagram story', 'Festive posts': 'Festive post', 'Web banners': 'Web banner', 'Brand identity': 'Brand identity', 'AI product photos': 'AI product photo', '3D renders': '3D render' };
const WHO = { 'Home Furnishing': 'a home furnishing brand', Resort: 'a resort', Education: 'an education brand', 'Hot Sauce': 'a hot sauce brand', 'Gift Boxes': 'a gift box brand', 'Fashion Pop-up': 'a fashion pop-up', 'Personal Stylist': 'a personal stylist', 'Faceless channel': 'a faceless channel' };
// the line under an opened piece: what it is and who it was for
const line = x => x.line || (x.client === 'Personal' ? `${x.kind}, personal work` : x.client === 'Practice piece' ? `${x.kind}, practice piece` : x.client ? `${x.kind} for ${WHO[x.client] || x.client}` : x.kind);
const load = (list, type) => list.map(c => ({ ...c, items: c.items.filter(x => !HOLD.includes(x.id)).map(x => { const o = { type, kind: KIND[c.label], ...x }; o.line = line(o); return o; }) }));
const VID = load(VIDEO_WORK, 'video'), DES = load(DESIGN_WORK, 'image');

const ALL = [...VID.flatMap(c => c.items), ...DES.flatMap(c => c.items)];
export const byId = id => ALL.find(x => x.id === id);

// "Best work" is the first group on both walls. Change the lists to change what people see first.
const REEL = { type: 'video', id: 'my-reel', title: 'My reel', line: '40 seconds, 6 projects', w: 1080, h: 1920, poster: 'work/p/my-reel.jpg', loop: 'work/p/my-reel.mp4', src: 'work/v/my-reel.mp4' };
const BEST_VIDEOS = ['raftaar-two-brothers-one-lucky-draw-2e56', 'the-night-marketer-the-ozar-case-study-ef8c', 'ruchoks-almond-praline-cf6e', 'lendingplate-get-ready-with-me-9958', 'the-night-marketer-five-ai-repos-ad42', 'personal-the-dream-4595', 'double-seven-cold-pressed-coconut-oil-18d3', 'akaari-the-jewellery-film-b289'];
const BEST_DESIGNS = ['double-seven-pressed-in-wood-fbff', 'the-night-marketer-grow-4-more-arms-b41a', 'akaari-emerald-drops-ce89', 'moha-protects-like-everything-df54', 'veda-connection-aadiyogi-74a6', 'personal-seedhe-maut-be9e', 'hot-sauce-add-heat-add-flavour-f456', 'personal-wave-magazine-af7d'];
export const VIDEOS = [{ label: 'Best work', main: true, items: [REEL, ...BEST_VIDEOS.map(byId)] }, ...VID];
export const DESIGNS = [{ label: 'Best work', main: true, items: BEST_DESIGNS.map(byId) }, ...DES];
const group = (list, name) => list.find(c => c.label === name).items;

const byClient = (name, max = 14) => {
  const v = VID.flatMap(c => c.items).filter(x => x.client === name), d = DES.flatMap(c => c.items).filter(x => x.client === name), out = [];
  for (let i = 0; out.length < max && (i < v.length || i < d.length); i++) { if (v[i]) out.push(v[i]); if (d[i] && out.length < max) out.push(d[i]); }
  return out;
};
// Case studies: three equal reels on the wall, and "See how I made it" opens the whole story as a page. Only true things here.
// `views` are real numbers from the client's Instagram. Add a line when there is a new screenshot; the badge and the result appear by themselves.
const VIEWS = { 'raftaar-groceries-in-30-minutes-3257': '120K' };
const reel = id => { const it = byId(id); if (it && VIEWS[id]) it.views = VIEWS[id]; return it; };
const m = (name, clip = true) => ({ poster: `work/case/${name}.jpg`, clip: clip ? `work/case/${name}.mp4` : '' });
export const CASES = [
  { label: 'Raftaar', title: 'Ads that feel like tiny films', key: 'Films', job: 'A grocery app that delivers in 30 minutes.', did: 'Funny little family stories, made with AI. The app comes in only when someone needs it.',
    show: ['raftaar-groceries-in-30-minutes-3257', 'raftaar-two-brothers-one-lucky-draw-2e56', 'raftaar-mausi-ki-sardi-day-1-8813'].map(reel), all: byClient('Raftaar'),
    made: 'Story ads, offer reels and cartoons', tools: ['chatgpt', 'gemini', 'elevenlabs', 'pr'],
    problem: 'Most grocery ads look the same: a product, a price and a logo. People scroll past them.', idea: 'Start with a small funny story at home. The app comes in only when someone in the story needs it.',
    how: 'How I <em>Made</em> it', steps: [
      { ...m('raf-1', false), h: 'The picture', p: 'First, one AI picture for every shot. Same faces, same house.' },
      { ...m('raf-2'), h: 'The raw clip', p: 'Each picture becomes a short AI clip where the person talks.' },
      { ...m('raf-3'), h: 'The edit', p: 'Then I cut it tight and add captions, sound and the logo.' }],
    compare: { src: 'work/case/raf-ab.mp4', poster: 'work/case/raf-ab.jpg', h: 'Drag to see the <em>Edit</em>', p: 'Left is the raw AI clip. Right is the same second in the finished ad: closer, with captions and the logo.' },
    result: { item: 'raftaar-groceries-in-30-minutes-3257', big: '120K', p: 'views on this one reel' } },
  { label: 'Double Seven', title: 'A host who does not exist', key: 'Exist', job: 'Cold pressed cooking and hair oils.', did: 'One AI host who talks like a neighbour, in a home that looks lived in.',
    show: ['double-seven-cold-pressed-coconut-oil-18d3', 'double-seven-in-the-kitchen-48f2', 'double-seven-diwali-with-maa-73e5'].map(reel), all: byClient('Double Seven'),
    made: 'AI ads and a Diwali film', tools: ['chatgpt', 'gemini', 'pr'],
    problem: 'The oils needed a real-looking person using them at home. A normal shoot needs a model, a kitchen and a crew.', idea: 'Make one AI host and keep her the same in every scene, so she feels like someone you know.',
    how: 'How I <em>Made</em> it', steps: [
      { ...m('ds-1', false), h: 'The picture', p: 'The host, the light and the real bottle, all in one AI picture.' },
      { ...m('ds-2'), h: 'The raw clip', p: 'The picture starts to move and talk.' },
      { ...m('ds-3'), h: 'The edit', p: 'Then I join the shots and add warmer colour, music and the logo.' }],
    more: { h: 'One host, every <em>Scene</em>', p: 'Same face, same saree, three places at home.', clips: [m('ds-a'), m('ds-b'), m('ds-c')] },
    say: 'No shoot. No studio. <em>No model</em>' },
  { label: 'Aditi Bhatia', title: 'Style advice you want to watch', key: 'Watch', job: 'A personal stylist who teaches on Instagram.', did: 'The advice was good, the old edits were plain. I gave her reels a look as good as her clothes.',
    show: ['personal-stylist-my-style-journey-0f34', 'personal-stylist-dress-with-confidence-316d', 'personal-stylist-the-stretch-pants-a276'].map(reel), all: ['personal-stylist-my-style-journey-0f34', 'personal-stylist-dress-with-confidence-316d', 'personal-stylist-the-stretch-pants-a276', 'personal-stylist-finding-your-style-293c'].map(reel),
    made: 'Talking head reels', tools: ['pr', 'ae', 'ps'],
    problem: 'Good advice, but the old edits were plain. One person talking, and nothing to make you stop.', idea: 'Make every reel look as good as the clothes she talks about.',
    how: 'What I <em>Changed</em>', steps: [
      { ...m('ad-1'), h: 'Big words', p: 'One strong word at a time, so you read along.' },
      { ...m('ad-2'), h: 'Clean cards', p: 'She says dress, you see the dress.' },
      { ...m('ad-3'), h: 'Close-ups', p: 'You see the fabric while she explains it.' }] },
];
// Services come after the case studies. `time` is how long it takes; empty = not shown. `ask` = no examples, it opens WhatsApp with this message.
const mix = (...lists) => { const out = []; for (let i = 0; i < 9; i++) for (const l of lists) if (l[i] && !out.includes(l[i])) out.push(l[i]); return out.slice(0, 18); };
const v = n => group(VID, n), g = n => group(DES, n);
export const SERVICES = [
  { title: 'Social media', icon: 'social', text: 'Your whole page, handled', work: mix(g('Social media'), v('Talking heads'), g('Stories'), g('Carousels')) },
  { title: 'Ads', icon: 'ads', text: 'Video and image, start to finish', work: mix(v('AI ads'), g('Ad creatives')) },
  { title: 'AI content', icon: 'ai', text: 'No shoot, no studio', work: mix(['double-seven-cold-pressed-coconut-oil-18d3', 'akaari-the-jewellery-film-b289', 'raftaar-two-brothers-one-lucky-draw-2e56', 'ruchoks-almond-praline-cf6e'].map(byId), g('AI product photos')) },
  { title: 'Automation', icon: 'auto', text: 'Posts and replies on autopilot', ask: 'Hi Ronak, I want to know about social media automation for my brand.' },
  { title: 'Brand design', icon: 'brand', text: 'One look, everywhere', work: mix(g('Brand identity'), g('Web banners'), g('Posters')) },
  { title: 'Video and motion', icon: 'video', text: 'Reels, launches and 3D', work: mix(v('Motion graphics'), v('3D & animation'), v('Product films')) },
];
// Real client reviews only, for example { text: 'What they said.', name: 'Name', role: 'Brand' }. While this is empty the site shows no reviews.
export const REVIEWS = [];

// everything made for one client, video and design taken in turn
// Tools say what they are for; they do not open work.
export const TOOLS = [
  { key: 'ps', name: 'Photoshop', use: 'Retouching and social media creatives', icon: 'assets/img/tools/ps.svg' },
  { key: 'ai', name: 'Illustrator', use: 'Illustrations and vector work', icon: 'assets/img/tools/ai.svg' },
  { key: 'pr', name: 'Premiere Pro', use: 'Reels, ads and long-form edits', icon: 'assets/img/tools/pr.svg' },
  { key: 'ae', name: 'After Effects', use: 'Motion graphics, captions and kinetic type', icon: 'assets/img/tools/ae.svg' },
  { key: 'id', name: 'InDesign', use: 'Catalogues and print layouts', icon: 'assets/img/tools/id.svg' },
  { key: 'muse', name: 'Muse AI', use: 'Automations, social media posting, organising and research', icon: 'img/muse.png' },
  { key: 'chatgpt', name: 'ChatGPT', use: 'AI images and research', icon: 'assets/img/tools/chatgpt.svg' },
  { key: 'claude', name: 'Claude', use: 'Research, planning, writing and video editing', icon: 'assets/img/tools/claude.svg' },
  { key: 'gemini', name: 'Gemini', use: 'AI images and AI videos', icon: 'assets/img/tools/gemini.svg' },
  { key: 'elevenlabs', name: 'ElevenLabs', use: 'Voice-overs for AI films', icon: 'assets/img/tools/elevenlabs.svg' },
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
    text: 'YouTube thumbnails for creators across niches, freelance design projects from concept to delivery, and personal posters to explore new styles.' },
  { year: '2024', clip: 'Veda Connection', grow: 1, when: 'Sep 2024 – Feb 2025', title: 'Veda Connection', role: 'Design intern',
    text: 'Social creatives and short-form video for product clients, plus website imagery, packaging, print catalogues and Instagram Stories.' },
  { year: '2025', clip: 'Freelance design + edit', grow: 1, when: 'Feb 2025 – Aug 2025', title: 'Freelance', role: 'Graphic designer & video editor',
    text: 'Instagram Reels, social creatives, thumbnails and digital assets for creators and brands, from concept to final delivery.' },
  { year: 'Now', clip: 'The Night Marketer', grow: 1.6, when: 'Aug 2025 – now', title: 'The Night Marketer', role: 'Video editor & motion designer', now: true,
    text: 'Short and long-form video for social, campaigns and brands, plus creatives and thumbnails. AI films, Premiere Pro and After Effects, with motion graphics, captions and sound design.' },
];
export const STUDY = [
  { label: 'Diploma in Design · DICE Academy · 2022', grow: 1 },
  { label: 'B.Com · University of Delhi · 2023–26', grow: 2 },
];

/* ---------- new site ---------- */
// Your phone number for the "Wanna call?" bubble, for example '+91 98765 43210'. Empty = it stays hidden.
export const PHONE = '+91 93549 00804';
export const HELLO = 'Hi Ronak, I saw your portfolio and want to talk about a project.';      // already typed when someone opens WhatsApp
export const LINES = ['Thumbnails, posters and freelance design projects.', 'Social creatives, short videos, packaging and catalogues.', 'Reels, social creatives and thumbnails for creators and brands.', 'AI films, edits, creatives and motion graphics for brands.'];
export const LOGOS = [null, 'assets/img/brands/veda.png', null, 'assets/img/brands/tnm.png'];
