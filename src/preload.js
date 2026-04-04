const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (data) => ipcRenderer.invoke('save-data', data),
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (config) => ipcRenderer.invoke('update-config', config),
  exportData: () => ipcRenderer.invoke('export-data'),
  importData: () => ipcRenderer.invoke('import-data'),
  setupComplete: (data) => ipcRenderer.send('setup-complete', data),
  writeUpdateFile: (filename, content) => ipcRenderer.invoke('write-update-file', filename, content),
  getUpdatesPath: () => ipcRenderer.invoke('get-updates-path'),
  loadUpdateFile: (filename) => ipcRenderer.invoke('load-update-file', filename),
});
