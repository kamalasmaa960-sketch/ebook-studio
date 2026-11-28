// insert-tools.js — equations (MathJax SVG, rasterized offline), tables, charts, extra shapes.
import { t } from './i18n.js';

// ---------- MathJax (SVG output) loading + rasterization ----------
// The SVG output produces pure vector SVG: no web fonts, no foreignObject,
// so it draws into a canvas without tainting it and exports cleanly to PNG/PDF.

let mathjaxPromise = null;
function ensureMathjax() {
  if (mathjaxPromise) return mathjaxPromise;
  mathjaxPromise = new Promise((resolve, reject) => {
    if (window.MathJax && window.MathJax.tex2svgPromise) return resolve(window.MathJax);
    window.MathJax = {
      tex: { inlineMath: [['\\(', '\\)']] },
      svg: { fontCache: 'local' },
      startup: { typeset: false },
    };
    const s = document.createElement('script');
    s.src = 'tex-svg.js';
    s.onload = () => {
      const check = () => (window.MathJax && window.MathJax.tex2svgPromise) ? resolve(window.MathJax) : setTimeout(check, 100);
      check();
    };
    s.onerror = () => reject(new Error('mathjax failed to load'));
    document.head.appendChild(s);
  });
  return mathjaxPromise;
}

async function equationSvg(latex) {
  const MJ = await ensureMathjax();
  const node = await MJ.tex2svgPromise(latex, { display: true });
  const svg = node.querySelector('svg');
  if (!svg) throw new Error('no svg');
  svg.setAttribute('style', 'color:#241a38');
  svg.style.color = '#241a38';
  return svg;
}

// Render LaTeX to a PNG dataURL (2x) fully offline. Returns { dataUrl, w, h }.
export async function renderEquationPng(latex) {
  const svg = await equationSvg(latex);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;top:0;left:0;';
  probe.appendChild(svg);
  document.body.appendChild(probe);
  const w = Math.ceil(probe.offsetWidth) + 24;
  const h = Math.ceil(probe.offsetHeight) + 16;
  probe.remove();
  const scale = 2;
  svg.setAttribute('width', w * scale);
  svg.setAttribute('height', h * scale);
  const markup = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = url;
    });
    const c = document.createElement('canvas');
    c.width = w * scale;
    c.height = h * scale;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { dataUrl: c.toDataURL('image/png'), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- dialogs ----------

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function dialogShell(titleText) {
  const backdrop = el('div', 'dialog-backdrop');
  const dialog = el('div', 'dialog');
  backdrop.appendChild(dialog);
  const h = el('h2', null, titleText);
  dialog.appendChild(h);
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.remove(); });
  return { backdrop, dialog, close: () => backdrop.remove() };
}

export function equationDialog(onInsert, initial) {
  const { dialog, close } = dialogShell(t('equationTitle'));
  const ta = document.createElement('textarea');
  ta.className = 'eq-input';
  ta.dir = 'ltr';
  ta.rows = 3;
  ta.placeholder = 'x = \\\\frac{-b \\\\pm \\\\sqrt{b^2-4ac}}{2a}';
  ta.value = initial || '';
  const preview = el('div', 'eq-preview');
  const err = el('div', 'eq-preview pdf-error');
  err.hidden = true;
  let previewSeq = 0;
  const renderPreview = async () => {
    err.hidden = true;
    preview.hidden = false;
    const seq = ++previewSeq;
    try {
      const svg = await equationSvg(ta.value || ' ');
      if (seq !== previewSeq) return;
      preview.innerHTML = '';
      preview.appendChild(svg);
    } catch (error) {
      if (seq !== previewSeq) return;
      preview.hidden = true;
      err.hidden = false;
      err.textContent = t('equationError');
    }
  };
  ta.addEventListener('input', renderPreview);
  dialog.appendChild(el('p', 'dialog-sub', t('equationHint')));
  dialog.appendChild(ta);
  dialog.appendChild(el('label', 'eq-preview-label', t('equationPreview')));
  dialog.appendChild(preview);
  dialog.appendChild(err);
  const actions = el('div', 'dialog-actions');
  const cancel = el('button', 'btn btn-ghost', t('cancel'));
  cancel.addEventListener('click', () => close());
  const go = el('button', 'btn btn-primary', t('insertBtn'));
  go.addEventListener('click', async () => {
    const value = ta.value.trim();
    if (!value) return;
    try {
      await equationSvg(value);
    } catch (error) {
      err.hidden = false;
      err.textContent = t('equationError');
      return;
    }
    close();
    onInsert(value);
  });
  actions.appendChild(cancel);
  actions.appendChild(go);
  dialog.appendChild(actions);
  renderPreview();
  ta.focus();
}

