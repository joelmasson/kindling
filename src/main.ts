import { app, BrowserWindow, screen } from 'electron';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { watchCodexActivity } from './adapters/codex.js';
import { watchForegroundApplication } from './platform/macos.js';
import { watchEditorAnchor } from './platform/macos-geometry.js';
import { overlayPosition } from './overlay-position.js';
import { createOverlayVisibility, type Scene } from './visibility.js';
let win: BrowserWindow;
let stopWatching: (() => void) | undefined;
let stopForegroundMonitor: (() => void) | undefined;
let stopEditorAnchor: (() => void) | undefined;
const isMac = process.platform === 'darwin';
const overlaySize = { width: 160, height: 120 };
let scene: Scene | null = null;
let overlayLoaded = false;

function renderScene() {
  if (!overlayLoaded || win.isDestroyed()) return;
  win.webContents.send('kindling:scene', scene);
  if (scene) {
    if (!win.isVisible()) win.showInactive();
  } else {
    win.hide();
  }
}

const visibility = createOverlayVisibility(isMac, next => {
  scene = next;
  renderScene();
});
const port = 47831;
type Activity = Parameters<typeof visibility.setActivity>[0];
let codexActivity: Activity = 'offline';
let copilotActivity: Activity = 'offline';

function updateAgentActivity() {
  const states = [codexActivity, copilotActivity];
  visibility.setActivity(states.includes('working') ? 'working' : states.includes('idle') ? 'idle' : 'offline');
}

const server = createServer((req, res) => {
  const activity = req.url?.slice(1);
  if (req.method !== 'POST' || !req.url?.startsWith('/') || req.headers['x-kindling-event'] !== '1'
      || (activity !== 'idle' && activity !== 'working' && activity !== 'offline')) {
    res.writeHead(404).end();
    return;
  }
  if (req.headers['x-kindling-source'] === 'copilot') {
    copilotActivity = activity;
    updateAgentActivity();
  } else {
    visibility.setActivity(activity);
  }
  res.writeHead(204).end();
});
app.whenReady().then(() => {
  if (isMac) app.dock?.hide();
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({...overlaySize,...overlayPosition(area,area,overlaySize,isMac ? 'window' : undefined),transparent:true,frame:false,alwaysOnTop:true,skipTaskbar:true,focusable:false,show:false,paintWhenInitiallyHidden:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:join(app.getAppPath(),'src','overlay-preload.cjs')}});
  win.setIgnoreMouseEvents(true);
  win.webContents.once('did-finish-load', () => {
    overlayLoaded = true;
    visibility.start();
    renderScene();
  });
  win.loadFile(join(app.getAppPath(),'src','overlay.html'));
  server.on('error', error => { console.error(error); app.quit(); });
  server.listen(port,'127.0.0.1');
  if (isMac) {
    stopForegroundMonitor = watchForegroundApplication(visibility.setForegroundApplication);
    stopEditorAnchor = watchEditorAnchor(join(app.getAppPath(), 'dist', 'kindling-codex-ax'), (anchor, anchorKind, composerTop) => {
      if (win.isDestroyed()) return;
      const workArea = (anchor ? screen.getDisplayMatching(anchor) : screen.getPrimaryDisplay()).workArea;
      const { x, y } = overlayPosition(anchor ?? workArea, workArea, overlaySize, anchorKind ?? 'window', composerTop);
      const [currentX, currentY] = win.getPosition();
      if (x !== currentX || y !== currentY) win.setPosition(x, y);
    });
  }
  stopWatching = watchCodexActivity(activity => {
    codexActivity = activity;
    updateAgentActivity();
  });
});
app.on('before-quit',()=>{
  visibility.stop();
  stopEditorAnchor?.();
  stopForegroundMonitor?.();
  stopWatching?.();
  server.close();
});
app.on('window-all-closed',()=>app.quit());
