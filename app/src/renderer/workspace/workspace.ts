// @ts-nocheck -- moved as it was from the browser workspace; typed as parts of it become React components.
import hljs from 'highlight.js/lib/core';
import { renderView } from './Overview';
import { alike, itemKey, planLink } from '../../main/planlink';
import { renderConversations } from './Chat';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import yaml from 'highlight.js/lib/languages/yaml';
import ini from 'highlight.js/lib/languages/ini';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import markdown from 'highlight.js/lib/languages/markdown';
import sql from 'highlight.js/lib/languages/sql';
import diff from 'highlight.js/lib/languages/diff';
import makefile from 'highlight.js/lib/languages/makefile';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
const LANGS = { python, bash, javascript, typescript, json, yaml, ini, xml, css, markdown, sql, diff, makefile, dockerfile };
import { Editor, Extension, Node } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "tiptap-markdown";
import HardBreak from "@tiptap/extension-hard-break";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import Code from "@tiptap/extension-code";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";

// Requests to /api/ are answered by the app's main process for this window's project (see src/main/workspace.ts),
// so the workspace code keeps the shape it had as a web page, without a server, port or token.
const rawFetch = window.fetch.bind(window);
window.fetch = async (url, opts = {}) => {
  if (typeof url !== 'string' || !url.startsWith('/api/')) return rawFetch(url, opts);
  const r = await window.cp.api(opts.method || 'GET', url, opts.body ?? null);
  return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: { 'Content-Type': r.type } });
};
// A line break is saved as a plain newline, the way it was written, not as "\\" or two trailing spaces.
const PlainBreak = HardBreak.extend({
  addStorage() {
    return { markdown: { serialize(state, node, parent, index) {
      for (let i = index + 1; i < parent.childCount; i++)
        if (parent.child(i).type !== node.type) { state.write('\n'); return; }
    }, parse: {} } };
  },
});
const $ = s => document.querySelector(s);
// Light/dark: follows the system until the person picks one; the choice is remembered in this browser.
const dark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const drawTheme = () => { $('#t-light').classList.toggle('on', !dark()); $('#t-dark').classList.toggle('on', dark()); };
const setTheme = t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} drawTheme(); };
$('#t-light').onclick = () => setTheme('light'); $('#t-dark').onclick = () => setTheme('dark');
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawTheme);
drawTheme();
// Page width: drag either edge of the page and both sides move together. A view setting, kept in the browser.
const DEFAULT_W = 720, MIN_W = 360;
const columnWidth = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--page-width')) || DEFAULT_W;
const setWidth = (w, save) => {
  document.documentElement.style.setProperty('--page-width', w + 'px');
  if (save) try { w === DEFAULT_W ? localStorage.removeItem('pageWidth') : localStorage.setItem('pageWidth', w); } catch (e) {}
  placeHandles(); drawView();
};
const pageEl = () => plain ? $('#codewrap') : document.querySelector('#editor .ProseMirror');
const hostEl = () => plain ? $('#codewrap') : $('#editor');
function placeHandles() {
  const visible = $('#empty').hidden && !hostEl().hidden;
  for (const h of [$('#hl'), $('#hr')]) h.hidden = !visible;
  if (!visible) return;
  const pg = pageEl().getBoundingClientRect(), host = hostEl().getBoundingClientRect(), main = $('#main').getBoundingClientRect();
  Object.assign($('#hl').style, { left: pg.left - main.left - 7 + 'px', top: host.top - main.top + 'px', height: host.height + 'px' });
  Object.assign($('#hr').style, { left: pg.right - main.left - 7 + 'px', top: host.top - main.top + 'px', height: host.height + 'px' });
}
for (const [el, side] of [[$('#hl'), -1], [$('#hr'), 1]]) {
  el.ondblclick = () => setWidth(DEFAULT_W, true);
  el.onpointerdown = e => {
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
    const x0 = e.clientX, w0 = columnWidth(), max = Math.max(MIN_W, $('#main').clientWidth - 176);   // measured from the window, not from the page itself
    const move = ev => {
      const w = Math.round(Math.min(max, Math.max(MIN_W, w0 + 2 * side * (ev.clientX - x0))));
      setWidth(w, false);
      Object.assign($('#wlabel'), { hidden: false, textContent: w + ' px' });
      Object.assign($('#wlabel').style, { left: ev.clientX + 14 + 'px', top: ev.clientY + 14 + 'px' });
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.classList.remove('drag');
      $('#wlabel').hidden = true; setWidth(columnWidth(), true);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  };
}
addEventListener('resize', () => { placeHandles(); if (plain) fixGutter(); });
new ResizeObserver(() => { if (plain) { fixGutter(); drawSoon(); } }).observe($('#codewrap'));
new ResizeObserver(placeHandles).observe($('#main'));
// Text alignment (Word-style buttons in the toolbar): applies to the whole document view, since markdown cannot store it.
const setAlign = v => { document.documentElement.dataset.align = v; try { localStorage.setItem('align', v); } catch (e) {} drawView(); };
let editor, current = null, timer = null, loading = false;
const open = new Set(JSON.parse(localStorage.getItem('open') || '["notes"]'));
const isOpen = n => open.has(n.path);
const lazyKids = {}; // contents of folders listed without their children, fetched when first opened

async function api(path, opts) { const r = await fetch(path, opts); if (!r.ok) throw new Error(r.status); return r; }
const q = p => encodeURIComponent(p);

const CHEVRON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5"/></svg>';
function render(nodes, el, depth) {
  for (const n of nodes) {
    const d = document.createElement('div');
    d.className = 'row' + (n.dir ? ' dir' : '') + (n.name.startsWith('.') ? ' dot' : '') + (n.path === current ? ' sel' : '');
    d.style.setProperty('--depth', depth); d.style.paddingLeft = (6 + depth * 20) + 'px';
    const chev = document.createElement('span'); chev.className = 'chev' + (n.dir && isOpen(n) ? ' open' : '');
    if (n.dir) chev.innerHTML = CHEVRON;          // files get an empty slot, so names line up
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = n.name;
    d.append(chev, nm);
    d.onclick = () => n.dir ? toggle(n) : openFile(n.path);
    d.oncontextmenu = e => { e.preventDefault(); showCtx(e, n.path); };
    el.append(d);
    if (n.lazy && isOpen(n) && !lazyKids[n.path]) { // open from an earlier visit: fetch its contents once
      lazyKids[n.path] = [];
      api('/api/tree?path=' + q(n.path)).then(r => r.json()).then(j => { lazyKids[n.path] = j.children; loadTree(true); });
    }
    if (n.dir && isOpen(n)) render(n.lazy ? lazyKids[n.path] || [] : n.children, el, depth + 1);
  }
}
let treeJson = '';
async function loadTree(force) {
  const raw = await (await api('/api/tree')).text();
  if (!force && raw === treeJson) return;
  treeJson = raw;
  const el = $('#tree'); el.innerHTML = ''; render(JSON.parse(raw).children, el, 0);
  if (reveal) { const row = el.querySelector('.row.sel'); if (row) { row.scrollIntoView({ block: 'nearest' }); reveal = false; } }
}
// Opening a file expands the folders above it in the tree and scrolls to its row, so the tree always shows where you are.
let reveal = false;
function revealInTree(p) {
  const parts = p.split('/'); parts.pop();
  for (let i = 1; i <= parts.length; i++) open.add(parts.slice(0, i).join('/'));
  localStorage.setItem('open', JSON.stringify([...open])); reveal = true;
}
async function toggle(n) {
  open.has(n.path) ? open.delete(n.path) : open.add(n.path);
  localStorage.setItem('open', JSON.stringify([...open]));
  if (n.lazy && open.has(n.path)) lazyKids[n.path] = (await (await api('/api/tree?path=' + q(n.path))).json()).children;
  loadTree(true);
}
const isMd = p => /\.(md|markdown)$/i.test(p);
let plain = false, readonly = false;   // readonly: the rich view could not hold this file exactly, so it is edited as text
let editing = false, forceText = false, diskText = '', baseline = '', conflicted = false, head = { ok: false, text: '' };   // head: the last committed version of the open file, if there is one
const view = { get: () => localStorage.getItem('view') === 'plain' ? 'plain' : 'rich', set: v => localStorage.setItem('view', v) };
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

// Typing markdown shorthands (# , ## , **bold**, - , 1. , > , [ ] , ```) turns into the matching rich text;
// these add the way back: Backspace at the start of a heading makes it a paragraph again.
const Ergonomics = Extension.create({
  name: 'ergonomics',
  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        return empty && $from.parentOffset === 0 && $from.parent.type.name === 'heading' ? editor.commands.setParagraph() : false;
      },
      'Mod-Alt-0': ({ editor }) => editor.commands.setParagraph(),
    };
  },
});
// Tables and HTML comments (such as a table's formula block) are kept as raw markdown and shown rendered but not
// editable, so the file comes back exactly as written; double-click one to edit the file as text.
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function rawBlocksRule(state) {
  const lines = state.src.split('\n'), T = state.tokens, out = [];
  const raw = (kind, a, b) => {
    const t = new state.Token('html_block', '', 0);
    t.content = `<div data-raw="${esc(lines.slice(a, b).join('\n'))}" data-kind="${kind}"></div>\n`; t.block = true; return t;
  };
  for (let i = 0; i < T.length; i++) {
    const t = T[i];
    if (t.level === 0 && t.type === 'table_open') {
      let j = i; while (T[j].type !== 'table_close') j++;
      let end = t.map[1];
      const nx = T[j + 1];   // a comment right under the table, or the formula block below it, belongs to the table
      if (nx && nx.type === 'html_block' && (nx.map[0] === end || /^\s*<!--\s*FORMULAS:/.test(nx.content))) { end = nx.map[1]; j++; }
      out.push(raw('table', t.map[0], end)); i = j;
    } else if (t.level === 0 && t.type === 'html_block' && t.map) out.push(raw('html', t.map[0], t.map[1]));
    else out.push(t);
  }
  state.tokens = out;
}
// Inline markdown for table cells: `code`, ![images](path), **bold**, *italic* / _italic_ and [links](url), built as DOM nodes (never as HTML).
const IMG_RE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/;
const INLINE = [
  [/`([^`]+)`/, 'code'], [IMG_RE, 'img'], [/\[((?:!\[[^\]]*\]\([^)]*\)|[^\]])+)\]\(([^)\s]+)\)/, 'a'], [/\*\*([^*]+)\*\*/, 'strong'], [/__([^_]+)__/, 'strong'],
  [/(?<![*\w])\*([^*\s][^*]*)\*(?![*\w])/, 'em'], [/(?<![_\w])_([^_\s][^_]*)_(?![_\w])/, 'em'],
];
function inlineMd(text) {
  const frag = document.createDocumentFragment();
  while (text) {
    let best = null;
    for (const [re, tag] of INLINE) { const m = re.exec(text); if (m && (!best || m.index < best.m.index)) best = { m, tag }; }
    if (!best) { frag.append(text); break; }
    const { m, tag } = best;
    if (m.index) frag.append(text.slice(0, m.index));
    if (tag === 'img') { frag.append(makeImage(m[2], m[1], m[3])); text = text.slice(m.index + m[0].length); continue; }
    const el = document.createElement(tag);
    if (tag === 'code') el.textContent = m[1];
    else { el.append(inlineMd(m[1])); if (tag === 'a') el.setAttribute('href', m[2]); }
    frag.append(el); text = text.slice(m.index + m[0].length);
  }
  return frag;
}
// Images: `![alt](path "title")`. A relative path is resolved against the open file's folder (as on GitHub) and loaded
// through the app's hemvist-img scheme, which serves this project's images only. http(s) and data:image URLs are used as they are.
let IMG_BASE = null;
const imagesReady = window.cp.images().then(b => { IMG_BASE = b; });
let imageDoc = null;     // the document images resolve against: the open file, or the README on the overview
function imageUrl(src) {
  if (/^(https?:|data:image\/)/i.test(src)) return src;
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(src) || !IMG_BASE || imageDoc == null) return null;
  let p = src.replace(/[?#].*$/, ''); try { p = decodeURIComponent(p); } catch (e) {}
  const out = [];
  for (const part of (p.startsWith('/') ? p : imageDoc.split('/').slice(0, -1).join('/') + '/' + p).split('/')) {
    if (part === '..') { if (!out.length) return null; out.pop(); } else if (part && part !== '.') out.push(part);
  }
  return IMG_BASE + out.map(encodeURIComponent).join('/');
}
function makeImage(src, alt, title) {
  const img = document.createElement('img'), url = imageUrl(src);
  img.className = 'md-img'; img.alt = alt; img.loading = 'lazy'; if (title) img.title = title;
  const broken = () => { const b = document.createElement('span'); b.textContent = alt || src; b.className = 'md-img-broken'; b.title = title || src; img.replaceWith(b); };
  if (url) { img.onerror = broken; img.src = url; } else queueMicrotask(broken);
  return img;
}
// An image is one atom holding its exact source text, which is what gets saved, so a round trip cannot alter it.
const MdImage = Node.create({
  name: 'mdImage', group: 'inline', inline: true, atom: true, selectable: true, draggable: false,
  addAttributes() {
    const a = n => ({ default: '', parseHTML: e => e.getAttribute(n), renderHTML: () => ({}) });
    return { raw: a('data-md'), src: a('src'), alt: a('alt'), title: a('title') };
  },
  parseHTML() { return [{ tag: 'img[data-md]' }]; },
  renderHTML({ node }) { return ['img', { 'data-md': node.attrs.raw, src: node.attrs.src, alt: node.attrs.alt }]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span'); dom.className = 'md-img-node'; dom.contentEditable = 'false';
      dom.append(makeImage(node.attrs.src, node.attrs.alt, node.attrs.title));
      return { dom };
    };
  },
  addStorage() {
    return { markdown: {
      serialize(state, node) { state.text(node.attrs.raw, false); },
      parse: { setup(md) {
        if (md.__images) return; md.__images = true;
        const orig = md.inline.ruler.__rules__.find(r => r.name === 'image').fn;
        md.inline.ruler.at('image', (state, silent) => {   // remember the source text of each image
          const start = state.pos, ok = orig(state, silent);
          if (ok && !silent) state.tokens[state.tokens.length - 1].meta = { raw: state.src.slice(start, state.pos) };
          return ok;
        });
        md.renderer.rules.image = (tokens, i, o, env, self) => {
          const tk = tokens[i], a = (n, v) => v ? ` ${n}="${escH(v)}"` : '';
          return `<img data-md="${escH(tk.meta && tk.meta.raw || '')}"${a('src', tk.attrGet('src'))} alt="${escH(self.renderInlineAsText(tk.children, o, env))}"${a('title', tk.attrGet('title'))}>`;
        };
      } },
    } };
  },
});
// ---- Tables: cells are editable. A column computed by a FORMULAS block is protected: editing one asks first.
// Calculation and alignment always go through the project's eval_tables.py (via /api/eval), never the page.
const rawViews = new Set();
const splitCells = line => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/);
const cellText = c => c.trim().replace(/\\\|/g, '|');
function parseTable(raw) {
  const lines = raw.split('\n'); let i = 0; const tbl = [];
  while (i < lines.length && lines[i].includes('|')) tbl.push(lines[i++]);
  const rest = lines.slice(i).join('\n'), m = rest.match(/<!--\s*FORMULAS:\s*\n([\s\S]*?)\n\s*-->/), formulas = {};
  if (m) for (const l of m[1].split('\n')) { const t = l.trim(), k = t.indexOf('='); if (t && t[0] !== '#' && k >= 0) formulas[t.slice(0, k).trim().replace(/^`|`$/g, '')] = t.slice(k + 1).trim(); }
  return { lines, tbl, rest, formulas, hasBlock: !!m, header: tbl.length ? splitCells(tbl[0]).map(cellText) : [] };
}
// Replace one cell inside its row, keeping the rest of the line (and the column's padding) as it was.
function replaceCell(line, c, text) {
  const pipes = [], re = /(?<!\\)\|/g; let m; while ((m = re.exec(line))) pipes.push(m.index);
  if (pipes.length < c + 2) pipes.push(line.length);
  const a = pipes[c] + 1, b = pipes[c + 1], old = line.slice(a, b), lead = old.match(/^\s*/)[0] || ' ', esc1 = text.replace(/\|/g, '\\|');
  return line.slice(0, a) + lead + esc1 + ' '.repeat(Math.max(1, old.length - lead.length - esc1.length)) + line.slice(b);
}
// Set (expr) or remove (null) one column's formula; with no formula left the whole block goes.
function setFormula(raw, col, expr) {
  return raw.replace(/\s*(<!--\s*FORMULAS:\s*\n)([\s\S]*?)(\n\s*-->)/, (all, open, body, close) => {
    const isF = l => { const t = l.trim(); return t && t[0] !== '#' && t.includes('='); };
    const out = body.split('\n').flatMap(l => {
      const t = l.trim(), k = t.indexOf('=');
      return isF(l) && t.slice(0, k).trim().replace(/^`|`$/g, '') === col ? (expr == null ? [] : [t.slice(0, k + 1) + ' ' + expr]) : [l];
    });
    return out.some(isF) ? '\n\n' + open + out.join('\n') + close : '';
  });
}
async function evalRaw(raw) { const r = await fetch('/api/eval', { method: 'POST', body: raw }); return r.json(); }

// The dialog shown before a computed cell can be changed: edit the formula, turn it off, or abort.
function askFormula({ col, expr, onFormula, onOff }) {
  const show = id => { for (const x of ['#fchoose', '#fform']) $(x).hidden = x !== id; };
  $('#fdialog').hidden = false; $('#ftitle').textContent = '“' + col + '” is computed';
  $('#fbody').textContent = 'This column is calculated by a formula (' + col + ' = ' + expr + '), so a typed value would be overwritten the next time the table is calculated.';
  $('#finput').value = expr; $('#ferr').textContent = ''; show('#fchoose'); $('#f-edit').focus();
  const close = () => { $('#fdialog').hidden = true; };
  $('#f-edit').onclick = () => { show('#fform'); $('#finput').focus(); $('#finput').select(); };
  $('#f-off').onclick = () => { close(); onOff(); };
  for (const id of ['#f-cancel', '#f-cancel2']) $(id).onclick = close;
  const save = async () => { const err = await onFormula($('#finput').value.trim()); if (err) { $('#ferr').textContent = err; $('#finput').focus(); $('#finput').select(); } else close(); };
  $('#f-save').onclick = save;
  $('#fdialog').onkeydown = e => { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && e.target.id === 'finput') save(); };
  $('#fdialog').onmousedown = e => { if (e.target.id === 'fdialog') close(); };
}

function makeRawView(initial, getPos, editor) {
  let node = initial, error = '', pendingFocus = null;
  const dom = document.createElement('div');
  const view = { dom, stopEvent: () => true, ignoreMutation: () => true, update(n) { if (n.type !== node.type) return false; node = n; draw(); return true; }, destroy() { rawViews.delete(view); }, sync: () => draw() };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const commit = raw => editor.view.dispatch(editor.view.state.tr.setNodeMarkup(getPos(), undefined, { ...node.attrs, raw }));
  const focusCell = (r, c) => { const td = dom.querySelector(`[data-r="${r}"][data-c="${c}"][contenteditable="true"]`); if (td) td.focus(); };

  async function applyCell(r, c, val) {
    const P = parseTable(node.attrs.raw), lines = P.lines.slice(); lines[r] = replaceCell(lines[r], c, val);
    let next = lines.join('\n'); error = '';
    if (P.hasBlock) { const j = await evalRaw(next); if (j.errors.length) error = j.errors[0]; else next = j.text; }
    commit(next);
  }
  async function useFormula(col, expr) {   // returns an error message, or null when applied
    const j = await evalRaw(setFormula(node.attrs.raw, col, expr));
    if (j.errors.length) return j.errors[0];
    error = ''; commit(j.text); return null;
  }
  function ask(r, c) {
    const P = parseTable(node.attrs.raw), col = P.header[c];
    askFormula({ col, expr: P.formulas[col], onFormula: expr => expr ? useFormula(col, expr) : 'The formula cannot be empty.',
      onOff: () => { pendingFocus = { r, c }; error = ''; commit(setFormula(node.attrs.raw, col, null)); } });
  }
  function rawEditor() {
    const ta = el('textarea', null, 'rawta'); ta.value = node.attrs.raw; ta.rows = Math.min(24, node.attrs.raw.split('\n').length + 1); ta.spellcheck = false;
    let done = false;
    const finish = async save => {
      if (done) return; done = true;
      if (!save || ta.value === node.attrs.raw) return draw();
      let next = ta.value; error = '';
      if (node.attrs.kind === 'table') { const j = await evalRaw(next); if (j.errors.length) error = j.errors[0]; else next = j.text; }
      commit(next);
    };
    ta.onkeydown = e => { if (e.key === 'Escape') finish(false); else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') finish(true); };
    ta.onblur = () => finish(true);
    dom.replaceChildren(ta, el('div', 'Edit the markdown; Cmd/Ctrl+Enter or clicking away applies it, Esc cancels.', 'raw-note')); ta.focus();
  }
  function draw() {
    dom.className = 'raw raw-' + node.attrs.kind; dom.replaceChildren();
    const raw = node.attrs.raw;
    if (editing) { const b = el('button', '</>', 'rawbtn'); b.title = 'Edit this block as markdown'; b.onmousedown = e => e.preventDefault(); b.onclick = rawEditor; dom.append(b); }
    if (node.attrs.kind === 'table') {
      const P = parseTable(raw), table = el('table');
      P.tbl.forEach((line, r) => {
        if (r === 1) return;
        const tr = el('tr');
        splitCells(line).forEach((cell, c) => {
          const src = cellText(cell), td = el(r === 0 ? 'th' : 'td'); td.dataset.r = r; td.dataset.c = c; td.append(inlineMd(src));
          if (r > 1) {
            if (P.formulas[P.header[c]]) {                       // computed: never typed into directly
              td.classList.add('calc'); td.title = 'Computed by a formula: ' + P.header[c] + ' = ' + P.formulas[P.header[c]];
              if (editing) { td.tabIndex = 0; td.onmousedown = e => { e.preventDefault(); ask(r, c); }; td.onkeydown = e => { if (e.key.length === 1 || e.key === 'Enter') { e.preventDefault(); ask(r, c); } }; }
            } else if (editing) {
              td.contentEditable = 'true'; td.spellcheck = false;
              td.onfocus = () => { td.textContent = src; td.classList.add('editing-cell'); const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(td); s.removeAllRanges(); s.addRange(rg); };   // select it all, so typing replaces the value
              td.onblur = () => {
                td.classList.remove('editing-cell'); const val = td.textContent.replace(/\s*\n\s*/g, ' ').trim();
                if (val !== src) applyCell(r, c, val);
                else { td.textContent = ''; td.append(inlineMd(src)); if (pendingFocus) { const p = pendingFocus; pendingFocus = null; focusCell(p.r, p.c); } }
              };
              td.onkeydown = e => {
                if (e.key === 'Enter') { e.preventDefault(); pendingFocus = { r: r + 1, c }; td.blur(); }
                else if (e.key === 'Escape') { e.preventDefault(); td.textContent = src; td.blur(); }
              };
              td.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\n/g, ' ')); };
            }
          }
          tr.append(td);
        });
        table.append(tr);
      });
      const scroll = el('div'); scroll.className = 'tbl-scroll'; scroll.append(table); dom.append(scroll);   // a table wider than the page scrolls sideways
      if (error) dom.append(el('div', 'Could not calculate: ' + error, 'raw-error'));
      const rest = P.rest.trim(); if (rest) dom.append(el('div', rest, 'raw-note'));
    } else {
      dom.append(el('div', raw.length > 160 ? raw.slice(0, 160) + '…' : raw, 'raw-note'));
      if (editing) dom.ondblclick = rawEditor;
    }
    if (pendingFocus && editing) { const p = pendingFocus; pendingFocus = null; queueMicrotask(() => focusCell(p.r, p.c)); }
  }
  dom.ondblclick = () => { if (!editing) startEdit(); };
  rawViews.add(view); draw(); return view;
}
const RawBlock = Node.create({
  name: 'rawBlock', group: 'block', atom: true, selectable: true,
  addAttributes() { return { raw: { default: '' }, kind: { default: 'html' } }; },
  parseHTML() { return [{ tag: 'div[data-raw]', getAttrs: e => ({ raw: e.getAttribute('data-raw'), kind: e.getAttribute('data-kind') }) }]; },
  renderHTML({ node }) { return ['div', { 'data-raw': node.attrs.raw, 'data-kind': node.attrs.kind }]; },
  addNodeView() { return ({ node, getPos, editor }) => makeRawView(node, getPos, editor); },
  addStorage() {
    return { markdown: {
      serialize(state, node) { state.write(node.attrs.raw.replace(/\n+$/, '')); state.closeBlock(node); },
      parse: { setup(md) { if (md.__rawBlocks) return; md.__rawBlocks = true; md.core.ruler.push('raw_blocks', rawBlocksRule); } },
    } };
  },
});
// Emphasis keeps the delimiter the file used (*x* or _x_, **x** or __x__).
const keepDelimiter = (Base, tokenOpen, fallback) => Base.extend({
  addAttributes() { return { ...this.parent?.(), md: { default: null, parseHTML: e => e.getAttribute('data-md'), renderHTML: () => ({}) } }; },
  addStorage() {
    const d = (state, mark) => mark.attrs.md || fallback;
    return { markdown: {
      serialize: { open: d, close: d, mixable: true, expelEnclosingWhitespace: true },
      parse: { setup(md) { const r = md.renderer.rules[tokenOpen] || ((t, i, o, e, self) => self.renderToken(t, i, o)); md.renderer.rules[tokenOpen] = (t, i, o, e, self) => r(t, i, o, e, self).replace(/^<(\w+)/, `<$1 data-md="${t[i].markup}"`); } },
    } };
  },
});
// Inline code keeps the spaces inside and around it (`## ` followed by a space) instead of moving them.
const CodeKeepSpaces = Code.extend({
  excludes: '',   // inline code may sit inside bold or italic text
  priority: 10,   // defined last, so code is the innermost mark and bold or italic wrap the backticks
  addStorage() {
    const fence = (parent, i) => (parent.child(i).text || '').includes('`') ? '`` ' : '`';
    return { markdown: { serialize: { open: (st, m, parent, i) => fence(parent, i), close: (st, m, parent, i) => fence(parent, i - 1).split('').reverse().join(''), escape: false }, parse: {} } };
  },
});
const extensions = () => [
  StarterKit.configure({ hardBreak: false, bold: false, italic: false, code: false }), CodeKeepSpaces, keepDelimiter(Bold, 'strong_open', '**'), keepDelimiter(Italic, 'em_open', '*'), PlainBreak, Ergonomics, RawBlock, MdImage,
  Link.configure({ openOnClick: false, autolink: false }),
  Placeholder.configure({ placeholder: 'Start writing…' }),
  TaskList, TaskItem.configure({ nested: true }),
  Markdown.configure({ html: true, tightLists: true, breaks: true, transformPastedText: true, transformCopiedText: true }),
];
function ensureEditor() {
  if (editor) return;
  editor = new Editor({
    element: $('#editor'),
    extensions: extensions(),
    onUpdate: () => { if (!loading) scheduleSave(); },
    onTransaction: () => drawTools(),
    editorProps: { handleTextInput(view, from, to, text) {
      // Typing "[[" opens the document picker, as Cmd+K does.
      if (text !== '[' || view.state.doc.textBetween(Math.max(0, from - 1), from) !== '[') return false;
      editor.commands.deleteRange({ from: from - 1, to: from }); openPicker(); return true;
    } },
  });
}
// Syntax highlighting (highlight.js, loaded per language on first use) is drawn under a transparent textarea,
// so editing stays native (undo, selection, IME) while the colours follow the text.
const LANG_BY_EXT = { py:'python', sh:'bash', bash:'bash', zsh:'bash', js:'javascript', mjs:'javascript', cjs:'javascript', ts:'typescript', json:'json', yml:'yaml', yaml:'yaml',
  toml:'ini', lock:'ini', ini:'ini', cfg:'ini', html:'xml', htm:'xml', xml:'xml', svg:'xml', css:'css', md:'markdown', mdc:'markdown', markdown:'markdown', sql:'sql', diff:'diff', patch:'diff' };
