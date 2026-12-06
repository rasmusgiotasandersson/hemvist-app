// The only bridge from the app's pages to the main process.
const { contextBridge, ipcRenderer } = require('electron');
const call = ch => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('cp', {
  list: call('projects:list'),
  scan: call('projects:scan'),
  add: call('projects:add'),
  remove: call('projects:remove'),
  open: call('projects:open'),
  reveal: call('projects:reveal'),
  summary: call('project:summary'),
  workspace: call('project:workspace'),
  deliverable: call('project:deliverable'),
  home: call('app:home'),
  platform: process.platform,
});
