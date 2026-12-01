const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kindling', {
  onScene(callback) {
    ipcRenderer.on('kindling:scene', (_event, scene) => callback(scene));
  },
});
