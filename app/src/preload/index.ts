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
  open: call('projects:open'),
  reveal: call('projects:reveal'),
  home: call('app:home'),
  settings: call('person:settings'),
  setEager: call('person:eager'),
  revealSettings: call('person:reveal'),
  summary: call('project:summary'),
  images: call('project:images'),
  api: call('project:api'),
  deliverable: call('project:deliverable'),
  kit: call('project:kit'),
  kitUpdate: call('project:kit-update'),
  platform: process.platform,
};
contextBridge.exposeInMainWorld('cp', api);
export type Cp = typeof api;
