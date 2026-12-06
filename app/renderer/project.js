// A project's window: the workspace, served by the app. Its start page is the project's overview.
if (cp.platform === 'darwin') document.documentElement.classList.add('mac');
const $ = s => document.querySelector(s);
$('#home').onclick = () => cp.home();

cp.summary().then(p => { document.title = p.title; $('#title').textContent = p.title; });
cp.workspace().then(url => {
  const f = document.createElement('iframe');
  f.src = url;
  $('#workspace').replaceChildren(f);
  // The workspace asks the app to open a deliverable; only messages from this workspace count.
  window.addEventListener('message', e => {
    if (e.origin !== new URL(url).origin || e.source !== f.contentWindow) return;
    if (e.data?.soredia === 'open-deliverable' && Number.isInteger(e.data.index)) cp.deliverable(e.data.index);
  });
}, e => { $('#status').textContent = `The workspace did not start.\n\n${e.message}`; });