export function tableDialog(onInsert) {
  const { dialog, close } = dialogShell(t('tableTitle'));
  const rows = document.createElement('input');
  rows.type = 'number'; rows.min = 1; rows.max = 20; rows.value = 3; rows.id = 'tbl-rows';
  const cols = document.createElement('input');
  cols.type = 'number'; cols.min = 1; cols.max = 8; cols.value = 3; cols.id = 'tbl-cols';
  const f1 = el('div', 'field'); f1.appendChild(el('label', null, t('rows'))); f1.appendChild(rows);
  const f2 = el('div', 'field'); f2.appendChild(el('label', null, t('cols'))); f2.appendChild(cols);
  dialog.appendChild(f1); dialog.appendChild(f2);
  const actions = el('div', 'dialog-actions');
  const cancel = el('button', 'btn btn-ghost', t('cancel'));
  cancel.addEventListener('click', () => close());
  const go = el('button', 'btn btn-primary', t('insertBtn'));
  go.addEventListener('click', () => {
    const r = Math.min(20, Math.max(1, Number(rows.value) || 1));
    const c = Math.min(8, Math.max(1, Number(cols.value) || 1));
    close();
    onInsert(r, c);
  });
  actions.appendChild(cancel); actions.appendChild(go);
  dialog.appendChild(actions);
}

export function chartDialog(onInsert, onError) {
  const { dialog, close } = dialogShell(t('chartTitle'));
  const typeSel = document.createElement('select');
  typeSel.id = 'chart-type';
  [['chartBar', 'bar'], ['chartLine', 'line'], ['chartPie', 'pie']].forEach(([key, v]) => {
    const o = document.createElement('option');
    o.value = v; o.textContent = t(key);
    typeSel.appendChild(o);
  });
  const labels = document.createElement('input');
  labels.type = 'text'; labels.id = 'chart-labels'; labels.placeholder = 'أ، ب، ج';
  const values = document.createElement('input');
  values.type = 'text'; values.id = 'chart-values'; values.dir = 'ltr'; values.placeholder = '10, 25, 15';
  const f0 = el('div', 'field'); f0.appendChild(el('label', null, t('chartType'))); f0.appendChild(typeSel);
  const f1 = el('div', 'field'); f1.appendChild(el('label', null, t('chartLabels'))); f1.appendChild(labels);
  const f2 = el('div', 'field'); f2.appendChild(el('label', null, t('chartValues'))); f2.appendChild(values);
  dialog.appendChild(f0); dialog.appendChild(f1); dialog.appendChild(f2);
  const actions = el('div', 'dialog-actions');
  const cancel = el('button', 'btn btn-ghost', t('cancel'));
  cancel.addEventListener('click', () => close());
  const go = el('button', 'btn btn-primary', t('insertBtn'));
  go.addEventListener('click', () => {
    const ls = labels.value.split(',').map((x) => x.trim()).filter(Boolean);
    const vs = values.value.split(',').map((x) => Number(x.trim())).filter((x) => !Number.isNaN(x));
    if (!ls.length || ls.length !== vs.length || vs.some((v) => v <= 0) && typeSel.value === 'pie') { onError(t('chartBadData')); return; }
    if (!ls.length || ls.length !== vs.length) { onError(t('chartBadData')); return; }
    close();
    onInsert(typeSel.value, ls, vs);
  });
  actions.appendChild(cancel); actions.appendChild(go);
  dialog.appendChild(actions);
}

