// The only bridge from the app's pages to the main process.
import { contextBridge, ipcRenderer } from 'electron';

const call = (ch: string) => (...a: unknown[]) => ipcRenderer.invoke(ch, ...a);
const api = {
  list: call('projects:list'),
  scan: call('projects:scan'),
  add: call('projects:add'),
  remove: call('projects:remove'),
  createDefaults: call('create:defaults'),
  pickFolder: call('create:pick'),
  create: call('create:project'),
  createCheck: call('create:check') as () => Promise<{ git: boolean; uv: boolean; agent: boolean }>,
  setup: {
    state: call('setup:state') as () => Promise<{ dir: string; title: string; fresh: boolean } | null>,
    tourNeeded: call('setup:tour-needed') as () => Promise<boolean>,
    toured: call('setup:toured'),
  },
  open: call('projects:open'),
  reveal: call('projects:reveal'),
  home: call('app:home'),
  settings: call('person:settings'),
  setEager: call('person:eager'),
  setAuto: call('person:auto'),
  revealSettings: call('person:reveal'),
  summary: call('project:summary'),
  images: call('project:images'),
  api: call('project:api'),
  deliverable: call('project:deliverable'),
  running: call('project:running') as () => Promise<number[]>,
  stopDeliverable: call('project:deliverable-stop'),
  kit: call('project:kit'),
  kitUpdate: call('project:kit-update'),
  chat: {
    state: call('chat:state'),
    newConversation: call('chat:new'),
    setModel: call('chat:model'),
    open: call('chat:open'),
    send: call('chat:send'),
    stop: call('chat:stop'),
    answer: call('chat:answer'),
    startItem: call('chat:start-item'),
    startInterview: call('chat:start-interview'),
    openItem: call('chat:open-item'),
    planEdited: call('chat:plan-edited'),
    continueInClaude: call('chat:continue-in-claude'),
    toPhone: call('chat:to-phone'),
    fromPhone: call('chat:from-phone'),
    onState: (f: (s: unknown) => void) => { const h = (_: unknown, s: unknown) => f(s); ipcRenderer.on('chat:state', h); return () => { ipcRenderer.removeListener('chat:state', h); }; },
  },
  platform: process.platform,
};
contextBridge.exposeInMainWorld('cp', api);
export type Cp = typeof api;
