// The workspace's static markup; workspace.ts wires it up.
export default `<div id="side">
  <nav id="nav" aria-label="Views">
    <button id="jumpbtn" title="Jump to a view, file or work item (⌘K)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg><span>Jump to…</span><kbd>⌘K</kbd></button>
    <div id="home" class="row nv" data-view="overview" title="The project's overview (⌘1)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M2.5 7 8 2.5 13.5 7v6.5h-3.5v-4h-4v4H2.5z"/></svg><span class="nm">Overview</span><kbd>⌘1</kbd></div>
    <div class="row nv" data-view="work" title="The work: PLAN.md as a board, each item with its own page (⌘2)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><rect x="2" y="2.5" width="3.5" height="11" rx="1"/><rect x="6.25" y="2.5" width="3.5" height="7" rx="1"/><rect x="10.5" y="2.5" width="3.5" height="9" rx="1"/></svg><span class="nm">Work</span><span class="ct" id="nv-work-ct"></span><kbd>⌘2</kbd></div>
    <div class="row nv" data-view="decisions" title="The decision log, from DECISIONS.md (⌘3)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M8 2.5v11M4 13.5h8M3 5.5h10M3 5.5 1.5 9.5h3zM13 5.5l-1.5 4h3z"/></svg><span class="nm">Decisions</span><kbd>⌘3</kbd></div>
    <div class="row nv" data-view="chat" title="Conversations with agents (⌘4, or ⌘J to open and close)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg><span class="nm">Conversations</span><span class="ct" id="nv-chat-ct"></span><kbd>⌘4</kbd></div>
    <div class="row nv" data-view="deliverables" title="Deliverables and reports, from deliverables.toml (⌘5)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M2.5 5 8 2.5 13.5 5v6L8 13.5 2.5 11z"/><path d="M2.5 5 8 7.5 13.5 5M8 7.5v6"/></svg><span class="nm">Deliverables</span><kbd>⌘5</kbd></div>
  </nav>
  <div id="fileshead"><button id="filestoggle" aria-expanded="true" title="Show or hide the files">▾ Files</button></div>
  <div id="files">
  <div id="bar">
    <button class="primary" id="note">+ Note</button>
    <button id="newfile" title="New file at a path">File</button>
    <button id="newdir" title="New folder">Folder</button>
  </div>
  <div id="tree"></div>
  </div>
</div>
<div id="main">
  <div id="head">
    <div class="grow"><button id="back" title="Back (⌘[)" aria-label="Back" disabled>←</button><button id="fwd" title="Forward (⌘])" aria-label="Forward" disabled>→</button><span id="path"></span><button id="rename" hidden>Rename</button><button id="delete" hidden title="Delete this file">Delete</button></div>
    <span id="status"></span>
    <span id="editing" hidden>Editing</span><button id="edit" hidden title="Start editing (or double-click the text)">✎ Edit</button><button id="revert" hidden>Revert</button><button id="cancel" hidden title="Undo everything since you pressed Edit, and stop editing">Cancel</button><button id="done" hidden title="Stop editing and keep your changes (Esc)">Done</button>
    <button id="viewbtn" title="How documents are shown: text size, alignment, width" aria-label="View settings" aria-expanded="false">Aa</button>
    <div class="seg" id="theme" role="group" aria-label="Colour theme"><button id="t-light" title="Light mode">☀ Light</button><button id="t-dark" title="Dark mode">☾ Dark</button></div>
    <div class="seg" id="views" hidden><button id="v-rich" title="Rendered view">Rich</button><button id="v-plain" title="The markdown itself">Text</button></div>
  </div>
  <div id="view" hidden role="dialog" aria-label="View settings">
    <div class="lab">Text size</div>
    <div class="row2"><button id="sz-minus" title="Smaller">A−</button><input id="sz" type="range" min="70" max="200" step="1" aria-label="Text size"><button id="sz-plus" title="Larger">A+</button><button id="sz-val" title="Reset to 100%">100%</button></div>
    <div class="lab">Alignment</div>
    <div class="seg" id="al"></div>
    <div class="lab">Page width</div>
    <div class="row2"><span id="pw"></span><button id="pw-reset">Reset</button></div>
    <div class="lab">Code</div>
    <label class="chk"><input type="checkbox" id="wrap"> Wrap long lines</label>
    <div class="lab">Notes</div>
    <label class="chk"><input type="checkbox" id="autocommit"> Commit notes to git as I edit them</label>
    <div class="hint">These change how documents look in this browser, never the files. Drag a page edge to resize it; pinch or Ctrl-scroll over a document to zoom the text.</div>
  </div>
  <div id="tools" hidden></div>
  <div id="conflict" hidden><span id="ctext">This file changed on disk while you were editing it.</span><button id="use-disk">Use the disk version</button><button id="keep-mine">Overwrite with mine</button></div>
  <div id="empty" hidden>Select a file, or start a note.</div>
  <div id="overview" hidden><div class="dash" id="dash"></div><div class="rlabel" id="rlabel" hidden></div><div id="ov-readme"></div></div>
  <details id="front" hidden><summary>Front matter</summary><pre></pre></details>
  <div id="editor" hidden></div>
  <div id="codewrap" hidden><pre id="codehl" aria-hidden="true"><code></code></pre><textarea id="plain" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea></div>
  <div class="handle" id="hl" title="Drag to resize the page; double-click to reset" hidden></div><div class="handle" id="hr" title="Drag to resize the page; double-click to reset" hidden></div><div id="wlabel" hidden></div>
</div>
<div id="convos" hidden></div>
<div id="fdialog" hidden><div id="fbox" role="dialog" aria-modal="true" aria-labelledby="ftitle">
  <div id="ftitle"></div><p id="fbody"></p>
  <div id="fchoose"><button id="f-edit">Edit the formula</button><button id="f-off">Turn off the formula</button><button id="f-cancel">Cancel</button></div>
  <div id="fform" hidden><input id="finput" autocomplete="off" spellcheck="false" aria-label="Formula"><div id="ferr"></div><div id="fchoose2"><button id="f-save">Save formula</button><button id="f-cancel2">Cancel</button></div></div>
</div></div>
<div id="ddialog" hidden><div id="dbox" role="alertdialog" aria-modal="true" aria-labelledby="dtitle">
  <div id="dtitle"></div><div id="dbody"></div><div id="derr"></div>
  <div id="dbtns"><button id="d-cancel">Cancel</button><button id="d-delete" class="danger">Delete</button></div>
</div></div>
<div id="ctxmenu" hidden role="menu"><button id="ctx-delete" role="menuitem">Delete…</button></div>
<div id="jump" hidden><div id="jumpbox" role="dialog" aria-modal="true" aria-label="Jump to"><input id="jumpq" placeholder="Jump to a view, file or plan item…" autocomplete="off" spellcheck="false"><div id="jumpl" role="listbox"></div></div></div>
<div id="pick" hidden><div id="pickbox"><input id="pickq" placeholder="Link to a document…" autocomplete="off"><div id="pickl"></div></div></div>`;
