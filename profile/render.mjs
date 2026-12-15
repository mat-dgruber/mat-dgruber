import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const PREVIEW_PATH = path.join(__dirname, 'data', 'preview.html');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const FONT_REG_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

// 5x7 pixel font for header name (uppercase A-Z, space, hyphen)
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

const FALLBACK_CLOUD_PATH =
  'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z';

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function getIconPath(slug) {
  const key = 'si' + slug[0].toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (icon && icon.path) return icon.path;
  return FALLBACK_CLOUD_PATH;
}

function generateSampleData(username) {
  const weeks = [];
  const now = new Date('2026-12-15T00:00:00Z');
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let total = 0;
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setUTCDate(start.getUTCDate() + w * 7 + d);
      const iso = dt.toISOString().slice(0, 10);
      const isStreakWindow = w >= 28 && w <= 31;
      const count = isStreakWindow
        ? Math.floor(rand() * 8) + 2
        : rand() > 0.38
          ? Math.floor(rand() * 7) + 1
          : 0;
      total += count;
      const level =
        count === 0
          ? 'NONE'
          : count <= 2
            ? 'FIRST_QUARTILE'
            : count <= 4
              ? 'SECOND_QUARTILE'
              : count <= 6
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';
      days.push({ date: iso, contributionCount: count, contributionLevel: level });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    fetchedAt: now.toISOString(),
    username,
    isSample: true,
    stats: {
      commits: 842,
      prs: 64,
      issues: 29,
      stars: 47,
      repos: 32,
      followers: 58,
    },
    languages: [
      { name: 'Go', color: '#00ADD8', size: 420000, percent: 34.0 },
      { name: 'TypeScript', color: '#3178C6', size: 350000, percent: 28.0 },
      { name: 'Python', color: '#3776AB', size: 240000, percent: 19.0 },
      { name: 'HTML/CSS', color: '#E34F26', size: 120000, percent: 10.0 },
      { name: 'Swift', color: '#F05138', size: 65000, percent: 5.0 },
      { name: 'Shell', color: '#89E051', size: 50000, percent: 4.0 },
    ],
    calendar: {
      totalContributions: total,
      weeks,
      currentStreak: { count: 14, start: '2026-12-02', end: '2026-12-15' },
      longestStreak: { count: 28, start: '2026-06-28', end: '2026-07-25' },
    },
  };
}

