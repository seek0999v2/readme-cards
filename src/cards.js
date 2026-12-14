import { dotCols, dotText, fitDots } from './dots.js';
import { card, compact, esc, themes, wrap } from './svg.js';

const W = 400;
const H = 140;
const PAD = 24;
const FALLBACK_COLOR = '#8b949e';

// Monospace advance at 0.6em plus letter spacing.
const monoWidth = (text, size, ls) => String(text).length * (size * 0.6 + ls);
function monoFit(text, size, ls, max) {
  let s = String(text);
  if (monoWidth(s, size, ls) <= max) return s;
  while (s.length && monoWidth(`${s}…`, size, ls) > max) s = s.slice(0, -1);
  return `${s}…`;
}

function label(x, y, text, t, { anchor = 'start', fill = t.muted, size = 10, ls = 1.6 } = {}) {
  return `<text x="${x}" y="${y}" class="mono" font-size="${size}" letter-spacing="${ls}" fill="${fill}" text-anchor="${anchor}">${esc(text)}</text>`;
}

function header(text, right, t, { blink = false, width = W } = {}) {
  return [
    `<circle cx="${PAD + 3}" cy="27" r="3" fill="${t.accent}"${blink ? ' class="blink"' : ''}/>`,
    label(PAD + 13, 31, text, t),
    right ? label(width - PAD, 31, monoFit(right, 10, 1.6, 260), t, { anchor: 'end' }) : '',
  ].join('\n');
}

const bloom = (theme) => (theme === 'dark' ? ' filter="url(#bloom)"' : '');

/** A row of "VALUE LABEL" pairs in mono, values bright and labels dim. */
function footer(pairs, y, t) {
  const parts = pairs.map(([v, l]) => `<tspan fill="${t.text}">${esc(v)}</tspan>${l ? ` ${esc(l)}` : ''}`);
  return `<text x="${PAD}" y="${y}" class="mono" font-size="10" letter-spacing="1.6" fill="${t.muted}">${parts.join('<tspan fill="' + t.muted + '">  ·  </tspan>')}</text>`;
}

export function repoCard(d, theme) {
  const t = themes[theme];
  const lang = d.language;
  const langLabel = lang ? monoFit(lang.name, 10, 1.6, 140) : '';
  const langX = W - PAD - monoWidth(langLabel, 10, 1.6) - 10;
  const name = fitDots(d.name, Math.floor((W - PAD * 2) / 3));
  const lines = wrap(d.description || 'No description.', 12, W - PAD * 2, 2);
  const body = [
    header(d.archived ? 'Repository · archived' : 'Repository', '', t),
    lang ? `<circle cx="${langX}" cy="27.5" r="3.5" fill="${lang.color || FALLBACK_COLOR}"/>${label(W - PAD, 31, langLabel, t, { anchor: 'end' })}` : '',
    `<g${bloom(theme)}>${dotText(name, PAD, 44, 3, { on: t.dot, off: t.off })}</g>`,
    ...lines.map((l, i) => `<text x="${PAD}" y="${88 + i * 16}" font-size="12" fill="${t.soft}">${esc(l)}</text>`),
    footer([[compact(d.stars), 'stars'], [compact(d.forks), 'forks']], 124, t),
  ].join('\n');
  return card({ width: W, height: H, theme, title: `${d.name}: ${d.stars} stars, ${d.forks} forks`, body });
}

