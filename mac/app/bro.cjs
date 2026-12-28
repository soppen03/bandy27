// Det eneste spillet får fra appen. Finnes window.bandyApp, vises AVSLUTT i hovedmenyen.
// klar: spillet er oppe (da vet appen at versjonen virker). info: { nr, oppdatert, nyApp, nett }
// Endres noe her som spillet trenger, må «motor» i app/package.json økes med én.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bandyApp', {
  avslutt: () => ipcRenderer.send('avslutt'),
  klar: () => ipcRenderer.send('klar'),
  info: () => ipcRenderer.invoke('info'),
});
