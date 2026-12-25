const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('solsticeDesktop', {
  isDesktop: true,
  platform: process.platform,
});
