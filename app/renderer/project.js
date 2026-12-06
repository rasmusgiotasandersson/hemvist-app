// A project's window: its overview built from git, and its workspace served by the app.
if (cp.platform === 'darwin') document.documentElement.classList.add('mac');
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = t => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

function show(tab) {
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === tab);
  for (const p of document.querySelectorAll('.pane')) p.hidden = p.id !== tab;
  localStorage.setItem('tab', tab);
}
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => show(b.dataset.tab);
$('#home').onclick = () => cp.home();

async function overview() {
  const p = await cp.summary();
  document.title = p.title;
  $('#title').textContent = p.title;
  const tiles = [
    [p.commits ?? '—', 'commits'],
    [p.recent ?? '—', 'in the last 30 days'],
    [p.commits ? Math.round(p.agentCommits / p.commits * 100) + '%' : '—', 'commits with an agent'],
    [p.changed ?? '—', 'uncommitted files'],
  ];
  $('#overview').innerHTML = `<div class="wrap">
    <h1>${esc(p.title)}</h1>
    <div class="path">${esc(p.dir)}</div>
    <div class="tiles">${tiles.map(([n, l]) => `<div class="tile"><div class="n">${esc(n)}</div><div class="l">${l}</div></div>`).join('')}</div>
    ${p.weeks ? `<section><h2>Commits per week</h2>
      <div class="bars">${p.weeks.map((n, i) => `<div class="${n ? '' : 'zero'}" style="height:${n ? Math.max(4, n / Math.max(...p.weeks) * 100) : 2}%" title="${n} commits, ${11 - i} weeks ago"></div>`).join('')}</div>
      <div class="axis"><span>12 weeks ago</span><span>this week</span></div></section>` : ''}
    <section><h2>History</h2>
      ${p.last ? `<div>Last commit ${fmt(p.last.t)}: ${esc(p.last.subject)}</div><div class="muted">Started ${fmt(p.first)}</div>` : '<div class="muted">No commits yet.</div>'}
      <div class="muted">${p.origin ? `Remote: ${esc(p.origin)}` : 'No remote yet.'}</div>
      <div class="muted">${p.pin ? `Template ${esc(p.pin.commit?.slice(0, 7) ?? '?')} from ${esc(p.pin.url ?? '?')}` : 'No template pin (.template-source).'}</div>
    </section>
    <section><h2>Deliverables</h2><div class="muted">Apps, boards and documents the project produces will be listed here, from the project's deliverables manifest.</div></section>
  </div>`;
}

async function workspace() {
  try {
    const url = await cp.workspace();
    const f = document.createElement('iframe');
    f.src = url;
    $('#workspace').replaceChildren(f);
  } catch (e) {
    $('#status').textContent = `The workspace did not start.\n\n${e.message}`;
  }
}

show(localStorage.getItem('tab') || 'workspace');
overview();
workspace();
