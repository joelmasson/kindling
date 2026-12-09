import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { watchCodexActivity } from './adapters/codex.js';
import { watchForegroundApplication } from './platform/macos.js';
import { watchEditorAnchor } from './platform/macos-geometry.js';
import { overlayPosition, overlayWindowBounds, type AnchorKind, type Rectangle } from './overlay-position.js';
import { createOverlayVisibility, type Scene } from './visibility.js';
let win: BrowserWindow;
let stopWatching: (() => void) | undefined;
let stopForegroundMonitor: (() => void) | undefined;
let stopEditorAnchor: (() => void) | undefined;
const isMac = process.platform === 'darwin';
const overlaySize = { width: 160, height: 120 };
const usagePanelHeight = 160;
let scene: Scene | null = null;
let overlayLoaded = false;
let usageOpen = false;
let anchor: Rectangle | undefined;
let workArea: Rectangle | undefined;
let anchorKind: AnchorKind | undefined;
let composerTop: number | undefined;

function updateOverlayPosition() {
  if (!anchor || !workArea || !win || win.isDestroyed()) return;
  const position = overlayPosition(anchor, workArea, overlaySize, anchorKind, composerTop);
  const bounds = overlayWindowBounds(position, workArea, overlaySize, usagePanelHeight);
  const currentBounds = win.getBounds();
  if (bounds.x !== currentBounds.x || bounds.y !== currentBounds.y
      || bounds.width !== currentBounds.width || bounds.height !== currentBounds.height) {
    win.setBounds(bounds);
  }
}

function setMouseInteractive(interactive: boolean) {
  if (!win || win.isDestroyed()) return;
  win.setIgnoreMouseEvents(!interactive, { forward: true });
}

function setUsageOpen(open: boolean) {
  usageOpen = open && scene !== null;
  if (!win || win.isDestroyed()) return;
  setMouseInteractive(usageOpen);
}

function renderScene() {
  if (!overlayLoaded || win.isDestroyed()) return;
  win.webContents.send('kindling:scene', scene);
  if (scene) {
    if (!win.isVisible()) win.showInactive();
  } else {
    setUsageOpen(false);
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
ipcMain.on('kindling:interactive', (_event, interactive: unknown) => {
  if (typeof interactive === 'boolean') setMouseInteractive(interactive);
});
ipcMain.on('kindling:usage-open', (_event, open: unknown) => {
  if (typeof open === 'boolean') setUsageOpen(open);
});
app.whenReady().then(() => {
  if (isMac) app.dock?.hide();
  const area = screen.getPrimaryDisplay().workArea;
  workArea = area;
  anchor = workArea;
  anchorKind = isMac ? 'window' : undefined;
  win = new BrowserWindow({...overlaySize,...overlayPosition(area,area,overlaySize,isMac ? 'window' : undefined),transparent:true,frame:false,alwaysOnTop:true,skipTaskbar:true,focusable:false,show:false,paintWhenInitiallyHidden:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:join(app.getAppPath(),'src','overlay-preload.cjs')}});
  updateOverlayPosition();
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.once('did-finish-load', () => {
    overlayLoaded = true;
    visibility.start();
    renderScene();
  });
  win.loadFile(join(app.getAppPath(),'src','overlay.html'));
  server.on('error', error => { console.error(error); app.quit(); });
  server.listen(port,'127.0.0.1');
  if (isMac) {
    stopForegroundMonitor = watchForegroundApplication((bundleId, pid) => {
      visibility.setForegroundApplication(bundleId, pid === process.pid);
    });
    stopEditorAnchor = watchEditorAnchor(join(app.getAppPath(), 'dist', 'kindling-codex-ax'), (nextAnchor, nextAnchorKind, nextComposerTop) => {
      if (win.isDestroyed()) return;
      anchor = nextAnchor ?? screen.getPrimaryDisplay().workArea;
      workArea = screen.getDisplayMatching(anchor).workArea;
      anchorKind = nextAnchorKind ?? 'window';
      composerTop = nextComposerTop;
      updateOverlayPosition();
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
