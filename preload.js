const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadGoalsData: () => ipcRenderer.invoke('load-goals-data'),
  saveGoalsData: (data) => ipcRenderer.invoke('save-goals-data', data),
  exportData: (data) => ipcRenderer.invoke('export-data', data),
  importData: () => ipcRenderer.invoke('import-data'),
  showNotification: (options) => ipcRenderer.invoke('show-goal-notification', options)
});