export function releaseCard(d, theme) {
  const t = themes[theme];
  const P = 6;
  const hist = d.history.slice(-12);
  const showBars = hist.length >= 2;
  const bars = [];
  if (showBars) {
    const max = Math.max(...hist, 1);
    const r = (P * 0.42).toFixed(2);
    hist.forEach((v, i) => {
      const cx = W - PAD - (hist.length - 1 - i) * P * 2 - P / 2;
      const lit = v > 0 ? Math.max(1, Math.round((v / max) * 7)) : 0;
      const last = i === hist.length - 1;
      for (let row = 0; row < 7; row++) {
        const on = row >= 7 - lit;
        const fill = on ? (last ? t.accent : t.dot) : t.off;
        bars.push(`<circle cx="${cx.toFixed(1)}" cy="${(44 + row * P + P / 2).toFixed(1)}" r="${r}" fill="${fill}"/>`);
      }
    });
  }
  const tag = d.tag || 'none';
  const room = showBars ? W - PAD * 2 - hist.length * P * 2 - 12 : W - PAD * 2;
  const body = [
    header('Latest release', d.name, t, { blink: true }),
    `<g${bloom(theme)}>${dotText(fitDots(tag, Math.floor(room / P)), PAD, 44, P, { on: t.dot, off: t.off })}${bars.join('')}</g>`,
    footer(
      [
        [compact(d.downloads), 'downloads'],
        [compact(d.releases), 'releases'],
        ...(d.date ? [[new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).replace(',', ''), '']] : []),
      ],
      124,
      t,
    ),
  ].join('\n');
  return card({ width: W, height: H, theme, title: `${d.name} ${d.tag || 'no releases'}: ${d.downloads} downloads`, body });
}

export function statsCard(d, theme) {
  const t = themes[theme];
  const avatar = d.avatar
    ? `<filter id="mono"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.15" intercept="-0.05"/><feFuncG type="linear" slope="1.15" intercept="-0.05"/><feFuncB type="linear" slope="1.15" intercept="-0.05"/></feComponentTransfer></filter><clipPath id="av"><circle cx="${PAD + 18}" cy="40" r="18"/></clipPath><image href="${d.avatar}" x="${PAD}" y="22" width="36" height="36" clip-path="url(#av)" filter="url(#mono)"/><circle cx="${PAD + 18}" cy="40" r="17.5" fill="none" stroke="${t.border}"/>`
    : `<circle cx="${PAD + 18}" cy="40" r="18" fill="${t.off}"/>`;
  const stats = [
    ['Stars', d.stars],
    ['Followers', d.followers],
    ['Repos', d.repos],
    ['Contributions', d.contributions],
  ];
  const colW = (W - PAD * 2) / 4;
  const cols = stats
    .map(([name, value], i) => {
      const x = PAD + i * colW;
      return `${dotText(fitDots(compact(value), Math.floor((colW - 8) / 3)), x, 76, 3, { on: t.dot })}${label(x, 116, name, t, { size: 9, ls: 1 })}`;
    })
    .join('\n');
  const body = [
    avatar,
    `<text x="${PAD + 48}" y="37" font-size="15" font-weight="600" fill="${t.text}">${esc(d.name || d.login)}</text>`,
    label(PAD + 48, 53, `@${d.login}`, t),
    label(W - PAD, 31, 'GitHub', t, { anchor: 'end' }),
    `<circle cx="${W - PAD - monoWidth('GitHub', 10, 1.6) - 10}" cy="27" r="3" fill="${t.accent}"/>`,
    `<g${bloom(theme)}>${cols}</g>`,
  ].join('\n');
  return card({ width: W, height: H, theme, title: `${d.login}: ${d.stars} stars, ${d.followers} followers`, body });
}

/** Split `cols` dot columns between items by share, largest remainder first. */
export function allocate(items, cols) {
  const raw = items.map((l) => (l.pct / 100) * cols);
  const out = raw.map(Math.floor);
  let left = cols - out.reduce((a, b) => a + b, 0);
  raw
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        out[i]++;
        left--;
      }
    });
  return out;
}

