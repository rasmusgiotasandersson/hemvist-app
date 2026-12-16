// A project's window: the title bar, and the workspace (file tree, overview and editor) for the project.
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import TitleBar from '../TitleBar';
import markup from '../workspace/markup';
import '../app.css';
import '../workspace/workspace.css';
import '../wizard.css';
import Wizard from '../workspace/Wizard';

function Project() {
  const [title, setTitle] = useState('');
  useEffect(() => {
    window.cp.summary().then((p: { title: string } | null) => { if (p) { setTitle(p.title); document.title = p.title; } });
    import('../workspace/workspace');   // wires up the markup below once it is in the page
  }, []);
  return (
    <>
      <TitleBar>
        <button title="All projects" onClick={() => window.cp.home()}>Projects</button>
        <span className="title">{title}</span>
        <span className="spacer" />
      </TitleBar>
      <div id="ws" dangerouslySetInnerHTML={{ __html: markup }} />
      <Wizard />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Project />);