const LANG_BY_NAME = { '.gitignore':'bash', '.python-version':'plaintext', 'upstream':'ini', 'pre-commit':'bash', 'makefile':'makefile', 'dockerfile':'dockerfile' };
const langFor = (path, text) => {
  const name = path.split('/').pop().toLowerCase(), ext = name.includes('.') ? name.split('.').pop() : '';
  if (LANG_BY_NAME[name]) return LANG_BY_NAME[name];
  if (LANG_BY_EXT[ext]) return LANG_BY_EXT[ext];
  const she = text.match(/^#!.*\b(python3?|bash|sh|zsh|node)\b/);
  return she ? { python3:'python', python:'python', node:'javascript' }[she[1]] || 'bash' : 'plaintext';
};
let codeLang = 'plaintext'; const langsLoaded = new Set();
async function ensureLang(lang) {      // the languages are bundled with the app; registered on first use
  if (lang === 'plaintext' || langsLoaded.has(lang) || !LANGS[lang]) return;
  hljs.registerLanguage(lang, LANGS[lang]); langsLoaded.add(lang);
}
const escapeHtml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function drawCode() {
  const t = $('#plain').value, lang = codeLang;
  const colour = lang !== 'plaintext' && hljs && langsLoaded.has(lang) && t.length < 400000;   // very large files stay uncoloured
  $('#plain').classList.toggle('nohl', !colour);
  $('#codehl code').innerHTML = (colour ? hljs.highlight(t, { language: lang, ignoreIllegals: true }).value : escapeHtml(t)) + '\n';
  fixGutter(); syncCode();
}
const fixGutter = () => { const t = $('#plain'); $('#codehl').style.setProperty('--sb', (t.offsetWidth - t.clientWidth) + 'px'); };   // the textarea's scrollbar width (0 with overlay scrollbars)
const syncCode = () => { $('#codehl').scrollTop = $('#plain').scrollTop; $('#codehl').scrollLeft = $('#plain').scrollLeft; };
let hlFrame = 0; const drawSoon = () => { cancelAnimationFrame(hlFrame); hlFrame = requestAnimationFrame(drawCode); };
async function setCodeLang(path, text) { codeLang = langFor(path, text); drawCode(); await ensureLang(codeLang); drawCode(); }
$('#plain').addEventListener('scroll', syncCode);
$('#plain').addEventListener('input', () => { drawSoon(); if (!loading) scheduleSave(); });
// Code editing niceties in the textarea: Tab indents, Shift+Tab outdents, Enter keeps the line's indentation.
$('#plain').addEventListener('keydown', e => {
  const t = e.target, v = t.value, a = t.selectionStart, b = t.selectionEnd;
  if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    const start = v.lastIndexOf('\n', a - 1) + 1;
    if (e.shiftKey) {
      const lead = v.slice(start).match(/^( {1,4}|\t)/);
      if (lead) { t.setSelectionRange(start, start + lead[0].length); document.execCommand('delete'); t.setSelectionRange(Math.max(start, a - lead[0].length), Math.max(start, b - lead[0].length)); }
    } else if (a === b) document.execCommand('insertText', false, '    ');
    else {
      const lines = v.slice(start, b).split('\n'); t.setSelectionRange(start, b);
      document.execCommand('insertText', false, lines.map(l => '    ' + l).join('\n'));
      t.setSelectionRange(a + 4, b + 4 * lines.length);
    }
  } else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    const line = v.slice(v.lastIndexOf('\n', a - 1) + 1, a), indent = line.match(/^[ \t]*/)[0];
    document.execCommand('insertText', false, '\n' + indent);
  }
});