async function loadAvatarGrid(avatarPath) {
  const fullPath = path.join(ROOT_DIR, avatarPath);
  const meta = await sharp(fullPath).metadata();
  const w = meta.width || 1000;
  const h = meta.height || 1000;
  // Tighter crop focused on face (hair to chin)
  const side = Math.round(Math.min(w, h) * 0.64);
  const left = Math.round((w - side) / 2);
  const top = Math.round(Math.max(0, h * 0.04));

  const gridSize = 64;
  const { data } = await sharp(fullPath)
    .extract({ left, top, width: side, height: Math.min(side, h - top) })
    .grayscale()
    .resize(gridSize, gridSize, { fit: 'cover', kernel: 'lanczos3' })
    .sharpen({ sigma: 0.7 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Map 0..255 brightness into 10 buckets (0 = white background, 9 = darkest features)
  const grid = [];
  for (let y = 0; y < gridSize; y++) {
    const row = [];
    for (let x = 0; x < gridSize; x++) {
      const val = data[y * gridSize + x];
      if (val > 245) {
        row.push(0);
      } else {
        const darkness = 1 - val / 245;
        const level = Math.min(9, Math.max(1, Math.ceil(darkness * 9)));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}

async function buildFontFaceCss(chars, fontRegBuf, fontBoldBuf) {
  const unique = Array.from(new Set([...chars, ' ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])).join('');
  const [subReg, subBold] = await Promise.all([
    subsetFont(fontRegBuf, unique, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, unique, { targetFormat: 'woff2' }),
  ]);
  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${subReg.toString('base64')}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${subBold.toString('base64')}) format('woff2');
    }
  `;
}

function wrapSvg({ width, height, palette, fontCss, extraCss, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    * { box-sizing: border-box; }
    .txt { font-family: 'JetBrains Mono', monospace; fill: ${palette.text}; }
    .muted { font-family: 'JetBrains Mono', monospace; fill: ${palette.muted}; }
    .accent { font-family: 'JetBrains Mono', monospace; fill: ${palette.accent}; }
    .accent2 { font-family: 'JetBrains Mono', monospace; fill: ${palette.accentSecondary}; }
    @keyframes sqPop {
      0% { opacity: 0; transform: scale(0.4); }
      10% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      93% { opacity: 0; transform: scale(0.5); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes fadeCycle {
      0% { opacity: 0; }
      12% { opacity: 1; }
      84% { opacity: 1; }
      93% { opacity: 0; }
      100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
    ${extraCss || ''}
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
  ${body}
</svg>`;
}

function sampleBadge(palette, x, y) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect width="88" height="20" rx="4" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1"/>
      <text x="44" y="13.5" text-anchor="middle" font-size="9.5" font-weight="700" class="muted">Sample data</text>
    </g>
  `;
}

// 1. HEADER CARD (1280 x 420)
async function renderHeader(config, avatarGrid, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 420;
  const names = (config.headerNames && config.headerNames.length >= 2
    ? config.headerNames
    : [config.headerName, config.headerName]
  ).map((n) => n.toUpperCase());
  const chars = `${names.join('')}${config.role}${config.location}@${config.username}matheus.dev`;
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  // Left: 64x64 avatar squares for high facial definition
  const gridSize = avatarGrid.length;
  const cell = 4.6;
  const gap = 0.8;
  const step = cell + gap;
  const startX = 48;
  const startY = 38;
  let avatarSvg = '';
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const lvl = avatarGrid[y][x];
      const fill = palette.avatarShades[lvl];
      const delay = ((x + y) * 0.012).toFixed(2);
      const px = (startX + x * step).toFixed(1);
      const py = (startY + y * step).toFixed(1);
      avatarSvg += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" rx="1" fill="${fill}" style="transform-origin:${(Number(px) + cell / 2).toFixed(1)}px ${(Number(py) + cell / 2).toFixed(1)}px;animation:sqPop 16s ${delay}s infinite both"/>`;
    }
  }

  // Right: 5x7 pixel font on contribution grid, alternating between names[0] (MATHEUS) and names[1] (GRUBER)
  const maxLen = Math.max(...names.map((n) => n.length));
  const cols = maxLen * 6 - 1 + 4;
  const rows = 11;
  const nCell = 14;
  const nGap = 3;
  const nStep = nCell + nGap;
  const gridX = 440;
  const gridY = 66;

  const buildMask = (word) => {
    const mask = Array.from({ length: rows }, () => Array(cols).fill(false));
    const wordCols = word.length * 6 - 1;
    const padLeft = Math.floor((cols - wordCols) / 2);
    for (let i = 0; i < word.length; i++) {
      const glyph = PIXEL_FONT[word[i]] || PIXEL_FONT[' '];
      const colOffset = padLeft + i * 6;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '1' && colOffset + c < cols) {
            mask[2 + r][colOffset + c] = true;
          }
        }
      }
    }
    return mask;
  };

  const maskA = buildMask(names[0]);
  const maskB = buildMask(names[1]);

  let nameGridSvg = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = gridX + c * nStep;
      const py = gridY + r * nStep;
      const noiseLvl = (r * 13 + c * 7) % 3;
      const bgFill = palette.squares[noiseLvl === 0 ? 0 : 1];
      nameGridSvg += `<rect x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${bgFill}" opacity="0.55"/>`;

      if (maskA[r][c]) {
        const delay = (c * 0.025).toFixed(2);
        const sweepDelay = (1.4 + c * 0.025).toFixed(2);
        nameGridSvg += `<rect class="name-a" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.accent}" style="transform-origin:${px + 7}px ${py + 7}px;animation:nameACycle 16s ${delay}s infinite both"/>`;
        nameGridSvg += `<rect class="name-a" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.accentSecondary}" opacity="0" style="animation:sweepACycle 16s ${sweepDelay}s infinite both"/>`;
      }
      if (maskB[r][c]) {
        const delay = (c * 0.025).toFixed(2);
        const sweepDelay = (1.4 + c * 0.025).toFixed(2);
        nameGridSvg += `<rect class="name-b" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.accent}" style="transform-origin:${px + 7}px ${py + 7}px;animation:nameBCycle 16s ${delay}s infinite both"/>`;
        nameGridSvg += `<rect class="name-b" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.accentSecondary}" opacity="0" style="animation:sweepBCycle 16s ${sweepDelay}s infinite both"/>`;
      }
    }
  }

  const extraCss = `
    @keyframes nameACycle {
      0% { opacity: 0; transform: scale(0.4); }
      6% { opacity: 1; transform: scale(1); }
      42% { opacity: 1; transform: scale(1); }
      47% { opacity: 0; transform: scale(0.5); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes nameBCycle {
      0%, 50% { opacity: 0; transform: scale(0.4); }
      56% { opacity: 1; transform: scale(1); }
      92% { opacity: 1; transform: scale(1); }
      97%, 100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes sweepACycle {
      0%, 10% { opacity: 0; }
      15% { opacity: 0.9; }
      24%, 100% { opacity: 0; }
    }
    @keyframes sweepBCycle {
      0%, 60% { opacity: 0; }
      65% { opacity: 0.9; }
      74%, 100% { opacity: 0; }
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      svg .name-b { opacity: 0 !important; }
    }
  `;

  const body = `
    <g>${avatarSvg}</g>
    <g>${nameGridSvg}</g>
    <text x="${gridX}" y="294" font-size="20" font-weight="700" class="txt" style="animation:fadeCycle 16s 0.4s infinite both">${esc(config.role)}</text>
    <text x="${gridX}" y="330" font-size="16" font-weight="400" class="muted" style="animation:fadeCycle 16s 0.55s infinite both">📍 ${esc(config.location)}   •   @${esc(config.username)}</text>
    <rect x="${gridX}" y="352" width="12" height="20" rx="2" fill="${palette.accentSecondary}" style="animation:blink 1.1s infinite"/>
    <text x="${gridX + 20}" y="367" font-size="14" font-weight="400" class="accent">~/github/${esc(config.username)}  [main]</text>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body });
}

// 2. ABOUT CARD (1280 x 300)
async function renderAbout(config, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 300;
  const commits = config.about;
  const hashes = commits.map((c) => shortHash(c.message));
  const chars =
    '$ git log --graph --oneline -n 4 (HEAD -> main)' +
    commits.map((c, i) => `${hashes[i]}${c.message}${c.date}`).join('');
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  const extraCss = `
    @keyframes drawLine {
      0% { stroke-dashoffset: 210; }
      20% { stroke-dashoffset: 0; }
      84% { stroke-dashoffset: 0; }
      94% { stroke-dashoffset: 210; }
      100% { stroke-dashoffset: 210; }
    }
  `;

  let rowsSvg = '';
  const startY = 92;
  const rowGap = 50;
  commits.forEach((c, idx) => {
    const y = startY + idx * rowGap;
    const delay = (0.25 + idx * 0.22).toFixed(2);
    const isHead = idx === 0;
    const headBadge = isHead
      ? `<rect x="166" y="${y - 14}" width="132" height="22" rx="4" fill="${palette.accentSecondary}" opacity="0.16" stroke="${palette.accentSecondary}" stroke-width="1"/>
         <text x="232" y="${y + 1}" text-anchor="middle" font-size="12" font-weight="700" class="accent2">(HEAD -&gt; main)</text>`
      : '';
    const msgX = isHead ? 314 : 166;
    rowsSvg += `
      <g style="animation:fadeCycle 12s ${delay}s infinite both">
        <rect x="64" y="${y - 8}" width="12" height="12" rx="3" fill="${isHead ? palette.accentSecondary : palette.accent}"/>
        <text x="92" y="${y + 2}" font-size="14" font-weight="700" class="accent">${hashes[idx]}</text>
        ${headBadge}
        <text x="${msgX}" y="${y + 2}" font-size="15" font-weight="400" class="txt">${esc(c.message)}</text>
        <text x="1232" y="${y + 2}" text-anchor="end" font-size="13" font-weight="400" class="muted">${esc(c.date)}</text>
      </g>
    `;
  });

  const body = `
    <text x="48" y="44" font-size="14" font-weight="700" class="muted">$ git log --graph --oneline -n 4</text>
    <line x1="70" y1="84" x2="70" y2="248" stroke="${palette.border}" stroke-width="2"/>
    <line x1="70" y1="84" x2="70" y2="248" stroke="${palette.accent}" stroke-width="2" stroke-dasharray="210" style="animation:drawLine 12s 0.1s infinite both"/>
    ${rowsSvg}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body });
}