export function languagesCard(d, theme) {
  const t = themes[theme];
  const COLS = 44;
  const ROWS = 3;
  const P = 8;
  const r = (P * 0.34).toFixed(2);
  const counts = d.items.length ? allocate(d.items, COLS) : [];
  const colors = counts.flatMap((n, i) => Array(n).fill(d.items[i].color || FALLBACK_COLOR));
  const dots = [];
  for (let c = 0; c < COLS; c++) {
    for (let row = 0; row < ROWS; row++) {
      dots.push(`<circle cx="${PAD + c * P + P / 2}" cy="${44 + row * P + P / 2}" r="${r}" fill="${colors[c] || t.off}"/>`);
    }
  }
  const legendW = (W - PAD * 2) / 3;
  const legend = d.items
    .slice(0, 6)
    .map((l, i) => {
      const x = PAD + (i % 3) * legendW;
      const y = 96 + Math.floor(i / 3) * 22;
      const pct = `${l.pct < 0.1 ? '<0.1' : l.pct.toFixed(1)}%`;
      const name = monoFit(l.name, 9, 0.6, legendW - 13 - monoWidth(` ${pct}`, 9, 0.6) - 4);
      return `<circle cx="${x + 3.5}" cy="${y - 3.5}" r="3.5" fill="${l.color || FALLBACK_COLOR}"/><text x="${x + 13}" y="${y}" class="mono" font-size="9" letter-spacing="0.6" fill="${t.text}">${esc(name)} <tspan fill="${t.muted}">${pct}</tspan></text>`;
    })
    .join('\n');
  const body = [header('Languages', d.subtitle, t), `<g${bloom(theme)}>${dots.join('')}</g>`, legend].join('\n');
  return card({
    width: W,
    height: H,
    theme,
    title: `Languages: ${d.items.slice(0, 6).map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(', ')}`,
    body,
  });
}


const WIDE = 848;

/** A row of unlit display dots, drawn as one pattern-filled rect. */
function panel(id, x, y, w, rows, pitch, t) {
  const r = (pitch * 0.42).toFixed(2);
  return `<pattern id="${id}" x="${x}" y="${y}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${r}" fill="${t.off}"/></pattern><rect x="${x}" y="${y}" width="${w}" height="${rows * pitch}" fill="url(#${id})"/>`;
}

const SPARKLE = ['   #   ', '   #   ', '  ###  ', '#######', '  ###  ', '   #   ', '   #   '];
function sparkle(x, y, pitch, t, theme) {
  const r = (pitch * 0.42).toFixed(2);
  const dots = [];
  SPARKLE.forEach((row, ry) => [...row].forEach((c, rx) => {
    if (c === '#') {
      const centre = rx === 3 && ry === 3;
      dots.push(`<circle cx="${x + rx * pitch + pitch / 2}" cy="${y + ry * pitch + pitch / 2}" r="${r}" fill="${centre ? t.accent : t.dot}"/>`);
    }
  }));
  return `<g class="tw"${bloom(theme)}>${dots.join('')}</g>`;
}

