import { icons } from './icons.js';

export const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
export const MONO = "ui-monospace, 'SF Mono', 'JetBrains Mono', 'Cascadia Mono', Consolas, 'Liberation Mono', monospace";

// dark: an OLED panel (true black). light: the same panel printed on paper.
export const themes = {
  dark: {
    bg: '#000000', border: '#1f1f1f', edge: '#ffffff', text: '#f5f5f5', muted: '#6e6e6e', soft: '#a3a3a3',
    dot: '#f5f5f5', off: '#161616', grain: '#ffffff', grainOpacity: 0.05, accent: '#ff3b30', shadow: 0.55,
  },
  light: {
    bg: '#f3f3ef', border: '#dededa', edge: '#ffffff', text: '#0a0a0a', muted: '#86867e', soft: '#4a4a46',
    dot: '#0a0a0a', off: '#e0e0da', grain: '#000000', grainOpacity: 0.05, accent: '#ff3b30', shadow: 0.18,
  },
};

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 1234 -> "1.2k", 45 -> "45", 1520000 -> "1.5m". */
export function compact(n) {
  const num = Number(n) || 0;
  const units = [[1e9, 'b'], [1e6, 'm'], [1e3, 'k']];
  for (const [size, suffix] of units) {
    if (Math.abs(num) >= size) {
      const v = num / size;
      return `${v >= 100 ? Math.round(v) : Number(v.toFixed(1))}${suffix}`;
    }
  }
  return String(num);
}

export function shortDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// Rough advance widths (in em) for the system sans stack. Good enough to wrap and truncate.
const NARROW = new Set("iljI.,:;!|'`");
const SEMI = new Set('frt()[]{}/\\- "');
const WIDE = new Set('mwMW@%');
export function textWidth(text, size) {
  let em = 0;
  for (const ch of String(text)) {
    if (NARROW.has(ch)) em += 0.27;
    else if (SEMI.has(ch)) em += 0.36;
    else if (WIDE.has(ch)) em += 0.86;
    else if (/[A-Z]/.test(ch)) em += 0.65;
    else if (/[0-9]/.test(ch)) em += 0.57;
    else if (ch.charCodeAt(0) > 0x2e80) em += 1;
    else em += 0.5;
  }
  return em * size;
}

export function truncate(text, size, max) {
  const str = String(text);
  if (textWidth(str, size) <= max) return str;
  let out = str;
  while (out.length && textWidth(`${out}…`, size) > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Word-wrap to at most `lines` lines of `max` px; the last line is truncated. */
export function wrap(text, size, max, lines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const all = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, size) > max) {
      all.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) all.push(line);
  if (all.length > lines) {
    return [...all.slice(0, lines - 1), truncate(all.slice(lines - 1).join(' '), size, max)];
  }
  return all.map((l) => truncate(l, size, max));
}

export function icon(name, x, y, fill, size = 16) {
  const s = size / 16;
  const paths = icons[name].map((d) => `<path d="${d}"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}">${paths}</g>`;
}

/** Space around the card for its shadow and float. */
export const MARGIN = 12;

/**
 * The floating panel. `body` is drawn in card coordinates (0,0 = the card's top-left).
 * The SVG is (width + 2*MARGIN) x (height + 2*MARGIN).
 */
export function card({ width, height, theme, title, body, css = '' }) {
  const t = themes[theme];
  const W = width + MARGIN * 2;
  const H = height + MARGIN * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>
<filter id="shadow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="bloom" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.edge}" stop-opacity="${theme === 'dark' ? 0.14 : 0.9}"/><stop offset="0.35" stop-color="${t.edge}" stop-opacity="0"/></linearGradient>
<pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="0.6" fill="${t.grain}" fill-opacity="${t.grainOpacity}"/></pattern>
<style>
.float{animation:float 7s ease-in-out infinite}
.shade{animation:shade 7s ease-in-out infinite;transform-origin:50% 100%;transform-box:fill-box}
.blink{animation:blink 2.4s steps(1) infinite}
@keyframes float{50%{transform:translateY(-3px)}}
@keyframes shade{50%{transform:scaleX(.94);opacity:.6}}
@keyframes blink{50%{opacity:.15}}
@media (prefers-reduced-motion:reduce){.float,.shade,.blink{animation:none}}
.mono{font-family:${MONO};text-transform:uppercase}
${css}
</style>
</defs>
<ellipse class="shade" cx="${W / 2}" cy="${height + MARGIN - 2}" rx="${width / 2 - 24}" ry="6" fill="#000" opacity="${t.shadow}" filter="url(#shadow)"/>
<g class="float">
<g transform="translate(${MARGIN} ${MARGIN})" font-family="${esc(FONT)}">
<rect width="${width}" height="${height}" rx="20" fill="${t.bg}"/>
<rect width="${width}" height="${height}" rx="20" fill="url(#grain)"/>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="19.5" fill="none" stroke="${t.border}"/>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="19.5" fill="none" stroke="url(#edge)"/>
${body}
</g>
</g>
</svg>
`;
}
