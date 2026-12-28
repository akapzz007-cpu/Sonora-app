const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ovl', {
  onState: (cb) => ipcRenderer.on('overlay-state', (_e, s) => cb(s)),
  onAnim: (cb) => ipcRenderer.on('overlay-anim', (_e, a) => cb(a)),
  cmd: (c) => ipcRenderer.send('overlay-cmd', c)
});
