const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('eqBridge', { status: (o) => ipcRenderer.send('eq-host-status', o) });
