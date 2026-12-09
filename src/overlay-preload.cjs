const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kindling', {
  onScene(callback) {
    ipcRenderer.on('kindling:scene', (_event, scene) => callback(scene));
  },
  setInteractive(interactive) {
    ipcRenderer.send('kindling:interactive', interactive);
  },
  setUsageOpen(open) {
    ipcRenderer.send('kindling:usage-open', open);
  },
});