// Formatting toolbar: the same actions as the markdown shorthands and keyboard shortcuts.
const H = n => ({ label: 'H' + n, title: `Heading ${n}  (${mod}Alt+${n}, or type ${'#'.repeat(n)} )`, run: e => e.toggleHeading({ level: n }), on: e => e.isActive('heading', { level: n }) });
const alignIcon = kind => {
  const lens = [14, 9, 14, 6];
  const x = len => kind === 'right' ? 15 - len : kind === 'center' ? (16 - len) / 2 : 1;
  const lines = lens.map((l, i) => { const len = kind === 'justify' ? 14 : l, y = 3 + i * 3.4; return `<line x1="${x(len)}" x2="${x(len) + len}" y1="${y}" y2="${y}"/>`; }).join('');
  return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${lines}</svg>`;
};
const TOOLS = [
  { label: '<b>B</b>', title: `Bold  (${mod}B, or **text**)`, run: e => e.toggleBold(), on: e => e.isActive('bold') },
  { label: '<i>I</i>', title: `Italic  (${mod}I, or *text*)`, run: e => e.toggleItalic(), on: e => e.isActive('italic') },
  { label: '<s>S</s>', title: `Strikethrough  (${mod}Shift+S, or ~~text~~)`, run: e => e.toggleStrike(), on: e => e.isActive('strike') },
  { label: '&lt;/&gt;', title: `Inline code  (${mod}E, or \`text\`)`, run: e => e.toggleCode(), on: e => e.isActive('code') },
  'sep', H(1), H(2), H(3), 'sep',
  { label: '•', title: `Bullet list  (${mod}Shift+8, or type - )`, run: e => e.toggleBulletList(), on: e => e.isActive('bulletList') },
  { label: '1.', title: `Numbered list  (${mod}Shift+7, or type 1. )`, run: e => e.toggleOrderedList(), on: e => e.isActive('orderedList') },
  { label: '☑', title: 'Checklist  (type [ ] )', run: e => e.toggleTaskList(), on: e => e.isActive('taskList') },
  'sep',
  { label: '❝', title: `Quote  (${mod}Shift+B, or type > )`, run: e => e.toggleBlockquote(), on: e => e.isActive('blockquote') },
  { label: '{ }', title: `Code block  (${mod}Alt+C, or type three backticks)`, run: e => e.toggleCodeBlock(), on: e => e.isActive('codeBlock') },
  { label: 'Link', title: `Link to a document  (${mod}K, or type [[ )`, run: () => openPicker(), on: e => e.isActive('link') },
];
const toolButtons = [];
for (const t of TOOLS) {
  if (t === 'sep') { const d = document.createElement('span'); d.className = 'sep'; $('#tools').append(d); continue; }
  const b = document.createElement('button');
  b.innerHTML = t.label; b.title = t.title;
  b.onmousedown = e => e.preventDefault();      // keep the selection in the editor
  b.onclick = () => { if (t.act) t.act(); else if (editor) t.run(editor.chain().focus()).run(); };
  $('#tools').append(b); toolButtons.push([b, t]);
}
// View panel: text size, alignment and width are global display settings (this browser), never written to a file.
const SCALE_MIN = 0.7, SCALE_MAX = 2;
const scaleNow = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
function setScale(v) {
  v = Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, v)) * 1000) / 1000;
  document.documentElement.style.setProperty('--scale', v);
  try { v === 1 ? localStorage.removeItem('textScale') : localStorage.setItem('textScale', v); } catch (e) {}
  drawView();
}
function drawView() {
  if (!$('#sz')) return;
  $('#sz').value = Math.round(scaleNow() * 100); $('#sz-val').textContent = Math.round(scaleNow() * 100) + '%';
  for (const b of $('#al').children) b.classList.toggle('on', document.documentElement.dataset.align === b.dataset.v);
  $('#pw').textContent = Math.round(columnWidth()) + ' px'; $('#wrap').checked = document.documentElement.dataset.wrap !== 'off'; $('#autocommit').checked = autocommit();
}
for (const v of ['left', 'center', 'right', 'justify']) {
  const b = document.createElement('button'); b.dataset.v = v; b.innerHTML = alignIcon(v); b.title = 'Align ' + v + ' (rich text)'; b.onclick = () => setAlign(v); $('#al').append(b);
}
$('#sz').oninput = e => setScale(e.target.value / 100);
$('#sz-minus').onclick = () => setScale(scaleNow() - 0.05); $('#sz-plus').onclick = () => setScale(scaleNow() + 0.05); $('#sz-val').onclick = () => setScale(1);
$('#pw-reset').onclick = () => setWidth(DEFAULT_W, true);
$('#autocommit').onchange = e => { try { e.target.checked ? localStorage.removeItem('autocommit') : localStorage.setItem('autocommit', 'off'); } catch (err) {} };
$('#wrap').onchange = e => { const v = e.target.checked ? 'on' : 'off'; document.documentElement.dataset.wrap = v; try { v === 'on' ? localStorage.removeItem('wrap') : localStorage.setItem('wrap', v); } catch (err) {} requestAnimationFrame(() => { fixGutter(); syncCode(); }); };
const closeView = () => { $('#view').hidden = true; $('#viewbtn').setAttribute('aria-expanded', false); };
$('#viewbtn').onclick = e => { e.stopPropagation(); const open = $('#view').hidden; $('#view').hidden = !open; $('#viewbtn').setAttribute('aria-expanded', open); drawView(); };
document.addEventListener('click', e => { if (!$('#view').hidden && !e.target.closest('#view')) closeView(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#view').hidden) closeView(); });
// Pinch (or Ctrl/Cmd-scroll) over a document zooms its text smoothly; Cmd/Ctrl + and - and 0 do the same while writing.
document.addEventListener('wheel', e => {
  if (!(e.ctrlKey || e.metaKey) || !e.target.closest('#editor, #codewrap')) return;
  e.preventDefault(); setScale(scaleNow() * Math.exp(-e.deltaY * 0.0022));
}, { passive: false });
document.addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || !document.activeElement.closest('#editor, #codewrap')) return;
  if (e.key === '=' || e.key === '+') { e.preventDefault(); setScale(scaleNow() + 0.05); }
  else if (e.key === '-') { e.preventDefault(); setScale(scaleNow() - 0.05); }
  else if (e.key === '0') { e.preventDefault(); setScale(1); }
});
function drawTools() { for (const [b, t] of toolButtons) b.classList.toggle('on', !!(t.act || editor) && !!t.on(editor)); }   // formatting state needs the editor; alignment does not