export function headerCard(d, theme) {
  const t = themes[theme];
  const inner = WIDE - PAD * 2;
  const BIG = 10;
  const SMALL = 4;
  const name = fitDots(d.name || d.login, Math.floor(inner / BIG));
  const nameCols = Math.floor(inner / BIG);
  const parts = [
    header(`@${d.login}`, d.site ? d.site.replace(/^https?:\/\//, '').replace(/\/$/, '') : '', t, { blink: true, width: WIDE }),
    `<g${bloom(theme)}>${panel('big', PAD, 48, nameCols * BIG, 7, BIG, t)}${dotText(name, PAD, 48, BIG, { on: t.dot })}</g>`,
    sparkle(PAD + (nameCols - 7) * BIG, 48, BIG, t, theme),
  ];
  let css = '.tw{animation:tw 3.2s ease-in-out infinite}@keyframes tw{50%{opacity:.25}}@media (prefers-reduced-motion:reduce){.tw{animation:none}}';
  let height = 142;
  if (d.text) {
    const tickerCols = Math.floor(inner / SMALL);
    const unit = `${d.text}   ·   `;
    const unitCols = dotCols(unit) + 1;
    const reps = Math.ceil(tickerCols / unitCols) + 1;
    const loop = unit.repeat(reps);
    const shift = unitCols * SMALL;
    const y = 140;
    // Steps one dot column at a time, like a real LED sign.
    css += `.tick{animation:tick ${(unitCols * 0.11).toFixed(1)}s steps(${unitCols}) infinite}@keyframes tick{to{transform:translateX(-${shift}px)}}@media (prefers-reduced-motion:reduce){.tick{animation:none}}`;
    parts.push(
      `<clipPath id="tk"><rect x="${PAD}" y="${y}" width="${tickerCols * SMALL}" height="${7 * SMALL}"/></clipPath>`,
      panel('small', PAD, y, tickerCols * SMALL, 7, SMALL, t),
      `<g clip-path="url(#tk)"><g class="tick"${bloom(theme)}>${dotText(loop, PAD, y, SMALL, { on: t.soft })}</g></g>`,
    );
    height = 192;
  }
  return card({ width: WIDE, height, theme, title: `${d.name || d.login}${d.text ? `: ${d.text}` : ''}`, body: parts.join('\n'), css });
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 0.35, SECOND_QUARTILE: 0.6, THIRD_QUARTILE: 0.82, FOURTH_QUARTILE: 1 };

export function calendarCard(d, theme) {
  const t = themes[theme];
  const inner = WIDE - PAD * 2;
  const weeks = d.weeks.slice(-53);
  const P = Math.min(15, Math.floor(inner / Math.max(weeks.length, 1)));
  const r = (P * 0.36).toFixed(2);
  const x0 = PAD + (inner - weeks.length * P) / 2;
  const top = 48;
  const days = weeks.flat();
  const last = days[days.length - 1]?.date;
  const dots = [];
  const months = [];
  let prevMonth = null;
  weeks.forEach((week, w) => {
    const cx = x0 + w * P + P / 2;
    const month = week[0] && new Date(`${week[0].date}T00:00:00Z`).getUTCMonth();
    if (week[0] && month !== prevMonth) {
      if (prevMonth !== null && x0 + w * P < WIDE - PAD - 40 - 4 * 12 - 12 - 60) {
        const name = new Date(`${week[0].date}T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
        months.push(label(x0 + w * P, top + 7 * P + 18, name, t, { size: 9, ls: 1 }));
      }
      prevMonth = month;
    }
    for (const day of week) {
      const row = new Date(`${day.date}T00:00:00Z`).getUTCDay();
      const cy = top + row * P + P / 2;
      const level = LEVEL[day.contributionLevel] ?? (day.contributionCount > 0 ? 1 : 0);
      let fill = t.off;
      let op = '';
      if (day.date === last) fill = t.accent;
      else if (level > 0) { fill = t.dot; op = level < 1 ? ` fill-opacity="${level}"` : ''; }
      dots.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}"${op}/>`);
    }
  });
  const legendY = top + 7 * P + 18;
  const legend = [0, 0.35, 0.6, 0.82, 1]
    .map((lv, i) => {
      const cx = WIDE - PAD - 40 - (4 - i) * 12;
      return `<circle cx="${cx}" cy="${legendY - 3.5}" r="3.5" fill="${lv ? t.dot : t.off}"${lv && lv < 1 ? ` fill-opacity="${lv}"` : ''}/>`;
    })
    .join('');
  const body = [
    header('Contributions', `${compact(d.total)} in the last year`, t, { width: WIDE }),
    `<g${bloom(theme)}>${dots.join('')}</g>`,
    ...months,
    label(WIDE - PAD - 40 - 4 * 12 - 12, legendY, 'Less', t, { size: 9, ls: 1, anchor: 'end' }),
    legend,
    label(WIDE - PAD, legendY, 'More', t, { size: 9, ls: 1, anchor: 'end' }),
  ].join('\n');
  return card({ width: WIDE, height: legendY + 22, theme, title: `${d.total} contributions in the last year`, body });
}

/** Sum language bytes from GraphQL edges into sorted percentages. */
export function languageShares(edgeLists) {
  const totals = new Map();
  for (const edges of edgeLists) {
    for (const { size, node } of edges) {
      const prev = totals.get(node.name) || { name: node.name, color: node.color, size: 0 };
      prev.size += size;
      totals.set(node.name, prev);
    }
  }
  const sum = [...totals.values()].reduce((a, b) => a + b.size, 0);
  if (!sum) return [];
  return [...totals.values()]
    .sort((a, b) => b.size - a.size)
    .map(({ name, color, size }) => ({ name, color, pct: (size / sum) * 100 }));
}

export const renderers = { header: headerCard, repo: repoCard, release: releaseCard, stats: statsCard, languages: languagesCard, calendar: calendarCard };
