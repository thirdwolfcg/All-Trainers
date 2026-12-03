// Run from the repo root: (cd scripts/seed-art && npm i --no-save opentype.js sharp) then node scripts/seed-art/generate.mjs
// Generates the Zomi seed artwork: illustrated portraits and branded covers.
// Output mirrors storage: <out>/<bucket>/<account>/<file>
import fs from 'fs';
import path from 'path';
import opentype from 'opentype.js';
import sharp from 'sharp';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = process.argv[2] || path.join(ROOT, 'supabase/seed-images');
const VI = path.join(ROOT, 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons');
const _b = fs.readFileSync(`${VI}/Fonts/Ionicons.ttf`);
const font = opentype.parse(_b.buffer.slice(_b.byteOffset, _b.byteOffset + _b.byteLength));
const glyphs = JSON.parse(fs.readFileSync(`${VI}/glyphmaps/Ionicons.json`, 'utf8'));

/** SVG path for an Ionicon, size px, top-left at x,y. */
function icon(name, x, y, size) {
  const g = font.charToGlyph(String.fromCodePoint(glyphs[name]));
  const scale = size / font.unitsPerEm;
  const bb = g.getBoundingBox();
  const w = (bb.x2 - bb.x1) * scale, h = (bb.y2 - bb.y1) * scale;
  // centre the glyph's ink inside the size x size box
  const ox = x + (size - w) / 2 - bb.x1 * scale;
  const oy = y + (size - h) / 2 + bb.y2 * scale;
  return g.getPath(ox, oy, size).toPathData(2);
}

// deterministic random
function rng(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const grain = (id, op = 0.07) => `
  <filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 ${op}"/></feComponentTransfer>
  </filter>`;

/* ------------------------------ covers ------------------------------ */

function pattern(kind, W, H, r, color = '#fff') {
  const out = [];
  if (kind === 'arcs') {
    const cx = W * (0.15 + r() * 0.2), cy = H * (0.9 + r() * 0.2);
    for (let i = 1; i < 14; i++) out.push(`<circle cx="${cx}" cy="${cy}" r="${i * H * 0.11}" fill="none" stroke="${color}" stroke-opacity="${0.16 - i * 0.008}" stroke-width="2"/>`);
  } else if (kind === 'stripes') {
    for (let i = -10; i < 30; i++) out.push(`<rect x="${i * 70}" y="-${H}" width="22" height="${H * 3}" fill="${color}" opacity="0.07" transform="rotate(28 ${W / 2} ${H / 2})"/>`);
  } else if (kind === 'dots') {
    for (let x = 30; x < W; x += 44) for (let y = 30; y < H; y += 44) out.push(`<circle cx="${x}" cy="${y}" r="3" fill="${color}" opacity="${0.06 + 0.1 * (x / W)}"/>`);
  } else if (kind === 'waves') {
    for (let i = 0; i < 9; i++) {
      const y0 = H * 0.45 + i * H * 0.07;
      let d = `M -20 ${y0}`;
      for (let x = 0; x <= W + 40; x += 40) d += ` Q ${x + 20} ${y0 + (i % 2 ? 14 : -14)} ${x + 40} ${y0}`;
      out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${0.22 - i * 0.02}" stroke-width="3"/>`);
    }
  } else if (kind === 'grid') {
    for (let x = 0; x < W; x += 60) out.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${color}" stroke-opacity="0.07" stroke-width="2"/>`);
    for (let y = 0; y < H; y += 60) out.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${color}" stroke-opacity="0.07" stroke-width="2"/>`);
  } else if (kind === 'arches') {
    const n = 5, w = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * w + w * 0.18, aw = w * 0.64, top = H * 0.38;
      out.push(`<path d="M ${x} ${H} V ${top + aw / 2} A ${aw / 2} ${aw / 2} 0 0 1 ${x + aw} ${top + aw / 2} V ${H} Z" fill="${color}" opacity="${0.08 + (i % 2) * 0.05}"/>`);
    }
  } else if (kind === 'rays') {
    const cx = W * 0.2, cy = -H * 0.1;
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI / 2) * (i / 15) + 0.05;
      out.push(`<path d="M ${cx} ${cy} L ${cx + Math.cos(a) * W * 1.6} ${cy + Math.sin(a) * W * 1.6} L ${cx + Math.cos(a + 0.035) * W * 1.6} ${cy + Math.sin(a + 0.035) * W * 1.6} Z" fill="${color}" opacity="0.06"/>`);
    }
  } else if (kind === 'stars') {
    for (let i = 0; i < 90; i++) out.push(`<circle cx="${r() * W}" cy="${r() * H * 0.8}" r="${0.8 + r() * 2.4}" fill="${color}" opacity="${0.25 + r() * 0.6}"/>`);
  } else if (kind === 'snow') {
    for (let i = 0; i < 70; i++) out.push(`<circle cx="${r() * W}" cy="${r() * H}" r="${2 + r() * 6}" fill="${color}" opacity="${0.15 + r() * 0.45}"/>`);
  } else if (kind === 'synth') {
    const hz = H * 0.62;
    for (let i = 0; i < 12; i++) { const y = hz + Math.pow(i / 11, 1.8) * (H - hz); out.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#ff7ad9" stroke-opacity="0.55" stroke-width="2"/>`); }
    for (let i = -12; i <= 12; i++) out.push(`<line x1="${W / 2 + i * 30}" y1="${hz}" x2="${W / 2 + i * 200}" y2="${H}" stroke="#ff7ad9" stroke-opacity="0.5" stroke-width="2"/>`);
    out.push(`<circle cx="${W * 0.3}" cy="${hz}" r="${H * 0.26}" fill="url(#sun)"/>`);
    for (let i = 0; i < 6; i++) out.push(`<rect x="${W * 0.3 - H * 0.27}" y="${hz - H * 0.03 - i * H * 0.045}" width="${H * 0.54}" height="${4 + i * 1.5}" fill="#2a0f4a"/>`);
  } else if (kind === 'horizon') {
    out.push(`<circle cx="${W * 0.28}" cy="${H * 0.56}" r="${H * 0.2}" fill="#FFE2A8" opacity="0.9"/>`);
    out.push(`<rect x="0" y="${H * 0.58}" width="${W}" height="${H * 0.42}" fill="url(#water)"/>`);
    for (let i = 0; i < 7; i++) out.push(`<rect x="${W * 0.28 - H * (0.18 - i * 0.02)}" y="${H * 0.61 + i * H * 0.045}" width="${H * (0.36 - i * 0.04)}" height="5" rx="2.5" fill="#FFE2A8" opacity="${0.6 - i * 0.07}"/>`);
  }
  return out.join('\n');
}