// Markdown files open as rich text unless "Text" is chosen; every other file (scripts, hooks, config) is plain text, byte for byte.
// A markdown file the rich editor would not hand back exactly as written is shown rich but read-only, with a way to edit it as text.
let frontMatter = '';   // a leading --- block is kept as it is and shown above the document, outside the editor
const splitFront = t => { const m = t.match(/^---\n[\s\S]*?\n---\n+/); return m ? [m[0], t.slice(m[0].length)] : ['', t]; };
const getText = () => plain ? $('#plain').value : frontMatter + editor.storage.markdown.getMarkdown().replace(/\n*$/, '\n');
function setText(t) {
  loading = true;
  if (plain) { $('#plain').value = t; drawCode(); } else editor.commands.setContent(t, false);
  loading = false;
}
// Documents open read-only. Editing is entered on purpose (Edit, or double-click the text) and left with Done or Esc.
function applyEditable() {
  const can = editing && !readonly;
  if (editor) editor.setEditable(!plain && can, false);    // false: not an edit, so it must not trigger a save
  $('#plain').readOnly = !(editing && plain);
  $('#editor').classList.toggle('readonly', !editing);
  $('#main').classList.toggle('editing', editing);
  $('#tools').hidden = plain || !can;
  for (const v of rawViews) v.sync();
  $('#edit').hidden = !current || editing; $('#editing').hidden = !editing; $('#revert').hidden = $('#cancel').hidden = !editing; $('#done').hidden = !editing; drawRevert();
}
async function startEdit(opts = {}) {
  if (!current || editing) return;
  if (opts.text) forceText = true;
  editing = true; baseline = diskText; conflicted = false; loadHead();
  load(current, diskText);       // the file's real text, not the editor's re-serialization of it, so a file the rich view cannot hold exactly is caught here
  if (plain) $('#plain').focus(); else editor.commands.focus('end');
  $('#status').textContent = '';
}
async function stopEdit() {
  if (!editing) return;
  await save(true); await flushCommits();
  if (conflicted) return;                      // an unresolved conflict keeps you here
  editing = false; forceText = false;
  load(current, getText()); $('#status').textContent = '';
}
$('#edit').onclick = () => startEdit();
$('#done').onclick = stopEdit;
for (const sel of ['#editor', '#codewrap']) $(sel).addEventListener('dblclick', e => { if (!editing && current && !e.target.closest('a, .raw')) startEdit(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && editing && $('#pick').hidden && $('#view').hidden && document.activeElement.closest('#editor, #codewrap')) stopEdit();
});
// Cancel: undo everything since Edit was pressed, and stop editing. Revert: replace the text with the latest commit.
async function loadHead() {
  const r = await fetch('/api/head?path=' + q(current));
  head = r.ok ? { ok: true, text: await r.text() } : { ok: false, text: '' }; drawRevert();
}
function drawRevert() {
  const b = $('#revert'); if (!editing) return;
  b.disabled = !head.ok || head.text === diskText;
  b.title = !head.ok ? 'This file has no committed version' : head.text === diskText ? 'The text already matches the latest commit' : 'Replace the text with the latest commit';
}
async function cancelEdit() {
  if (!editing) return;
  clearTimeout(timer); timer = null;
  if (conflicted) await $('#use-disk').onclick();                    // the file changed on disk: its disk version is the one to go back to
  else if (getText() !== baseline) {
    if (!confirm('Undo your changes since you pressed Edit?')) return;
    load(current, baseline); dirty = true; await save(); await flushCommits();
    if (conflicted) return;
  }
  editing = false; forceText = false; dirty = false; load(current, getText()); $('#status').textContent = '';
}
async function restore(text, what) {
  if (!confirm('Replace the current text with ' + what + '?')) return;
  clearTimeout(timer); load(current, text); dirty = true; await save(); drawRevert();
}
$('#cancel').onclick = cancelEdit;
$('#revert').onclick = () => head.ok && restore(head.text, 'the latest commit');
// Someone else (an agent, git) changed the file while you were editing: choose which version wins.
$('#use-disk').onclick = async () => {
  if ((await fetch('/api/stat?path=' + q(current))).status === 404) return afterDelete(current);   // it was deleted: close it
  const text = await (await api('/api/file?path=' + q(current))).text();
  mtime = (await (await api('/api/stat?path=' + q(current))).json()).mtime;
  diskText = baseline = text; dirty = false; conflicted = false; $('#conflict').hidden = true; load(current, text); $('#status').textContent = 'loaded from disk';
};
$('#keep-mine').onclick = async () => {
  const st = await fetch('/api/stat?path=' + q(current));
  mtime = st.ok ? (await st.json()).mtime : null;          // a deleted file is recreated, so there is no timestamp to compare
  conflicted = false; $('#conflict').hidden = true; dirty = true; await save();
};
function load(p, text) {
  const md = isMd(p);
  plain = !md || view.get() === 'plain' || forceText;
  readonly = false;
  frontMatter = '';
  if (!plain) {
    let body; [frontMatter, body] = splitFront(text);
    ensureEditor(); editor.storage.markdown.options.bulletListMarker = (body.match(/^\s*([-*+])\s/m) || [0, '-'])[1];
    setText(body);
    readonly = getText() !== text.replace(/\n*$/, '\n');
    if (readonly && editing) { forceText = true; return load(p, text); }
  } else setText(text);
  $('#editor').hidden = plain; $('#codewrap').hidden = !plain; $('#empty').hidden = true; $('#overview').hidden = true; navSel(null);
  if (plain) setCodeLang(p, text);
  $('#front').hidden = !frontMatter; $('#front pre').textContent = frontMatter.replace(/\n+$/, '');
  $('#views').hidden = !md; $('#v-rich').classList.toggle('on', md && !plain); $('#v-plain').classList.toggle('on', md && plain);
  applyEditable(); drawTools(); placeHandles();
}
async function setView(v) {
  if (view.get() === v || !current) return;
  await save(); const t = getText(); view.set(v); forceText = false; load(current, t);
  if (editing) { if (plain) $('#plain').focus(); else if (!readonly) editor.commands.focus(); }
}
$('#v-rich').onclick = () => setView('rich');
$('#v-plain').onclick = () => setView('plain');
window.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'm' && current && isMd(current)) { e.preventDefault(); setView(plain ? 'rich' : 'plain'); } });
// For tests: would the rich editor hand this markdown back exactly as written?
window.workspaceRoundTrip = text => {
  const ed = new Editor({ element: document.createElement('div'), extensions: extensions() });
  const [front, body] = splitFront(text);
  ed.storage.markdown.options.bulletListMarker = (body.match(/^\s*([-*+])\s/m) || [0, '-'])[1];
  ed.commands.setContent(body, false);
  const out = front + ed.storage.markdown.getMarkdown().replace(/\n*$/, '\n'); ed.destroy();
  return out === text.replace(/\n*$/, '\n') ? null : out;
};
let mtime = null;
async function openFile(p) {
  leaveChat();
  await save(true); await flushCommits();
  const res = await fetch('/api/file?path=' + q(p));
  if (res.status === 415) { current = null; $('#editor').hidden = $('#codewrap').hidden = $('#tools').hidden = $('#views').hidden = true; editing = false; $('#edit').hidden = $('#editing').hidden = $('#revert').hidden = $('#done').hidden = true; $('#overview').hidden = true; navSel(null); $('#empty').hidden = false; $('#empty').textContent = p + ' is not a text file.'; $('#path').textContent = p; return; }
  if (!res.ok) throw new Error(res.status);
  const text = await res.text();
  mtime = (await (await api('/api/stat?path=' + q(p))).json()).mtime;
  editing = false; forceText = false; conflicted = false; $('#conflict').hidden = true; diskText = text;
  await imagesReady; current = imageDoc = p; load(p, text);   // the path first: images resolve against it
  history.replaceState(null, '', '#' + p); applyEditable();
  $('#path').textContent = p; $('#status').textContent = ''; $('#rename').hidden = false; $('#delete').hidden = false;
  revealInTree(p); visit({ file: p }); loadTree(true); placeHandles();
}
function moved(p) { // the server renamed the open file (an untitled note got its name, or a rename)
  for (const e of hist) if (e.file === current) e.file = p;
  current = p; history.replaceState(null, '', '#' + p); $('#path').textContent = p; revealInTree(p); loadTree(true);
}
// Back and forward walk one history of the places you have opened: files, views and plan items' pages.
const hist = []; let hpos = -1, replaying = false;
function drawNav() { $('#back').disabled = hpos <= 0; $('#fwd').disabled = hpos >= hist.length - 1; }
function visit(e) {
  if (replaying) return;
  if (hist[hpos] && JSON.stringify(hist[hpos]) === JSON.stringify(e)) return;
  hist.length = hpos + 1; hist.push(e); hpos = hist.length - 1; drawNav();
}
async function step(d) {
  const i = hpos + d; if (i < 0 || i >= hist.length) return;
  hpos = i; replaying = true;
  try { const e = hist[i]; if (e.file) await openFile(e.file); else { if (e.item) currentItem = e.item; await showView(e.view); } }
  catch (err) { $('#status').textContent = 'could not go there'; }
  finally { replaying = false; drawNav(); }
}
$('#back').onclick = () => step(-1); $('#fwd').onclick = () => step(1);
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key === '[' || e.key === ']')) { e.preventDefault(); step(e.key === '[' ? -1 : 1); } });
document.addEventListener('mouseup', e => { if (e.button === 3) step(-1); else if (e.button === 4) step(1); });
// Notes (files under notes/) are committed to git when you finish editing them (Done, opening another file, closing the page)
// and when you delete one. Autosaving while you write goes to disk only, never to git.
const autocommit = () => localStorage.getItem('autocommit') !== 'off';
const isNote = p => p && p.startsWith('notes/');
const pendingCommits = new Set();
function commitSoon(path) {   // remember that this note has been saved since the last commit; it is committed when editing ends
  if (isNote(path) && !untitled(path) && autocommit()) pendingCommits.add(path);
}
async function flushCommits(beacon) {
  const paths = [...pendingCommits]; pendingCommits.clear();
  if (!paths.length || !autocommit()) return;
  const body = JSON.stringify({ paths });
  if (beacon) { fetch('/api/commit', { method: 'POST', body, keepalive: true }).catch(() => {}); return; }
  try {
    const r = await (await fetch('/api/commit', { method: 'POST', body })).json();
    if (r.committed && paths.includes(current) && $('#status').textContent === 'saved') $('#status').textContent = 'saved · committed';
    else if (r.error) $('#status').textContent = 'saved · not committed: ' + r.error;
  } catch (e) { /* the server is restarting; the note stays saved and uncommitted */ }
}
let dirty = false;
const untitled = p => /^notes\/untitled(-\d+)?\.md$/.test(p);
function scheduleSave() { if (!editing) return; dirty = true; if (conflicted) return; $('#status').textContent = 'editing…'; clearTimeout(timer); timer = setTimeout(save, 600); }
async function save(final) {
  clearTimeout(timer); timer = null;
  // Only write what the person changed while editing; an untitled note is also written when left, so it can be named.
  if (!current || !editing || !(dirty || (final === true && untitled(current)))) return;
  dirty = false;
  const body = getText();
  const r = await fetch('/api/file?path=' + q(current) + (final === true ? '&final=1' : '') + (mtime != null ? '&base=' + mtime : ''), { method: 'PUT', body });
  if (r.status === 409) {
    const gone = ((await r.json().catch(() => ({}))).error === 'gone');
    $('#ctext').textContent = gone ? 'This file was deleted from disk while you were editing it.' : 'This file changed on disk while you were editing it.';
    $('#use-disk').textContent = gone ? 'Close it' : 'Use the disk version'; $('#keep-mine').textContent = gone ? 'Recreate it with my version' : 'Overwrite with mine';
    dirty = true; conflicted = true; $('#conflict').hidden = false; $('#status').textContent = gone ? 'deleted on disk' : 'changed on disk'; return;
  }
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
  mtime = j.mtime; diskText = body; drawRevert();
  if (j.path !== current) moved(j.path);
  $('#status').textContent = 'saved'; commitSoon(current);
}
// Hot reload: pick up changes made on disk (by the agent, git, another tool) unless there are unsaved edits.
async function poll() {
  try {
    await loadTree();
    await planChanged();
    if (!current || timer || conflicted) return;
    const st = await fetch('/api/stat?path=' + q(current));
    if (!st.ok) { $('#status').textContent = 'deleted on disk'; return; }
    const m = (await st.json()).mtime;
    if (m === mtime) return;
    const text = await (await api('/api/file?path=' + q(current))).text();
    if (timer) return;
    const sel = plain ? [$('#plain').selectionStart, $('#plain').selectionEnd]
      : [editor.state.selection.from, editor.state.selection.to];
    load(current, text);
    if (plain) { const len = $('#plain').value.length; $('#plain').setSelectionRange(Math.min(sel[0], len), Math.min(sel[1], len)); }
    else { const max = editor.state.doc.content.size; editor.commands.setTextSelection({ from: Math.min(sel[0], max), to: Math.min(sel[1], max) }); }
    mtime = m; diskText = text; if (editing) baseline = text; $('#status').textContent = 'updated from disk';
  } catch (e) { /* server restarting; try again next tick */ }
}
setInterval(poll, 2000);
async function create(body) {
  const r = await api('/api/new', { method: 'POST', body: JSON.stringify(body) });
  const { path } = await r.json();
  const parts = path.split('/'); for (let i = 1; i < parts.length; i++) open.add(parts.slice(0, i).join('/'));
  if (!body.dir) { await openFile(path); await startEdit(); } else loadTree(true);
}
$('#note').onclick = () => create({});
$('#newfile').onclick = () => { const p = prompt('Path for new file (e.g. docs/plan.md)'); if (p) create({ path: p }); };
$('#newdir').onclick = () => { const p = prompt('Path for new folder'); if (p) create({ path: p, dir: true }); };
window.addEventListener('beforeunload', () => { if (current) save(true); flushCommits(true); });