// 3. STACK CARD (1280 x 290)
async function renderStack(config, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 290;
  const chars = '// TECH STACK' + config.stack.map((s) => s.name).join('');
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  const cols = 8;
  const tileW = 140;
  const tileH = 92;
  const gapX = 10;
  const gapY = 12;
  const startX = 45;
  const startY = 66;

  let tilesSvg = '';
  config.stack.slice(0, 16).forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (0.1 + idx * 0.08).toFixed(2);
    const iconPath = getIconPath(item.slug);

    tilesSvg += `
      <g style="transform-origin:${x + tileW / 2}px ${y + tileH / 2}px;animation:sqPop 12s ${delay}s infinite both">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1"/>
        <svg x="${x + tileW / 2 - 14}" y="${y + 18}" width="28" height="28" viewBox="0 0 24 24">
          <path d="${iconPath}" fill="${palette.accent}"/>
        </svg>
        <text x="${x + tileW / 2}" y="${y + 72}" text-anchor="middle" font-size="12.5" font-weight="700" class="txt">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <text x="45" y="42" font-size="14" font-weight="700" class="muted">// TECH STACK (${config.stack.length})</text>
    ${tilesSvg}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 4. STATS CARD (630 x 340, half width)
async function renderStats(config, data, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 630;
  const H = 340;
  const s = data.stats;
  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];
  const chars =
    '// GITHUB STATS Sample data' + metrics.map((m) => `${m.label}${m.value}`).join('');
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  const maxBlocks = 9;
  const blockW = 64;
  const blockH = 16;
  const blockGap = 4;
  const baseY = 278;
  const startX = 64;
  const colStep = 108;

  let colsSvg = '';
  metrics.forEach((m, idx) => {
    const cx = startX + idx * colStep;
    const blocks = Math.min(maxBlocks, Math.max(1, Math.round(Math.log2(m.value + 1))));
    let blocksSvg = '';
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const delay = (0.15 + idx * 0.12 + b * 0.05).toFixed(2);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const fill = b === blocks - 1 ? palette.accentSecondary : palette.squares[shadeIdx];
      blocksSvg += `<rect x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${fill}" style="transform-origin:${cx + blockW / 2}px ${by + blockH / 2}px;animation:sqPop 12s ${delay}s infinite both"/>`;
    }
    const topY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (0.25 + idx * 0.12 + blocks * 0.05).toFixed(2);

    colsSvg += `
      ${blocksSvg}
      <text x="${cx + blockW / 2}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" class="txt" style="animation:fadeCycle 12s ${numDelay}s infinite both">${m.value}</text>
      <text x="${cx + blockW / 2}" y="306" text-anchor="middle" font-size="12.5" font-weight="400" class="muted">${m.label}</text>
    `;
  });

  const body = `
    <text x="32" y="40" font-size="14" font-weight="700" class="muted">// GITHUB STATS</text>
    ${data.isSample ? sampleBadge(palette, W - 116, 22) : ''}
    ${colsSvg}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 5. LANGUAGES CARD (630 x 340, half width)
async function renderLanguages(config, data, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 630;
  const H = 340;
  const topLangs = data.languages.slice(0, 6);
  const chars =
    '// LANGUAGES Sample data%' + topLangs.map((l) => `${l.name}${l.percent}`).join('');
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  // Allocate 100 squares proportionally
  const totalPct = topLangs.reduce((sum, l) => sum + l.percent, 0) || 100;
  const squareColors = [];
  topLangs.forEach((l) => {
    const count = Math.round((l.percent / totalPct) * 100);
    for (let i = 0; i < count && squareColors.length < 100; i++) {
      squareColors.push(l.color || palette.accent);
    }
  });
  while (squareColors.length < 100) {
    squareColors.push(topLangs[topLangs.length - 1]?.color || palette.accent);
  }

  const cell = 19;
  const gap = 4;
  const step = cell + gap;
  const gridX = 36;
  const gridY = 70;
  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * step;
    const y = gridY + r * step;
    const delay = (0.05 + i * 0.018).toFixed(2);
    gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[0]}"/>`;
    gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${squareColors[i]}" style="transform-origin:${x + cell / 2}px ${y + cell / 2}px;animation:sqPop 12s ${delay}s infinite both"/>`;
  }

  let legendSvg = '';
  topLangs.forEach((l, idx) => {
    const ly = 90 + idx * 38;
    const delay = (0.2 + idx * 0.1).toFixed(2);
    legendSvg += `
      <g style="animation:fadeCycle 12s ${delay}s infinite both">
        <rect x="304" y="${ly - 11}" width="12" height="12" rx="3" fill="${l.color || palette.accent}"/>
        <text x="326" y="${ly}" font-size="14" font-weight="700" class="txt">${esc(l.name)}</text>
        <text x="590" y="${ly}" text-anchor="end" font-size="14" font-weight="400" class="muted">${l.percent}%</text>
      </g>
    `;
  });

  const body = `
    <text x="32" y="40" font-size="14" font-weight="700" class="muted">// LANGUAGES (10×10 = 100%)</text>
    ${data.isSample ? sampleBadge(palette, W - 116, 22) : ''}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 6. STREAK CARD (1280 x 310)
async function renderStreak(config, data, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 310;
  const cal = data.calendar;
  const cur = cal.currentStreak;
  const lng = cal.longestStreak;

  const chars =
    `// CONTRIBUTION STREAK Sample data Total Contributions Current Streak Longest Streak days ${cal.totalContributions} ${cur.count} ${cur.start || ''} ${cur.end || ''} ${lng.count} ${lng.start || ''} ${lng.end || ''}`;
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const weeks = cal.weeks.slice(-52);
  const cell = 13;
  const gap = 3.5;
  const step = cell + gap;
  const startX = 44;
  const startY = 72;

  let gridSvg = '';
  let streakStep = 0;
  weeks.forEach((week, w) => {
    week.contributionDays.forEach((day, d) => {
      const x = (startX + w * step).toFixed(1);
      const y = (startY + d * step).toFixed(1);
      const lvl = levelMap[day.contributionLevel] ?? 0;
      const inLongest =
        lng.start && lng.end && day.date >= lng.start && day.date <= lng.end && day.contributionCount > 0;

      if (inLongest) {
        const delay = (0.3 + streakStep * 0.045).toFixed(2);
        streakStep += 1;
        gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${palette.squares[lvl]}"/>`;
        gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${palette.accentSecondary}" style="transform-origin:${Number(x) + 6.5}px ${Number(y) + 6.5}px;animation:sqPop 12s ${delay}s infinite both"/>`;
      } else {
        gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${palette.squares[lvl]}"/>`;
      }
    });
  });

  // Right-side summary metrics
  const rx = 940;
  const summarySvg = `
    <g transform="translate(${rx}, 72)">
      <rect width="296" height="60" rx="8" fill="${palette.bg}" stroke="${palette.border}"/>
      <text x="16" y="25" font-size="12" class="muted">Total Contributions (1y)</text>
      <text x="16" y="47" font-size="20" font-weight="700" class="txt">${cal.totalContributions}</text>

      <rect y="72" width="296" height="64" rx="8" fill="${palette.bg}" stroke="${palette.border}"/>
      <text x="16" y="96" font-size="12" class="muted">Current Streak</text>
      <text x="16" y="120" font-size="18" font-weight="700" class="accent">${cur.count} days</text>
      <text x="280" y="120" text-anchor="end" font-size="11" class="muted">${cur.start || '-'} → ${cur.end || '-'}</text>

      <rect y="148" width="296" height="64" rx="8" fill="${palette.bg}" stroke="${palette.accentSecondary}"/>
      <text x="16" y="172" font-size="12" class="muted">Longest Streak (highlighted)</text>
      <text x="16" y="196" font-size="18" font-weight="700" class="accent2">${lng.count} days</text>
      <text x="280" y="196" text-anchor="end" font-size="11" class="muted">${lng.start || '-'} → ${lng.end || '-'}</text>
    </g>
  `;

  const body = `
    <text x="44" y="42" font-size="14" font-weight="700" class="muted">// CONTRIBUTION STREAK</text>
    ${data.isSample ? sampleBadge(palette, W - 132, 24) : ''}
    ${gridSvg}
    ${summarySvg}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 7a. PROJECTS HEADING (1280 x 68)
async function renderProjectsHeading(config, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 68;
  const title = '// PROJETOS EM DESTAQUE';
  const fontCss = await buildFontFaceCss(title, fontReg, fontBold);

  let barSvg = '';
  for (let i = 0; i < 10; i++) {
    const x = 1040 + i * 20;
    const delay = (i * 0.08).toFixed(2);
    const fill = i >= 7 ? palette.accentSecondary : palette.squares[Math.min(4, 1 + Math.floor(i / 2))];
    barSvg += `<rect x="${x}" y="27" width="14" height="14" rx="3" fill="${fill}" style="transform-origin:${x + 7}px 34px;animation:sqPop 12s ${delay}s infinite both"/>`;
  }

  const body = `
    <text x="44" y="40" font-size="16" font-weight="700" class="txt">${title}</text>
    ${barSvg}
  `;
  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 7b. PROJECT CARD (630 x 210, half width)
async function renderProjectCard(config, project, idx, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 630;
  const H = 210;
  const chars = `${project.name}${project.description}${project.language}${project.tags.join('')}↗`;
  const fontCss = await buildFontFaceCss(chars, fontReg, fontBold);

  // Word-wrap description into max 2 lines
  const words = project.description.split(' ');
  const lines = ['', ''];
  let lineIdx = 0;
  for (const w of words) {
    if ((lines[lineIdx] + ' ' + w).trim().length <= 54) {
      lines[lineIdx] = (lines[lineIdx] + ' ' + w).trim();
    } else if (lineIdx === 0) {
      lineIdx = 1;
      lines[1] = w;
    } else {
      lines[1] += ' ' + w;
    }
  }

  let tagsSvg = '';
  let tx = 210;
  project.tags.slice(0, 3).forEach((tag) => {
    const tw = tag.length * 8 + 20;
    tagsSvg += `
      <rect x="${tx}" y="152" width="${tw}" height="24" rx="4" fill="${palette.bg}" stroke="${palette.border}"/>
      <text x="${tx + tw / 2}" y="168" text-anchor="middle" font-size="11.5" class="muted">${esc(tag)}</text>
    `;
    tx += tw + 8;
  });

  const delay = (0.1 + idx * 0.12).toFixed(2);
  const body = `
    <g style="animation:fadeCycle 12s ${delay}s infinite both">
      <rect x="28" y="28" width="14" height="14" rx="3" fill="${palette.accent}"/>
      <text x="52" y="40" font-size="18" font-weight="700" class="txt">${esc(project.name)}</text>
      <text x="596" y="40" text-anchor="end" font-size="16" font-weight="700" class="accent">↗</text>

      <text x="28" y="82" font-size="14" class="muted">${esc(lines[0])}</text>
      <text x="28" y="106" font-size="14" class="muted">${esc(lines[1])}</text>

      <circle cx="35" cy="164" r="6" fill="${project.languageColor || palette.accent}"/>
      <text x="49" y="169" font-size="13" font-weight="700" class="txt">${esc(project.language)}</text>
      ${tagsSvg}
    </g>
  `;
  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 8. LINK BUTTON CARD (290 x 92, 23% width)
async function renderLinkCard(config, link, idx, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 290;
  const H = 92;
  const fontCss = await buildFontFaceCss(link.label + '→', fontReg, fontBold);
  const iconPath = getIconPath(link.slug);
  const delay = (0.1 + idx * 0.1).toFixed(2);

  const body = `
    <g style="transform-origin:${W / 2}px ${H / 2}px;animation:sqPop 12s ${delay}s infinite both">
      <rect x="18" y="22" width="48" height="48" rx="8" fill="${palette.bg}" stroke="${palette.border}"/>
      <svg x="30" y="34" width="24" height="24" viewBox="0 0 24 24">
        <path d="${iconPath}" fill="${palette.accent}"/>
      </svg>
      <text x="82" y="52" font-size="16" font-weight="700" class="txt">${esc(link.label)}</text>
      <text x="266" y="52" text-anchor="end" font-size="16" font-weight="700" class="accent2">→</text>
    </g>
  `;
  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

// 9. FOOTER CARD (1280 x 120)
async function renderFooter(config, theme, fontReg, fontBold) {
  const palette = config.colors[theme];
  const W = 1280;
  const H = 120;
  const text = '$ git push origin main Everything up-to-date ✓';
  const fontCss = await buildFontFaceCss(text, fontReg, fontBold);

  let barSvg = '';
  const totalSq = 24;
  for (let i = 0; i < totalSq; i++) {
    const x = 356 + i * 24;
    const delay = (0.2 + i * 0.06).toFixed(2);
    const shade = i >= 20 ? palette.accentSecondary : palette.squares[Math.min(4, 1 + Math.floor(i / 6))];
    barSvg += `<rect x="${x}" y="52" width="18" height="18" rx="3" fill="${palette.squares[0]}"/>`;
    barSvg += `<rect x="${x}" y="52" width="18" height="18" rx="3" fill="${shade}" style="transform-origin:${x + 9}px 61px;animation:sqPop 12s ${delay}s infinite both"/>`;
  }

  const body = `
    <text x="44" y="66" font-size="15" font-weight="700" class="txt">$ git push origin main</text>
    ${barSvg}
    <text x="1236" y="66" text-anchor="end" font-size="15" font-weight="700" class="accent" style="animation:fadeCycle 12s 1.65s infinite both">Everything up-to-date ✓</text>
  `;
  return wrapSvg({ width: W, height: H, palette, fontCss, body });
}

function pictureTag(name, alt, widthAttr) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg" />
    <img src="./profile/cards/${name}-dark.svg" alt="${alt}" width="${widthAttr}" />
  </picture>`;
}