function cover({ W, H, c1, c2, accent = '#ffffff', ic, pat, seed, iconSize = 0.52, iconX = 0.66, dark = false }) {
  const r = rng(seed);
  const s = H * iconSize;
  const ix = W * iconX - s / 2, iy = H * 0.5 - s / 2;
  const blobs = Array.from({ length: 3 }, (_, i) => {
    const cx = W * (0.1 + r() * 0.8), cy = H * (0.1 + r() * 0.8), rad = H * (0.35 + r() * 0.35);
    return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="url(#glow${i % 2})"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <radialGradient id="glow0"><stop offset="0" stop-color="#ffffff" stop-opacity="${dark ? 0.12 : 0.28}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow1"><stop offset="0" stop-color="${accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B6E9E" stop-opacity="0.9"/><stop offset="1" stop-color="#1B2F57" stop-opacity="0.95"/></linearGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD36E"/><stop offset="1" stop-color="#FF4FA3"/></linearGradient>
    ${grain('g')}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${blobs}
  ${pattern(pat, W, H, r)}
  ${ic ? `<path d="${icon(ic, ix - s * 0.55, iy - s * 0.2, s * 1.9)}" fill="#ffffff" opacity="0.07"/>` : ''}
  ${ic ? `<path d="${icon(ic, ix + 6, iy + 10, s)}" fill="#000000" opacity="0.12"/>` : ''}
  ${ic ? `<path d="${icon(ic, ix, iy, s)}" fill="#ffffff" opacity="0.95"/>` : ''}
  <rect width="${W}" height="${H}" filter="url(#g)"/>
</svg>`;
}

const P = {
  plum: ['#4B2E83', '#9C7BD1'], dusk: ['#2A1747', '#7A4FB8'], lilac: ['#8E6CC7', '#E6D9F7'],
  blush: ['#B4477A', '#F3C1D6'], rose: ['#8E2F5A', '#E58BB0'], coral: ['#E2552F', '#8E2F5A'],
  dawn: ['#F08A5D', '#B83B5E'], mint: ['#1F6B4E', '#8CCBA8'], night: ['#121633', '#3B2A6B'],
  amber: ['#7A2E0E', '#F2A541'], ember: ['#B91C1C', '#F59E0B'], ink: ['#1C1A22', '#4B2E83'],
  steel: ['#25303D', '#5B7083'], gold: ['#E59B2D', '#E2552F'], red: ['#7F1D1D', '#E04444'],
  sky: ['#2F4F8A', '#8FB3E8'], teal: ['#0F5E63', '#5FC0B5'], retro: ['#2a0f4a', '#7b2cbf'],
};

// [account, file, palette, icon, pattern, opts]
const SERIES = [
  ['maya', 'reformer-flow', 'plum', 'body', 'arcs'],
  ['maya', 'barre-burn', 'dawn', 'sparkles', 'stripes'],
  ['maya', 'jumpboard-cardio', 'lilac', 'trending-up', 'dots'],
  ['maya', 'sculpt-stretch', 'blush', 'flower', 'arches'],
  ['maya', 'teaser-clinic', 'dusk', 'star', 'rays'],
  ['jordan', 'throwback-ride', 'retro', 'bicycle', 'synth'],
  ['jordan', 'hiit-express', 'gold', 'stopwatch', 'dots'],
  ['jordan', 'pop-diva-ride', 'rose', 'mic', 'arcs'],
  ['priya', 'vinyasa-60', 'mint', 'sunny', 'rays'],
  ['priya', 'yin-sound', 'night', 'moon', 'stars'],
  ['priya', 'candlelight-flow', 'amber', 'flame', 'dots'],
  ['priya', 'power-flow', 'ember', 'flame', 'stripes'],
  ['priya', 'restorative-workshop', 'teal', 'leaf', 'waves'],
  ['theo', 'lift-lab', 'ink', 'barbell', 'grid'],
  ['theo', 'strength-101', 'sky', 'fitness', 'grid'],
  ['sasha', 'barre-classic', 'blush', 'flower', 'arches'],
  ['sasha', 'pop-sculpt', 'rose', 'musical-notes', 'dots'],
  ['sasha', 'weekend-barre', 'lilac', 'cafe', 'arches'],
  ['nia', 'boxing-basics', 'red', 'flame', 'stripes'],
  ['nia', 'fight-club-hiit', 'ink', 'flash', 'stripes'],
  ['nia', 'box-core', 'ember', 'body', 'grid'],
  ['luca', 'lakeside-bootcamp', 'teal', 'water', 'waves'],
  ['luca', 'run-club-intervals', 'gold', 'footsteps', 'waves'],
];

const STUDIOS = [
  ['maya', 'studio-lumen', 'lilac', 'sunny', 'rays'],
  ['jordan', 'studio-spoke', 'coral', 'bicycle', 'arcs'],
  ['priya', 'studio-stillwater', 'mint', 'water', 'waves'],
  ['theo', 'studio-forge', 'ink', 'flame', 'grid'],
  ['sasha', 'studio-pointe', 'blush', null, 'arches'],
  ['nia', 'studio-knockout', 'red', 'flash', 'stripes'],
  ['luca', 'studio-sloans-lake', 'dawn', null, 'horizon'],
  ['priya', 'studio-ember', 'ember', 'flame', 'rays'],
];

const EVENTS = [
  ['luca', 'event-run-club', 'dawn', 'footsteps', 'horizon'],
  ['jordan', 'event-90s-night', 'retro', 'musical-notes', 'synth'],
  ['maya', 'event-brunch', 'blush', 'wine', 'dots'],
  ['priya', 'event-full-moon', 'night', 'moon', 'stars'],
  ['maya', 'event-holiday-social', 'plum', 'gift', 'snow'],
  ['nia', 'event-fight-night', 'red', 'trophy', 'rays'],
];

const PHOTO_POSTS = [
  ['maya', 'post-golden-hour', 'lilac', 'sunny', 'arches'],
  ['priya', 'post-morning-light', 'mint', 'leaf', 'rays'],
  ['theo', 'post-new-rack', 'ink', 'barbell', 'grid'],
  ['nia', 'post-new-bags', 'red', 'flash', 'stripes'],
  ['luca', 'post-snowy-loop', 'sky', 'snow', 'snow'],
  ['sasha', 'post-grip-socks', 'rose', 'heart', 'dots'],
];

const STORIES = [
  ['jordan', 'story-ride', 'retro', 'bicycle', 'synth'],
  ['luca', 'story-lake', 'dawn', null, 'horizon'],
];

async function write(bucket, account, file, svg, fmt = 'jpg') {
  const dir = path.join(OUT, bucket, account);
  fs.mkdirSync(dir, { recursive: true });
  const img = sharp(Buffer.from(svg));
  const buf = fmt === 'png' ? await img.png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer() : await img.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  fs.writeFileSync(path.join(dir, `seed-${file}.${fmt}`), buf);
  return buf.length;
}

/* ------------------------------ portraits ------------------------------ */

const SKIN = { 1: '#F6D7C3', 2: '#EBC1A0', 3: '#D9A07A', 4: '#B97A56', 5: '#8D5A3B', 6: '#5E3A26' };
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * (1 + amt)))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
};

function portrait({ bg, skin, hair, hairColor, shirt, neck = 'crew', glasses, earrings, beard, headband, seed }) {
  const S = 512, cx = 256, hy = 228, hw = 92, hh = 112;
  const sk = SKIN[skin], skD = shade(sk, -0.14), hc = hairColor;
  const r = rng(seed);
  const back = {
    long: `<path d="M ${cx - 112} ${hy - 30} Q ${cx - 130} ${hy + 140} ${cx - 98} ${hy + 205} L ${cx + 98} ${hy + 205} Q ${cx + 130} ${hy + 140} ${cx + 112} ${hy - 30} Z" fill="${hc}"/>`,
    bob: `<path d="M ${cx - 110} ${hy - 20} Q ${cx - 122} ${hy + 70} ${cx - 96} ${hy + 108} L ${cx + 96} ${hy + 108} Q ${cx + 122} ${hy + 70} ${cx + 110} ${hy - 20} Z" fill="${hc}"/>`,
    afro: `<circle cx="${cx}" cy="${hy - 34}" r="148" fill="${hc}"/>`,
    curlylong: Array.from({ length: 16 }, (_, i) => { const a = Math.PI * (0.05 + (i / 15) * 0.9); return `<circle cx="${cx + Math.cos(a) * 118 * (i % 2 ? 1 : -1) * (i < 8 ? 1 : 1)}" cy="${hy - 10 + Math.sin(a) * 150}" r="${46 + r() * 10}" fill="${hc}"/>`; }).join(''),
    ponytail: `<path d="M ${cx + 84} ${hy - 60} Q ${cx + 175} ${hy - 20} ${cx + 140} ${hy + 120} Q ${cx + 128} ${hy + 40} ${cx + 70} ${hy - 20} Z" fill="${hc}"/>`,
  };
  const top = {
    short: `<path d="M ${cx - 96} ${hy - 6} Q ${cx - 104} ${hy - 128} ${cx} ${hy - 132} Q ${cx + 104} ${hy - 128} ${cx + 96} ${hy - 6} Q ${cx + 70} ${hy - 78} ${cx - 10} ${hy - 82} Q ${cx - 66} ${hy - 80} ${cx - 96} ${hy - 6} Z" fill="${hc}"/>`,
    buzz: `<path d="M ${cx - 93} ${hy - 30} Q ${cx - 94} ${hy - 118} ${cx} ${hy - 120} Q ${cx + 94} ${hy - 118} ${cx + 93} ${hy - 30} Q ${cx + 60} ${hy - 92} ${cx} ${hy - 94} Q ${cx - 60} ${hy - 92} ${cx - 93} ${hy - 30} Z" fill="${hc}" opacity="0.92"/>`,
    sweep: `<path d="M ${cx - 100} ${hy + 20} Q ${cx - 116} ${hy - 134} ${cx + 10} ${hy - 134} Q ${cx + 112} ${hy - 130} ${cx + 100} ${hy + 10} Q ${cx + 96} ${hy - 62} ${cx + 40} ${hy - 76} Q ${cx - 20} ${hy - 40} ${cx - 82} ${hy - 50} Q ${cx - 96} ${hy - 20} ${cx - 100} ${hy + 20} Z" fill="${hc}"/>`,
    bangs: `<path d="M ${cx - 104} ${hy + 10} Q ${cx - 112} ${hy - 132} ${cx} ${hy - 134} Q ${cx + 112} ${hy - 132} ${cx + 104} ${hy + 10} L ${cx + 88} ${hy - 40} Q ${cx} ${hy - 52} ${cx - 88} ${hy - 40} Z" fill="${hc}"/>`,
    curly: Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.05 + (i / 10) * 0.9); return `<circle cx="${cx + Math.cos(a) * 92}" cy="${hy - 40 + Math.sin(a) * 92}" r="${30 + r() * 8}" fill="${hc}"/>`; }).join(''),
    none: '',
  };
  const styles = {
    bun: [`<circle cx="${cx}" cy="${hy - 150}" r="46" fill="${hc}"/>`, top.sweep],
    ponytail: [back.ponytail, top.sweep],
    long: [back.long, top.sweep],
    bob: [back.bob, top.bangs],
    afro: [back.afro, top.none],
    curlylong: [back.curlylong, top.curly],
    short: ['', top.short],
    buzz: ['', top.buzz],
    curly: ['', top.curly],
    sweep: ['', top.sweep],
  }[hair];

  const neckline = neck === 'v'
    ? `<path d="M ${cx - 34} 356 L ${cx} 408 L ${cx + 34} 356 Z" fill="${skD}"/>`
    : `<path d="M ${cx - 40} 352 Q ${cx} 386 ${cx + 40} 352 Z" fill="${skD}"/>`;
  const eyeY = hy + 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>${grain('g', 0.05)}
    <radialGradient id="bgg" cx="0.3" cy="0.2" r="1"><stop offset="0" stop-color="${shade(bg, 0.08)}"/><stop offset="1" stop-color="${shade(bg, -0.08)}"/></radialGradient></defs>
  <rect width="${S}" height="${S}" fill="url(#bgg)"/>
  <circle cx="${S * (0.15 + r() * 0.7)}" cy="${S * (0.1 + r() * 0.3)}" r="${90 + r() * 60}" fill="#ffffff" opacity="0.18"/>
  ${styles[0]}
  <path d="M ${cx - 168} ${S} Q ${cx - 160} 372 ${cx - 60} 352 L ${cx + 60} 352 Q ${cx + 160} 372 ${cx + 168} ${S} Z" fill="${shirt}"/>
  <rect x="${cx - 34}" y="${hy + 70}" width="68" height="${352 - hy - 62}" rx="20" fill="${skD}"/>
  ${neckline}
  <ellipse cx="${cx - hw + 2}" cy="${eyeY + 16}" rx="14" ry="22" fill="${skD}"/>
  <ellipse cx="${cx + hw - 2}" cy="${eyeY + 16}" rx="14" ry="22" fill="${skD}"/>
  ${earrings ? `<circle cx="${cx - hw + 2}" cy="${eyeY + 44}" r="7" fill="#E8B84A"/><circle cx="${cx + hw - 2}" cy="${eyeY + 44}" r="7" fill="#E8B84A"/>` : ''}
  <ellipse cx="${cx}" cy="${hy}" rx="${hw}" ry="${hh}" fill="${sk}"/>
  ${beard ? `<path d="M ${cx - 86} ${hy + 10} Q ${cx - 84} ${hy + 118} ${cx} ${hy + 120} Q ${cx + 84} ${hy + 118} ${cx + 86} ${hy + 10} Q ${cx + 60} ${hy + 70} ${cx} ${hy + 72} Q ${cx - 60} ${hy + 70} ${cx - 86} ${hy + 10} Z" fill="${hc}" opacity="0.9"/>` : ''}
  ${styles[1]}
  ${headband ? `<path d="M ${cx - 96} ${hy - 50} Q ${cx} ${hy - 96} ${cx + 96} ${hy - 50}" fill="none" stroke="${headband}" stroke-width="18" stroke-linecap="round"/>` : ''}
  <path d="M ${cx - 58} ${eyeY - 26} Q ${cx - 38} ${eyeY - 36} ${cx - 18} ${eyeY - 28}" fill="none" stroke="${shade(hc, 0.05)}" stroke-width="7" stroke-linecap="round"/>
  <path d="M ${cx + 18} ${eyeY - 28} Q ${cx + 38} ${eyeY - 36} ${cx + 58} ${eyeY - 26}" fill="none" stroke="${shade(hc, 0.05)}" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="${cx - 38}" cy="${eyeY}" rx="8" ry="10" fill="#2A2230"/>
  <ellipse cx="${cx + 38}" cy="${eyeY}" rx="8" ry="10" fill="#2A2230"/>
  <circle cx="${cx - 35}" cy="${eyeY - 3}" r="2.5" fill="#fff"/>
  <circle cx="${cx + 41}" cy="${eyeY - 3}" r="2.5" fill="#fff"/>
  ${glasses ? `<g fill="none" stroke="#2A2230" stroke-width="5"><circle cx="${cx - 38}" cy="${eyeY}" r="24"/><circle cx="${cx + 38}" cy="${eyeY}" r="24"/><path d="M ${cx - 14} ${eyeY} Q ${cx} ${eyeY - 8} ${cx + 14} ${eyeY}"/></g>` : ''}
  <path d="M ${cx - 4} ${eyeY + 22} Q ${cx - 12} ${eyeY + 44} ${cx + 4} ${eyeY + 46}" fill="none" stroke="${shade(sk, -0.25)}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="${cx - 54}" cy="${eyeY + 40}" r="15" fill="#E86A7A" opacity="0.18"/>
  <circle cx="${cx + 54}" cy="${eyeY + 40}" r="15" fill="#E86A7A" opacity="0.18"/>
  <path d="M ${cx - 26} ${eyeY + 62} Q ${cx} ${eyeY + 82} ${cx + 26} ${eyeY + 62}" fill="${beard ? '#ffffff' : '#7A2E3A'}" stroke="${beard ? shade(hc, -0.2) : '#7A2E3A'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect width="${S}" height="${S}" filter="url(#g)"/>
</svg>`;
}

const H = { black: '#1E1A1A', brown: '#5A3825', dark: '#2E211C', blonde: '#D9B26F', auburn: '#8A3B22', ginger: '#B5562A', gray: '#8D8A8F', plum: '#5B3A8C' };
const BG = ['#EEEAF4', '#F6E4EC', '#E2F2EA', '#E6ECF7', '#F7ECE1', '#FBF0DC'];
const PEOPLE = [
  ['maya', { skin: 2, hair: 'bun', hairColor: H.black, shirt: '#4B2E83', earrings: true, bg: BG[0] }],
  ['jordan', { skin: 4, hair: 'curly', hairColor: H.dark, shirt: '#E2552F', headband: '#ffffff', bg: BG[4] }],
  ['priya', { skin: 4, hair: 'long', hairColor: H.black, shirt: '#1F6B4E', earrings: true, bg: BG[2] }],
  ['theo', { skin: 3, hair: 'short', hairColor: H.dark, shirt: '#1C1A22', beard: true, bg: BG[3] }],
  ['sasha', { skin: 1, hair: 'ponytail', hairColor: H.blonde, shirt: '#E58BB0', neck: 'v', bg: BG[1] }],
  ['nia', { skin: 6, hair: 'afro', hairColor: H.black, shirt: '#B91C1C', earrings: true, bg: BG[5] }],
  ['luca', { skin: 2, hair: 'sweep', hairColor: H.brown, shirt: '#2F4F8A', beard: true, bg: BG[3] }],
  ['remy', { skin: 1, hair: 'bob', hairColor: H.auburn, shirt: '#8E6CC7', glasses: true, bg: BG[0] }],
  ['kendall', { skin: 2, hair: 'long', hairColor: H.brown, shirt: '#8E2F5A', bg: BG[1] }],
  ['marcus', { skin: 4, hair: 'short', hairColor: H.black, shirt: '#2F4F8A', beard: true, bg: BG[4] }],
  ['tess', { skin: 2, hair: 'bob', hairColor: H.black, shirt: '#1F6B4E', bg: BG[2] }],
  ['dev', { skin: 4, hair: 'short', hairColor: H.black, shirt: '#4B2E83', glasses: true, bg: BG[0] }],
  ['riley', { skin: 2, hair: 'bun', hairColor: H.dark, shirt: '#E2552F', bg: BG[5] }],
  ['amara', { skin: 6, hair: 'afro', hairColor: H.dark, shirt: '#E9A23B', earrings: true, bg: BG[2] }],
  ['jules', { skin: 3, hair: 'ponytail', hairColor: H.dark, shirt: '#1C1A22', bg: BG[3] }],
  ['sofia', { skin: 3, hair: 'curlylong', hairColor: H.dark, shirt: '#B4477A', earrings: true, bg: BG[1] }],
  ['ben', { skin: 1, hair: 'short', hairColor: H.blonde, shirt: '#2F4F8A', bg: BG[4] }],
  ['hana', { skin: 2, hair: 'bob', hairColor: H.black, shirt: '#E58BB0', bg: BG[0] }],
  ['owen', { skin: 1, hair: 'short', hairColor: H.ginger, shirt: '#1F6B4E', beard: true, bg: BG[2] }],
  ['zara', { skin: 3, hair: 'long', hairColor: H.dark, shirt: '#8E6CC7', earrings: true, bg: BG[5] }],
  ['leo', { skin: 2, hair: 'buzz', hairColor: H.black, shirt: '#B91C1C', bg: BG[3] }],
  ['grace', { skin: 2, hair: 'ponytail', hairColor: H.black, shirt: '#4B2E83', glasses: true, bg: BG[1] }],
  ['mateo', { skin: 3, hair: 'curly', hairColor: H.brown, shirt: '#E9A23B', bg: BG[4] }],
  ['casey', { skin: 2, hair: 'sweep', hairColor: H.plum, shirt: '#1C1A22', neck: 'v', bg: BG[0] }],
  ['brandon', { skin: 1, hair: 'buzz', hairColor: H.brown, shirt: '#6B6675', bg: BG[3] }],
];

let total = 0, count = 0;
for (const [acct, o] of PEOPLE) { total += await write('avatars', acct, 'avatar', portrait({ ...o, seed: acct }), 'png'); count++; }
const wide = (list, bucket) => list.map(([acct, file, pal, ic, pat]) =>
  write(bucket, acct, file, cover({ W: 1200, H: 675, c1: P[pal][0], c2: P[pal][1], ic, pat, seed: file, dark: ['night', 'ink', 'retro', 'dusk'].includes(pal) })));
for (const p of [...wide(SERIES, 'covers'), ...wide(STUDIOS, 'covers'), ...wide(EVENTS, 'covers')]) { total += await p; count++; }
for (const [acct, file, pal, ic, pat] of PHOTO_POSTS) { total += await write('post-photos', acct, file, cover({ W: 1080, H: 1080, c1: P[pal][0], c2: P[pal][1], ic, pat, seed: file, iconX: 0.5, iconSize: 0.42 })); count++; }
for (const [acct, file, pal, ic, pat] of STORIES) { total += await write('post-photos', acct, file, cover({ W: 1080, H: 1920, c1: P[pal][0], c2: P[pal][1], ic, pat, seed: file, iconX: 0.5, iconSize: 0.3 })); count++; }
console.log(`${count} images, ${(total / 1024 / 1024).toFixed(2)} MB`);