// Deleting asks first, and says what would be lost: whether git can bring the file back, uncommitted changes, and links that would break.
async function askDelete(path) {
  const info = await (await api('/api/info?path=' + q(path))).json();
  const body = $('#dbody'); body.replaceChildren();
  const add = (text, cls) => { const p = document.createElement('div'); p.textContent = text; if (cls) p.className = cls; body.append(p); };
  if (info.dir) add('This empty folder will be removed.');
  else if (!info.tracked) add('This file is not in git. Once deleted, it cannot be recovered.', 'warn');
  else if (info.modified) add('This file has changes that are not committed. They will be lost; the last committed version stays in git.', 'warn');
  else add('This file is committed in git, so it can be restored from git afterwards.');
  const sys = info.roles.length || info.mentions.length;
  for (const why of info.roles) add('Used by the system: ' + why + '.', 'warn sys');
  if (info.mentions.length) add('Agents are told about it, so they may expect it to exist: it is named in ' + info.mentions.slice(0, 5).join(', ') + (info.mentions.length > 5 ? ' and ' + (info.mentions.length - 5) + ' more' : '') + '.', 'warn sys');
  $('#d-delete').textContent = sys ? 'Delete anyway' : 'Delete';
  if (info.linkers.length) add(info.linkers.length + (info.linkers.length === 1 ? ' document links' : ' documents link') + ' to it, and those links will break: ' + info.linkers.slice(0, 5).join(', ') + (info.linkers.length > 5 ? ' and ' + (info.linkers.length - 5) + ' more' : '') + '.', 'warn');
  $('#dtitle').textContent = 'Delete ' + path + '?'; $('#derr').textContent = '';
  $('#ddialog').hidden = false; $('#d-cancel').focus();
  const close = () => { $('#ddialog').hidden = true; };
  $('#d-cancel').onclick = close;
  $('#d-delete').onclick = async () => {
    const r = await fetch('/api/delete', { method: 'POST', body: JSON.stringify({ path }) });
    if (r.ok) { close(); afterDelete(path); if (isNote(path) && autocommit()) { pendingCommits.add(path); flushCommits(); } } else $('#derr').textContent = r.status === 409 ? 'That folder is not empty, so it was not deleted.' : 'The file could not be deleted.';
  };
  $('#ddialog').onkeydown = e => { if (e.key === 'Escape') close(); };
  $('#ddialog').onmousedown = e => { if (e.target.id === 'ddialog') close(); };
}
function afterDelete(path) {
  if (current === path) {      // close the document without letting a pending autosave bring the file back
    clearTimeout(timer); timer = null; dirty = false; editing = false; conflicted = false; current = null;
    $('#editor').hidden = $('#codewrap').hidden = $('#tools').hidden = $('#views').hidden = $('#conflict').hidden = $('#front').hidden = true;
    showView('overview'); $('#status').textContent = 'Deleted ' + path + '.';
  }
  loadTree(true);
}
$('#delete').onclick = () => current && askDelete(current);
function showCtx(e, path) {
  const m = $('#ctxmenu'); m.hidden = false;
  Object.assign(m.style, { left: Math.min(e.clientX, innerWidth - 170) + 'px', top: Math.min(e.clientY, innerHeight - 60) + 'px' });
  $('#ctx-delete').onclick = () => { m.hidden = true; askDelete(path); };
}
document.addEventListener('click', () => { $('#ctxmenu').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#ctxmenu').hidden = true; });

// Renaming moves the file and rewrites every link to it, so none break.
$('#rename').onclick = async () => {
  const to = prompt('New path (links to this file are updated)', current);
  if (!to || to === current) return;
  await save();
  const r = await fetch('/api/rename', { method: 'POST', body: JSON.stringify({ from: current, to }) });
  if (!r.ok) { alert(r.status === 409 ? 'That name is taken.' : 'Rename failed.'); return; }
  moved(to);
  const text = await (await api('/api/file?path=' + q(to))).text();
  mtime = (await (await api('/api/stat?path=' + q(to))).json()).mtime; load(to, text);
};

// Links: stored as plain relative markdown links, so they work in git, other editors and agents alike.
const relPath = (from, to) => {
  const a = from.split('/').slice(0, -1), b = to.split('/'); let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].map(encodeURIComponent).join('/').replace(/%2F/g, '/');
};
const mdFiles = ns => ns.flatMap(n => n.dir ? mdFiles(n.children) : isMd(n.path) ? [n.path] : []);
let pickItems = [], pickSel = 0;
async function openPicker() {
  if (plain || !editing || readonly || !current) return;
  pickItems = mdFiles((await (await api('/api/tree')).json()).children).filter(p => p !== current);
  $('#pick').hidden = false; $('#pickq').value = ''; drawPick(); $('#pickq').focus();
}
function shown() { const f = $('#pickq').value.toLowerCase(); return pickItems.filter(p => p.toLowerCase().includes(f)).slice(0, 50); }
function drawPick() {
  const l = shown(); pickSel = Math.min(pickSel, Math.max(0, l.length - 1));
  $('#pickl').innerHTML = '';
  l.forEach((p, i) => { const d = document.createElement('div'); d.className = 'row' + (i === pickSel ? ' sel' : ''); d.textContent = p; d.onclick = () => choose(p); $('#pickl').append(d); });
}
function closePick() { $('#pick').hidden = true; editor.commands.focus(); }
function choose(p) {
  const href = relPath(current, p), { from, to } = editor.state.selection;
  const label = from !== to ? null : p.split('/').pop().replace(/\.md$/i, '').replace(/[-_]+/g, ' ');
  const c = editor.chain().focus();
  if (label) c.insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] }).run();
  else c.setLink({ href }).run();
  $('#pick').hidden = true;
}
$('#pickq').addEventListener('input', () => { pickSel = 0; drawPick(); });
$('#pickq').addEventListener('keydown', e => {
  const l = shown();
  if (e.key === 'Escape') closePick();
  else if (e.key === 'Enter' && l[pickSel]) choose(l[pickSel]);
  else if (e.key === 'ArrowDown') { pickSel = Math.min(pickSel + 1, l.length - 1); drawPick(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { pickSel = Math.max(pickSel - 1, 0); drawPick(); e.preventDefault(); }
});
$('#pick').addEventListener('mousedown', e => { if (e.target === $('#pick')) closePick(); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); openPicker(); } });
// Clicking a link opens the target document here; external links open in a new tab.
$('#editor').addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return window.open(href, '_blank');
  const path = decodeURIComponent(new URL(href, 'http://x/' + current.split('/').map(encodeURIComponent).join('/')).pathname.slice(1));
  openFile(path.split('#')[0]).catch(() => { $('#status').textContent = 'link target not found'; });
});
// The views, shown whenever no file is open: the overview (with the README below it), the work (and each item's page),
// the decision log and the deliverables. Each is drawn from the project's files and links to them; Overview.tsx draws them.
const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const VIEW_NAMES = { overview: 'Overview', work: 'Work', item: 'Work', decisions: 'Decisions', chat: 'Conversations', deliverables: 'Deliverables' };
let readmeEditor = null, currentView = 'overview', currentItem = null, viewData = null, viewActions = null, planMtime = null;
const planStat = async () => { const r = await fetch('/api/stat?path=PLAN.md'); return r.ok ? (await r.json()).mtime : 0; };
// The board, the overview and an item's page follow PLAN.md as it changes on disk: an agent moving a card forward,
// in this app or outside it, shows within a couple of seconds.
async function planChanged() {
  if (current || inChat || !viewData || !['overview', 'work', 'item'].includes(currentView)) return;
  const m = await planStat();
  if (planMtime === null || m === planMtime) { planMtime = m; return; }
  planMtime = m;
  const v = currentView, plan = await api('/api/plan').then(r => r.json());
  if (currentView !== v || current || inChat) return;
  currentItem = sameItem(plan, currentItem);
  viewData = { ...viewData, plan, item: currentItem };
  const now = plan.sections.find(s => s.name === 'Now')?.items.length;
  $('#nv-work-ct').textContent = now ? String(now) : '';
  renderView($('#dash'), v, viewData, viewActions);
}
// The item a page shows, found again on the board after an edit: the same text, the same plan file, or mostly the same words.
function sameItem(plan, item) {
  if (!item) return item;
  const all = plan.sections.flatMap(s => s.items), link = planLink(item);
  return all.find(x => itemKey(x) === itemKey(item)) ?? (link && all.find(x => planLink(x) === link)) ?? all.find(x => alike(x, item)) ?? item;
}
function navSel(v) { document.querySelectorAll('#nav .nv').forEach(r => r.classList.toggle('sel', r.dataset.view === (v === 'item' ? 'work' : v))); }
// A link in a view opens its file; one with a scheme opens outside the app. Links in the root files are relative to the root.
const go = href => /^[a-z][a-z0-9+.-]*:/i.test(href) ? window.open(href, '_blank')
  : openFile(decodeURIComponent(href.split('#')[0]).replace(/^\.\//, '')).catch(() => { $('#status').textContent = 'link target not found'; });
async function showView(v = 'overview') {
  if (v === 'chat') return showChat();
  leaveChat(); lastView = v; visit({ view: v, item: v === 'item' ? currentItem : null });
  await save(true); await flushCommits();
  clearTimeout(timer); timer = null; dirty = false; editing = false; conflicted = false; current = null; currentView = v;
  for (const id of ['editor', 'codewrap', 'tools', 'views', 'conflict', 'front', 'empty']) $('#' + id).hidden = true;
  $('#dash').classList.toggle('wide', v === 'work');   // the board uses the whole width
  $('#overview').hidden = false; if (v !== 'item') $('#overview').classList.remove('split'); navSel(v);
  $('#path').textContent = VIEW_NAMES[v]; $('#rename').hidden = $('#delete').hidden = true; $('#status').textContent = '';
  history.replaceState(null, '', location.pathname); applyEditable(); placeHandles(); loadTree(true);
  const [o, dl, plan, decisions] = await Promise.all(['/api/overview', '/api/deliverables', '/api/plan', '/api/decisions'].map(u => api(u).then(r => r.json())));
  if (currentView !== v || current) return;              // another view or a file was opened while this one loaded
  const now = plan.sections.find(s => s.name === 'Now')?.items.length;
  $('#nv-work-ct').textContent = now ? String(now) : '';
  const read = f => api('/api/file?path=' + q(f)).then(r => r.ok ? r.text() : null).catch(() => null);
  $('#overview').classList.toggle('split', v === 'item');   // set with the content, so the view before never shows split
  currentItem = sameItem(plan, currentItem);
  viewData = { o, dl, plan, decisions, item: currentItem };
  viewActions = { conversation: openConversationByTitle, finished: openFinished, open: d => d.kind === 'doc' ? openFile(d.open) : window.cp.deliverable(d.index), go, view: showView, chat: openItem, ask, read };
  planStat().then(m => { planMtime = m; }).catch(() => {});
  renderView($('#dash'), v, viewData, viewActions);
  // The README (or PROJECT.md when there is none) below the overview, read-only; Open takes you to the file itself.
  const files = JSON.parse(treeJson).children.map(n => n.name);
  const doc = v === 'overview' && ['README.md', 'readme.md', 'Readme.md', 'PROJECT.md'].find(f => files.includes(f));
  $('#rlabel').hidden = !doc; $('#ov-readme').hidden = !doc;
  if (!doc) return;
  $('#rlabel').innerHTML = `<span>${escH(doc)}</span><button id="ov-open">Open</button>`;
  $('#ov-open').onclick = () => openFile(doc);
  const text = await (await api('/api/file?path=' + q(doc))).text();
  await imagesReady; imageDoc = doc;
  if (!readmeEditor) readmeEditor = new Editor({ element: $('#ov-readme'), extensions: extensions(), editable: false });
  readmeEditor.commands.setContent(splitFront(text)[1], false);
}
const showOverview = () => showView('overview');
window.addEventListener('hemvist:overview', () => showOverview());   // the wizard, done or set aside
// The Conversations view covers everything but the sidebar: the conversations beside the open one (Chat.tsx). ⌘4, ⌘J
// or its row in the sidebar open it; Close, Esc or ⌘J return to the view or file you were on, and opening a file
// or another view leaves it.
let inChat = false, lastView = 'overview', lastFile = null, chatFocus = 0;
async function showChat() {
  if (!inChat) { lastFile = current; await save(true); await flushCommits(); }
  inChat = true; chatFocus++; visit({ view: 'chat' });
  $('#main').hidden = true; $('#convos').hidden = false; navSel('chat');
  renderConversations($('#convos'), go, closeChat, chatFocus);
}
function leaveChat() { if (!inChat) return; inChat = false; $('#convos').hidden = true; $('#main').hidden = false; }
function closeChat() {
  if (!inChat) return;
  if (lastFile) { const f = lastFile; leaveChat(); openFile(f).catch(() => showView(lastView)); }
  else showView(lastView);
}
// A conversation named by its title, as a commit subject carries it (the title may be cut short there).
async function openConversationByTitle(title) {
  const s = await window.cp.chat.state() as { list: { id: string; title: string; updated: number }[] };
  const t = title.trim();
  const hit = s.list.filter(c => c.title === t || c.title.startsWith(t) || t.startsWith(c.title)).sort((x, y) => y.updated - x.updated)[0];
  if (hit) await window.cp.chat.open(hit.id);
  showChat();
}
// A file dropped anywhere but a conversation (which takes it) must not replace the page with the file.
for (const type of ['dragover', 'drop']) window.addEventListener(type, e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });

// The ask box on the overview: a new conversation with what was written as its first message, opened in the Conversations view.
async function ask(text, agent) {
  await window.cp.chat.newConversation(agent);
  await window.cp.chat.send(text);
  showChat();
}
// Opening a plan item shows its page, with the item's own conversation in its right half: its latest one, or a new
// one in which the agent, briefed out of sight, writes its plan for the item (PROJECT.md, "Chat design").
async function openItem(item) {
  currentItem = item;
  await showView('item');
  await window.cp.chat.startItem(item);
}
// A finished card opens the same page, with the plan kept for it and its conversation if there is one; no agent is started.
async function openFinished(item) {
  currentItem = item;
  await showView('item');
  await window.cp.chat.openItem(item);
}
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j') { e.preventDefault(); inChat ? closeChat() : showChat(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && inChat && $('#jump').hidden && !e.defaultPrevented) closeChat(); });
document.querySelectorAll('#nav .nv').forEach(r => { r.onclick = () => showView(r.dataset.view); });
const VIEW_KEYS = ['overview', 'work', 'decisions', 'chat', 'deliverables'];
document.addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
  const v = VIEW_KEYS[Number(e.key) - 1];
  if (v) { e.preventDefault(); showView(v); }
});
// The files can be folded away; the choice is remembered in this browser.
function setFiles(open) { $('#files').hidden = !open; $('#filestoggle').textContent = (open ? '▾' : '▸') + ' Files'; $('#filestoggle').setAttribute('aria-expanded', String(open)); localStorage.setItem('files-open', open ? '1' : '0'); }
$('#filestoggle').onclick = () => setFiles($('#files').hidden);
setFiles(localStorage.getItem('files-open') !== '0');