function buildReadme(config) {
  const p = config.projects;
  const l = config.links;
  return `<div align="center">

${pictureTag('header', `${config.headerName} — Pixel Avatar & Animated Name`, '100%')}

<br />

${pictureTag('about', 'Git Log — Jornada & Foco Atual', '100%')}

<br />

${pictureTag('stack', 'Tech Stack — 16 Ferramentas & Tecnologias', '100%')}

<br />

<p>
  ${pictureTag('stats', 'GitHub Stats', '49%')}
  ${pictureTag('languages', 'Linguagens Mais Usadas', '49%')}
</p>

${pictureTag('streak', 'Calendário Anual & Maior Sequência de Contribuições', '100%')}

<br />

${pictureTag('projects-heading', 'Projetos em Destaque', '100%')}

<p>
  <a href="${p[0].url}">${pictureTag('project-1', p[0].name, '49%')}</a>
  <a href="${p[1].url}">${pictureTag('project-2', p[1].name, '49%')}</a>
</p>
<p>
  <a href="${p[2].url}">${pictureTag('project-3', p[2].name, '49%')}</a>
  <a href="${p[3].url}">${pictureTag('project-4', p[3].name, '49%')}</a>
</p>

</div>

<details>
<summary><b>📋 Ficha Técnica dos Projetos (Arquitetura, Escala & Impacto)</b></summary>
<br/>

- **🤖 [OpenClaude](https://github.com/mat-dgruber/openclaude):** CLI de automação multi-modelo (200+ LLMs: OpenAI, Gemini, DeepSeek, Ollama) com suporte a MCP, execução assíncrona em stream e isolamento de comandos.
- **⚡ [Harpia](https://github.com/mat-dgruber/Harpia):** Linguagem de programação reativa full stack em Go com sintaxe PT-BR, lexer, parser recursivo, avaliador AST e checagem estática de tipos.
- **📖 [Lamed](https://github.com/mat-dgruber/Lamed):** Plataforma educacional enterprise (FastAPI + Angular + PostgreSQL) com ingestão de mídia do YouTube, OAuth2/JWT e pacotes offline para uso missionário.
- **📊 [CCAT-monFinTrack](https://github.com/mat-dgruber/CCAT-monFinTrack):** Sistema de gestão financeira reativo em Angular/TypeScript com validação estrita e controle de indicadores.

</details>

---

## 💼 Experiência Profissional

**Casa Publicadora Brasileira (CPB)** — *Tatuí, SP*

| Cargo | Período | Principais Entregas |
| :--- | :--- | :--- |
| **Engenheiro de Software Pleno** | \`Fev 2026 — Presente\` | Desenvolvimento Full Stack (Go, TypeScript, Python), modernização de legados e arquitetura de software escalável. |
| **Analista de Sistemas Júnior** | \`Dez 2024 — Fev 2026\` | Sustentação de ERP/PDV para +20 filiais, SQL/procedures complexas e transição para engenharia de software. |
| **Assistente de Informática** | \`Ago 2023 — Dez 2024\` | Infraestrutura, servidores, hardware/software e atendimento técnico presencial e remoto. |
| **Estagiário de Informática** | \`Jan 2023 — Ago 2023\` | Apoio às rotinas de TI, manutenção e infraestrutura corporativa. |

---

## 🤖 Especialidade em IA & Formação

| Domínio | Proficiência | Detalhes Técnicos |
| :--- | :---: | :--- |
| **Agentes & Tool Use** | \`Avançado\` | Function Calling, protocolo MCP, automação CLI e orquestração de subagentes |
| **Integração de LLMs** | \`Avançado\` | OpenAI, Gemini, Claude, DeepSeek e Ollama (modelos locais GGUF) |
| **Engenharia de IA & RAG** | \`Proficiente\` | Arquitetura de soluções com IA, otimização de contexto, Chain-of-Thought e ReAct |

> 🎓 **Pós-Graduação em Engenharia de IA Aplicada** *(UNIPDS / Anhanguera)* • **Graduação em Análise e Desenvolvimento de Sistemas** *(Cruzeiro do Sul)*

---

## ✈️ Jet Heatmap & 🐍 Cobrinha

<div align="center">
  <img src="dist/github-jet.svg" width="100%" alt="GitHub Jet Heatmap Animation" />
  <br /><br />
  <img src="https://raw.githubusercontent.com/mat-dgruber/mat-dgruber/output/github-contribution-grid-snake-dark.svg" width="100%" alt="Animação da Cobrinha" />
</div>

---

<div align="center">

<p>
  <a href="${l[0].url}">${pictureTag('link-1', l[0].label, '23%')}</a>
  <a href="${l[1].url}">${pictureTag('link-2', l[1].label, '23%')}</a>
  <a href="${l[2].url}">${pictureTag('link-3', l[2].label, '23%')}</a>
  <a href="${l[3].url}">${pictureTag('link-4', l[3].label, '23%')}</a>
</p>

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

<br />
<sub>"Elegância em engenharia não é quando não há mais nada a acrescentar, mas quando não há mais nada a retirar."</sub>

</div>
`;
}

