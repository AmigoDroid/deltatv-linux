const { contextBridge, ipcRenderer } = require('electron');
// Erros viram objeto simples { message, status }: um Error que atravessa a ponte perde o "status" (403, 401, 410...).
const call = async (name, ...args) => {
  const r = await ipcRenderer.invoke(name, ...args);
  if (r && r.error) throw { message: String(r.error), status: Number.isFinite(r.status) ? r.status : -1 };
  return r ? r.ok : undefined;
};
const on = (channel, fn) => { const h = (_e, p) => fn(p); ipcRenderer.on(channel, h); return () => ipcRenderer.removeListener(channel, h); };
contextBridge.exposeInMainWorld('delta', { call, on });