// ---------- shape factories (return fabric objects) ----------

export const EXTRA_SHAPES = [
  'roundRect', 'pentagon', 'hexagon', 'chevron', 'cloud', 'heart',
  'speech', 'star6', 'plus', 'ring', 'lightning', 'halfCircle',
];

function polygonPoints(n, r, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (2 * Math.PI * i) / n;
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return pts;
}

export function makeExtraShape(kind, s, common) {
  const F = window.fabric;
  switch (kind) {
    case 'roundRect': return new F.Rect(Object.assign({}, common, { width: s * 1.5, height: s, rx: s * 0.18, ry: s * 0.18 }));
    case 'pentagon': return new F.Polygon(polygonPoints(5, s * 0.8), common);
    case 'hexagon': return new F.Polygon(polygonPoints(6, s * 0.8, 0), common);
    case 'chevron': return new F.Polygon([{ x: 0, y: 0 }, { x: s, y: 0 }, { x: s * 1.5, y: s / 2 }, { x: s, y: s }, { x: 0, y: s }, { x: s / 2, y: s / 2 }], common);
    case 'cloud': return new F.Path('M25 60 a15 15 0 0 1 5-29 20 20 0 0 1 38-6 14 14 0 0 1 12 35 z', Object.assign({}, common, { scaleX: s / 40, scaleY: s / 40 }));
    case 'heart': return new F.Path('M32 58 C8 38 0 22 10 10 C18 1 30 6 32 16 C34 6 46 1 54 10 C64 22 56 38 32 58 z', Object.assign({}, common, { scaleX: s / 30, scaleY: s / 30 }));
    case 'speech': return new F.Path('M4 4 h56 a6 6 0 0 1 6 6 v26 a6 6 0 0 1 -6 6 H24 l-12 12 v-12 h-8 a6 6 0 0 1 -6-6 v-26 a6 6 0 0 1 6-6 z', Object.assign({}, common, { scaleX: s / 32, scaleY: s / 32 }));
    case 'star6': {
      const pts = [];
      for (let i = 0; i < 12; i++) {
        const r = i % 2 === 0 ? s * 0.8 : s * 0.42;
        const a = (Math.PI * i) / 6 - Math.PI / 2;
        pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
      }
      return new F.Polygon(pts, common);
    }
    case 'plus': {
      const w3 = s * 0.36;
      const pts = [
        { x: -w3, y: -s * 0.8 }, { x: w3, y: -s * 0.8 }, { x: w3, y: -w3 }, { x: s * 0.8, y: -w3 },
        { x: s * 0.8, y: w3 }, { x: w3, y: w3 }, { x: w3, y: s * 0.8 }, { x: -w3, y: s * 0.8 },
        { x: -w3, y: w3 }, { x: -s * 0.8, y: w3 }, { x: -s * 0.8, y: -w3 }, { x: -w3, y: -w3 },
      ];
      return new F.Polygon(pts, common);
    }
    case 'ring': return new F.Path('M50 0 a50 50 0 1 0 0.01 0 z M50 22 a28 28 0 1 1 -0.01 0 z', Object.assign({}, common, { scaleX: s / 45, scaleY: s / 45, fillRule: 'evenodd' }));
    case 'lightning': return new F.Polygon([{ x: 10, y: 0 }, { x: 46, y: 0 }, { x: 30, y: 26 }, { x: 44, y: 26 }, { x: 8, y: 62 }, { x: 18, y: 32 }, { x: 4, y: 32 }], Object.assign({}, common, { scaleX: s / 50, scaleY: s / 50 }));
    case 'halfCircle': return new F.Path('M0 50 a50 50 0 0 1 100 0 z', Object.assign({}, common, { scaleX: s / 60, scaleY: s / 60 }));
    default: return null;
  }
}