function buildPreviewHtml(cardNames) {
  const renderCol = (theme, bg, fg) => `
    <div class="col" style="background:${bg};color:${fg}">
      <h2>${theme.toUpperCase()} MODE</h2>
      <div class="readme-wrap">
        <img src="../cards/header-${theme}.svg" class="full" />
        <img src="../cards/about-${theme}.svg" class="full" />
        <img src="../cards/stack-${theme}.svg" class="full" />
        <div class="pair">
          <img src="../cards/stats-${theme}.svg" />
          <img src="../cards/languages-${theme}.svg" />
        </div>
        <img src="../cards/streak-${theme}.svg" class="full" />
        <img src="../cards/projects-heading-${theme}.svg" class="full" />
        <div class="pair">
          <img src="../cards/project-1-${theme}.svg" />
          <img src="../cards/project-2-${theme}.svg" />
          <img src="../cards/project-3-${theme}.svg" />
          <img src="../cards/project-4-${theme}.svg" />
        </div>
        <div class="quad">
          <img src="../cards/link-1-${theme}.svg" />
          <img src="../cards/link-2-${theme}.svg" />
          <img src="../cards/link-3-${theme}.svg" />
          <img src="../cards/link-4-${theme}.svg" />
        </div>
        <img src="../cards/footer-${theme}.svg" class="full" />
      </div>
    </div>
  `;

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Profile Cards Preview (${cardNames.length} cards)</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; display: grid; grid-template-columns: 1fr 1fr; min-height: 100vh; }
    .col { padding: 24px; }
    h2 { font-size: 13px; letter-spacing: 0.08em; opacity: 0.7; margin: 0 0 16px; }
    .readme-wrap { max-width: 896px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    .full { width: 100%; display: block; }
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .pair img { width: 100%; display: block; }
    .quad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .quad img { width: 100%; display: block; }
    @media (max-width: 1100px) { body { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  ${renderCol('dark', '#0d1117', '#e6edf3')}
  ${renderCol('light', '#ffffff', '#1f2328')}
</body>
</html>`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));

  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  } catch {
    data = generateSampleData(config.username);
  }

  const [fontReg, fontBold, avatarGrid] = await Promise.all([
    fs.readFile(FONT_REG_PATH),
    fs.readFile(FONT_BOLD_PATH),
    loadAvatarGrid(config.avatarPath),
  ]);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  await fs.mkdir(path.dirname(PREVIEW_PATH), { recursive: true });

  const cardNames = [];
  for (const theme of ['light', 'dark']) {
    const outputs = [
      ['header', await renderHeader(config, avatarGrid, theme, fontReg, fontBold)],
      ['about', await renderAbout(config, theme, fontReg, fontBold)],
      ['stack', await renderStack(config, theme, fontReg, fontBold)],
      ['stats', await renderStats(config, data, theme, fontReg, fontBold)],
      ['languages', await renderLanguages(config, data, theme, fontReg, fontBold)],
      ['streak', await renderStreak(config, data, theme, fontReg, fontBold)],
      ['projects-heading', await renderProjectsHeading(config, theme, fontReg, fontBold)],
      ...(await Promise.all(
        config.projects.slice(0, 4).map(async (proj, i) => [
          `project-${i + 1}`,
          await renderProjectCard(config, proj, i, theme, fontReg, fontBold),
        ])
      )),
      ...(await Promise.all(
        config.links.slice(0, 4).map(async (lnk, i) => [
          `link-${i + 1}`,
          await renderLinkCard(config, lnk, i, theme, fontReg, fontBold),
        ])
      )),
      ['footer', await renderFooter(config, theme, fontReg, fontBold)],
    ];

    for (const [name, svg] of outputs) {
      const filePath = path.join(CARDS_DIR, `${name}-${theme}.svg`);
      await fs.writeFile(filePath, svg, 'utf8');
      if (theme === 'light') cardNames.push(name);
    }
  }

  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  await fs.writeFile(PREVIEW_PATH, buildPreviewHtml(cardNames), 'utf8');
  console.log(`Rendered ${cardNames.length * 2} SVGs into ${CARDS_DIR}`);
  console.log(`Updated ${README_PATH}`);
  console.log(`Preview written to ${PREVIEW_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