// Jump: ⌘K (or ⌘P) finds a view, a file or a work item by typing. While you type in a document, ⌘K makes a link
// instead, as in most editors; ⌘P still jumps.
const allFiles = ns => ns.flatMap(n => n.dir ? allFiles(n.children) : [n.path]);
let jumpItems = [], jumpSel = 0;
async function openJump() {
  const [tree, plan] = await Promise.all([api('/api/tree').then(r => r.json()), api('/api/plan').then(r => r.json())]);
  const strip = t => t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').split(/\s+→\s+/)[0];
  jumpItems = [
    ...VIEW_KEYS.map((v, i) => ({ k: 'view', t: VIEW_NAMES[v], hint: '⌘' + (i + 1), run: () => showView(v) })),
    ...plan.sections.flatMap(s => s.items.map(t => ({ k: s.name === 'Waiting on' ? 'waiting' : s.name.toLowerCase(), t: strip(t), run: () => openItem(t) }))),
    // Files in hidden folders (.git, .claude and the like) stay out; the core's own files are still in the tree.
    ...allFiles(tree.children).filter(p => !p.split('/').slice(0, -1).some(d => d.startsWith('.'))).map(p => ({ k: 'file', t: p, run: () => openFile(p) })),
  ];
  jumpItems.push({ k: 'help', t: 'Show me around', run: () => window.dispatchEvent(new Event('hemvist:tour')) });
  jumpSel = 0; $('#jumpq').value = ''; $('#jump').hidden = false; drawJump(); $('#jumpq').focus();
}
// Every typed word must appear, in any order; views first, then work items, then files, each kept in its order.
function jumpShown() {
  const words = $('#jumpq').value.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = jumpItems.filter(it => words.every(w => it.t.toLowerCase().includes(w) || it.k.includes(w)));
  // Among files, a shallower path comes first, so PLAN.md shows before a copy of it deep in a folder.
  const depth = it => it.k === 'file' ? it.t.split('/').length : 0;
  return hits.map((it, i) => [it, i]).sort((a, b) => depth(a[0]) - depth(b[0]) || a[1] - b[1]).map(x => x[0]).slice(0, 60);
}
function drawJump() {
  const l = jumpShown(); jumpSel = Math.min(jumpSel, Math.max(0, l.length - 1));
  $('#jumpl').innerHTML = '';
  if (!l.length) { $('#jumpl').innerHTML = '<div class="none">Nothing matches.</div>'; return; }
  l.forEach((it, i) => {
    const d = document.createElement('div'); d.className = 'jr' + (i === jumpSel ? ' sel' : ''); d.setAttribute('role', 'option');
    d.innerHTML = `<span class="k">${escH(it.k)}</span><span class="t">${escH(it.t)}</span>`;
    d.onmousedown = e => { e.preventDefault(); closeJump(); it.run(); };
    $('#jumpl').append(d);
  });
  $('#jumpl').children[jumpSel]?.scrollIntoView({ block: 'nearest' });
}
function closeJump() { $('#jump').hidden = true; }
$('#jumpq').addEventListener('input', () => { jumpSel = 0; drawJump(); });
$('#jumpq').addEventListener('keydown', e => {
  const l = jumpShown();
  if (e.key === 'Escape') closeJump();
  else if (e.key === 'Enter' && l[jumpSel]) { closeJump(); l[jumpSel].run(); }
  else if (e.key === 'ArrowDown') { jumpSel = Math.min(jumpSel + 1, l.length - 1); drawJump(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { jumpSel = Math.max(jumpSel - 1, 0); drawJump(); e.preventDefault(); }
});
$('#jump').addEventListener('mousedown', e => { if (e.target === $('#jump')) closeJump(); });
$('#jumpbtn').onclick = () => openJump();
document.addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const linking = editing && !plain && !readonly && current && document.activeElement?.closest?.('#editor');
  if (k === 'p' || (k === 'k' && !linking)) { e.preventDefault(); e.stopImmediatePropagation(); openJump(); }
}, true);
$('#ov-readme').addEventListener('click', e => {      // links in the README open their targets, as in a document
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return window.open(href, '_blank');
  openFile(decodeURIComponent(href.split('#')[0]).replace(/^\.\//, '')).catch(() => { $('#status').textContent = 'link target not found'; });
});
drawView();
loadTree(true).then(() => { const h = decodeURIComponent(location.hash.slice(1)); if (h) openFile(h).catch(e => { console.error('could not open', h, e); showOverview(); }); else showOverview(); });
