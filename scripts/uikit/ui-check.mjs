// The house style's check (docs/ui.md): raw colors, font sizes and layout media queries
// outside the token block in the stylesheets (src/styles/), and raw colors in the client's ui/ code. The CLI is
// scripts/ui-check.mjs; the keep list (real exceptions, each with its reason) is
// ui-check-keep.json beside this file.

/** The named breakpoints (the token block's comment) and the capability queries allowed beside them. */
export const MEDIA_OK = new Set([
  'not ((hover: hover) and (pointer: fine))', // touch
  '(hover: hover) and (pointer: fine)', // the PC side of touch
  '(max-height: 500px)', // short
  '(min-width: 1280px) and (min-height: 720px)', // roomy
  '(orientation: portrait) and (pointer: coarse)', // upright: the turn-your-phone screen
  '(hover: hover)',
  '(prefers-reduced-motion: reduce)',
]);

const NAMED = new Set(
  'white black red green blue yellow orange gold gray grey silver purple pink brown navy teal maroon olive lime aqua cyan magenta'.split(
    ' ',
  ),
);
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/g;

/** Black or white is allowed with transparency, and raw in shadows, masks and as a color-mix partner. */
function allowedColor(lit, line) {
  const c = lit.toLowerCase().replace(/\s+/g, ' ');
  const bw =
    /^#(?:000|fff|000000|ffffff)$/.test(c) || /^rgba?\((?:0,? 0,? 0|255,? 255,? 255)\b/.test(c);
  if (!bw) return false;
  if (/shadow|mask|color-mix/.test(line)) return true;
  // rgb(0 0 0 / a) or rgba(0, 0, 0, a) with a < 1
  const alpha = c.match(/[/,]\s*([\d.]+%?)\s*\)$/);
  if (!alpha) return false;
  const a = alpha[1].endsWith('%') ? parseFloat(alpha[1]) / 100 : Number(alpha[1]);
  return a < 1;
}

/** Strips comments, keeping line count. */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

/**
 * Checks one stylesheet. Returns findings { line, kind, value, selector }.
 * Lines between `ui-check: tokens` and `ui-check: end tokens` are the token block; lines
 * after `ui-check: off …` are skipped until `ui-check: on`.
 */
export function checkCss(text) {
  const raw = text.split('\n');
  const lines = stripComments(text).split('\n');
  const findings = [];
  let mode = 'on'; // on | off | tokens
  const stack = []; // the selector or at-rule of each open block
  let buf = ''; // text since the last { } or ;
  let prop = ''; // the declaration a continuation line belongs to (a multi-line mask or shadow)
  for (let i = 0; i < lines.length; i++) {
    const marker = raw[i].match(/^\s*\/\* ui-check: (tokens|end tokens|off\b.*|on) \*\/\s*$/);
    if (marker) {
      const m = marker[1];
      mode = m === 'tokens' ? 'tokens' : m === 'end tokens' || m === 'on' ? 'on' : 'off';
      continue;
    }
    const l = lines[i];
    const top = stack.at(-1);
    const inRule = top !== undefined && !top.startsWith('@');
    if (mode === 'on') {
      const at = l.match(/@media\s+([^{]+)/);
      if (at) {
        const q = at[1].trim().replace(/\s+/g, ' ');
        if (!MEDIA_OK.has(q)) findings.push({ line: i + 1, kind: 'media', value: q, selector: '' });
      }
      if (inRule && !/^\s*--/.test(l) && !l.includes('{')) {
        const selector = top;
        const own = l.match(/^\s*([a-z-]+)\s*:/i);
        if (own) prop = own[1];
        for (const m of l.matchAll(COLOR_RE)) {
          if (allowedColor(m[0], own ? l : `${prop}: ${l}`)) continue;
          findings.push({ line: i + 1, kind: 'color', value: m[0], selector });
        }
        const decl = l.match(/^\s*([a-z-]+)\s*:\s*(.*)$/i);
        if (
          decl &&
          !/^(transition|animation|font-family|content|grid-template-areas|grid-area|will-change)/.test(
            decl[1],
          )
        ) {
          for (const w of decl[2].toLowerCase().match(/\b[a-z]+\b/g) ?? []) {
            if (NAMED.has(w)) findings.push({ line: i + 1, kind: 'color', value: w, selector });
          }
        }
        const fs = l.match(/font-size\s*:\s*([^;]*\d(?:px|rem|pt)[^;]*)/);
        if (fs) findings.push({ line: i + 1, kind: 'font-size', value: fs[1].trim(), selector });
        // The font shorthand's size: after `font:`, or on its own continuation line.
        const sh = l.match(
          /^\s*(?:font\s*:\s*)?(?:(?:italic|bold|[1-9]00|normal)\s+)*(\d+(?:\.\d+)?(?:px|rem|pt))(?:\s*\/\s*[\d.]+)?\s+[a-z'"-]/i,
        );
        if (sh && (decl?.[1] === 'font' || !decl))
          findings.push({ line: i + 1, kind: 'font-size', value: sh[1], selector });
      }
    }
    if (/[;{}]/.test(l)) prop = '';
    for (const ch of l) {
      if (ch === '{') {
        stack.push(buf.trim().replace(/\s+/g, ' '));
        buf = '';
      } else if (ch === '}') {
        stack.pop();
        buf = '';
      } else if (ch === ';') buf = '';
      else buf += ch;
    }
    buf += ' ';
  }
  return findings;
}

/** Checks TypeScript source: raw color string literals. */
export function checkTs(text) {
  const findings = [];
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
    for (const m of l.matchAll(/(['"`])((?:#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^)]*\)))\1/g)) {
      if (allowedColor(m[2], l)) continue;
      findings.push({ line: i + 1, kind: 'color', value: m[2], selector: '' });
    }
    for (const m of l.matchAll(
      /(?:stroke|fill|stopColor|color)=["']((?:#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^)]*\)))["']/g,
    )) {
      if (allowedColor(m[1], l)) continue;
      if (findings.some((f) => f.line === i + 1 && f.value === m[1])) continue;
      findings.push({ line: i + 1, kind: 'color', value: m[1], selector: '' });
    }
  });
  return findings;
}

/**
 * Drops findings the keep list allows. An entry names a file and, optionally, a selector
 * (exact, or a prefix ending in `*`) and a value; each needs a reason. Returns the findings
 * left and the entries that matched nothing (stale).
 */
export function applyKeep(file, findings, keep) {
  const mine = keep.filter((k) => k.file === file);
  const used = new Set();
  const left = findings.filter((f) => {
    const k = mine.find(
      (k) =>
        (k.selector === undefined ||
          (k.selector.endsWith('*')
            ? f.selector.startsWith(k.selector.slice(0, -1))
            : f.selector === k.selector)) &&
        (k.value === undefined || k.value.toLowerCase() === f.value.toLowerCase()) &&
        (k.kind === undefined || k.kind === f.kind),
    );
    if (k) used.add(k);
    return !k;
  });
  return { left, stale: mine.filter((k) => !used.has(k)) };
}
