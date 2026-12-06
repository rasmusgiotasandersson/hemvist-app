// A project's window: the workspace, served by the app. Its start page is the project's overview.
if (cp.platform === 'darwin') document.documentElement.classList.add('mac');
const $ = s => document.querySelector(s);
$('#home').onclick = () => cp.home();

cp.summary().then(p => { document.title = p.title; $('#title').textContent = p.title; });
cp.workspace().then(url => {
  const f = document.createElement('iframe');
  f.src = url;
  $('#workspace').replaceChildren(f);
}, e => { $('#status').textContent = `The workspace did not start.\n\n${e.message}`; });
