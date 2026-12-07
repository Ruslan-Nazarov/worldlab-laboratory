import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('worldlabDesktop', {
  isElectron: true,
  recoverLibrary: (workspace: unknown) => ipcRenderer.invoke('worldlab:recoverLibrary', workspace),
  restoreBackup: () => ipcRenderer.invoke('worldlab:restoreBackup'),
  saveOnClose: (workspace: unknown) => ipcRenderer.sendSync('worldlab:saveOnClose', workspace),
  loadWorkspace: () => ipcRenderer.invoke('worldlab:loadWorkspace'),
  saveWorkspace: (workspace: unknown) => ipcRenderer.invoke('worldlab:saveWorkspace', workspace),
  exportArchiveDialog: (defaultName: string, bytes: Uint8Array) =>
    ipcRenderer.invoke('worldlab:exportArchiveDialog', defaultName, bytes),
  importArchiveDialog: () => ipcRenderer.invoke('worldlab:importArchiveDialog'),
  authorize: (provider: string, endpoint: string, enable: boolean, requests: number, cost: number) =>
    ipcRenderer.invoke('worldlab:authorize', provider, endpoint, enable, requests, cost),
  storeSecret: (provider: string, endpoint: string, key: string) =>
    ipcRenderer.invoke('worldlab:storeSecret', provider, endpoint, key),
  hasSecret: (provider: string) => ipcRenderer.invoke('worldlab:hasSecret', provider),
  clearSecret: (provider: string) => ipcRenderer.invoke('worldlab:clearSecret', provider),
  callExternalLlm: (req: unknown) => ipcRenderer.invoke('worldlab:callExternalLlm', req),
  getAuditLog: () => ipcRenderer.invoke('worldlab:getAuditLog'),
});
