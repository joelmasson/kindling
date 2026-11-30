import { app, BrowserWindow, screen } from 'electron';
import { createServer } from 'node:http';
import { join } from 'node:path';
let win: BrowserWindow;
const port = 47831;
const server = createServer((req, res) => {
  if (req.method !== 'POST' || !['/working','/idle','/offline'].includes(req.url ?? '') || req.headers['x-kindling-event'] !== '1') { res.writeHead(404).end(); return; }
  if (req.url === '/idle') win.showInactive(); else win.hide();
  res.writeHead(204).end();
});
app.whenReady().then(() => {
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({width:160,height:120,x:area.x+area.width-180,y:area.y+area.height-180,transparent:true,frame:false,alwaysOnTop:true,skipTaskbar:true,focusable:false,show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.setIgnoreMouseEvents(true);
  win.loadFile(join(app.getAppPath(),'src','overlay.html'));
  server.on('error', error => { console.error(error); app.quit(); });
  server.listen(port,'127.0.0.1');
});
app.on('before-quit',()=>server.close());
app.on('window-all-closed',()=>app.quit());
