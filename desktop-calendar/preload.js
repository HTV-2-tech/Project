const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadPlans: () => ipcRenderer.invoke('load-plans'),
  savePlans: (plans) => ipcRenderer.invoke('save-plans', plans),
  minimize: () => ipcRenderer.send('minimize'),
  close: () => ipcRenderer.send('close'),
  toggleLock: (locked) => ipcRenderer.send('toggle-lock', locked),
  setOpacity: (val) => ipcRenderer.send('set-opacity', val),
});
