// Bridge for the local setup and offline screens only. Remote pages get nothing extra.
const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('oc', {
    get: () => ipcRenderer.invoke('oc:get'),
    test: (url) => ipcRenderer.invoke('oc:test', url),
    connect: (url) => ipcRenderer.invoke('oc:connect', url),
    retry: () => ipcRenderer.invoke('oc:retry'),
    website: () => ipcRenderer.invoke('oc:website'),
  });
}
