// The home view: one card per project, newest activity first.
if (cp.platform === 'darwin') document.documentElement.classList.add('mac');
const $ = s => document.querySelector(s);

function ago(t) {
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']])
    if (s >= n) { const k = Math.floor(s / n); return `${k} ${u}${k > 1 ? 's' : ''} ago`; }
  return 'just now';
}
const tilde = p => p.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^C:\\Users\\[^\\]+/, '~');
const host = url => url?.match(/github\.com[:/]([^/]+\/[^/.]+)/)?.[1] ?? (url ? 'remote' : null);

// Twelve weeks of commits as small bars, oldest left.
function spark(weeks) {
  const max = Math.max(1, ...weeks), w = 4, gap = 2, h = 22;
  const bars = weeks.map((n, i) => {
    const bh = n ? Math.max(3, Math.round(n / max * h)) : 2;
    return `<rect class="${n ? '' : 'zero'}" x="${i * (w + gap)}" y="${h - bh}" width="${w}" height="${bh}" rx="1"><title>${n} commit${n === 1 ? '' : 's'}, ${11 - i} week${11 - i === 1 ? '' : 's'} ago</title></rect>`;
  }).join('');
  return `<svg class="spark" width="${weeks.length * (w + gap) - gap}" height="${h}" aria-label="Commits per week, last 12 weeks">${bars}</svg>`;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function card(p) {
  const el = document.createElement('div');
  el.className = 'card';
  const chips = [];
  if (!p.isGit) chips.push('<span class="chip warn">not a git repo</span>');
  if (p.changed) chips.push(`<span class="chip warn" title="Files changed since the last commit">${p.changed} uncommitted</span>`);
  if (!p.pin) chips.push('<span class="chip warn" title="Made before projects recorded their template version in .template-source">no template pin</span>');
  if (host(p.origin)) chips.push(`<span class="chip">${esc(host(p.origin))}</span>`);
  const agentShare = p.commits ? Math.round(p.agentCommits / p.commits * 100) : 0;
  el.innerHTML = `
    ${p.weeks ? spark(p.weeks) : ''}
    <h2>${esc(p.title)}</h2>
    <div class="path">${esc(tilde(p.dir))}</div>
    <div class="last">${p.last ? esc(p.last.subject) : '<span class="muted">No commits yet</span>'}</div>
    ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
    <div class="stats">
      ${p.last ? `<span>${ago(p.last.t)}</span>` : ''}
      ${p.commits != null ? `<span>${p.commits} commits</span><span>${p.recent} this month</span><span title="Commits with a Co-Authored-By line">${agentShare}% with an agent</span>` : ''}
    </div>
    <div class="menu"><button data-act="reveal">Show in Finder</button><button data-act="remove" title="Remove from this list. The folder is not touched.">Remove</button></div>`;
  el.addEventListener('click', e => {
    const act = e.target.dataset?.act;
    if (act === 'reveal') return cp.reveal(p.dir);
    if (act === 'remove') return cp.remove(p.dir).then(render);
    cp.open(p.dir);
  });
  return el;
}

async function render() {
  const list = await cp.list();
  list.sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0));
  $('#count').textContent = list.length ? `${list.length}` : '';
  const grid = $('#grid');
  grid.replaceChildren(...list.map(card));
  if (!list.length) grid.innerHTML = '<div class="empty">No projects yet. <b>Find projects</b> looks under your home folder; <b>Add folder…</b> adds one you choose.</div>';
}

function note(msg) { const n = $('#note'); n.textContent = msg; n.hidden = !msg; }

$('#scan').onclick = async () => {
  const fresh = await cp.scan();
  note(fresh.length ? '' : 'No new projects found under your home folder.');
  render();
};
$('#add').onclick = async () => {
  const r = await cp.add();
  note(r?.error ?? '');
  render();
};
window.addEventListener('focus', render);
render();
