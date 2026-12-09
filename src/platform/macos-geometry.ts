import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { AnchorKind, Rectangle } from '../overlay-position.js';

function rectangle(value: unknown): Rectangle | undefined {
  if (!value || typeof value !== 'object') return;
  const { x, y, width, height } = value as Rectangle;
  if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
    return { x, y, width, height };
  }
}

export function watchEditorAnchor(
  helperPath: string,
  onChange: (anchor?: Rectangle, anchorKind?: AnchorKind, composerTop?: number) => void,
) {
  const helper = spawn(helperPath, ['--geometry', '--watch', '--enable-renderer-ax'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const lines = createInterface({ input: helper.stdout });
  let stopped = false;
  let previousWindow: string | undefined;
  let lastSidebar: Rectangle | undefined;
  let composerBottom: number | undefined;
  let lastComposerTop: number | undefined;
  let lastAgentsComposer: Rectangle | undefined;

  lines.on('line', line => {
    let snapshot;
    try {
      snapshot = JSON.parse(line);
    } catch {
      return;
    }
    const window = rectangle(snapshot?.window);
    // Dialogs and temporary focus changes can leave the probe without editor geometry.
    if (!window) return;
    const sidebar = window && rectangle(snapshot?.sidebar);
    const editor = window && rectangle(snapshot?.editor);
    const workbenchComposer = window && rectangle(snapshot?.workbenchComposer);
    const agentsWindow = snapshot?.agentsWindow === true;
    const windowBounds = window && JSON.stringify([window, agentsWindow]);
    if (windowBounds !== previousWindow || (sidebar && JSON.stringify(sidebar) !== JSON.stringify(lastSidebar))) {
      lastSidebar = sidebar;
      composerBottom = undefined;
      lastComposerTop = undefined;
      if (windowBounds !== previousWindow) lastAgentsComposer = undefined;
    }
    previousWindow = windowBounds;

    if (window && agentsWindow) {
      if (workbenchComposer) lastAgentsComposer = workbenchComposer;
      if (lastAgentsComposer) onChange(lastAgentsComposer, 'agents-composer');
      else onChange(window, 'agents-window');
      return;
    }

    if (sidebar) lastSidebar = sidebar;
    // The editor edge stays put when Codex and VS Code Chat share the same sidebar.
    const divider = editor && editor.x + editor.width;
    if (window && divider !== undefined && window.x + window.width - divider >= 100) {
      onChange({ ...window, x: divider, width: window.x + window.width - divider }, 'right-sidebar');
    } else if (window && lastSidebar && lastSidebar.x + lastSidebar.width / 2 > window.x + window.width / 2) {
      onChange({ ...lastSidebar, y: window.y, height: window.height }, 'right-sidebar');
    } else if (sidebar) {
      const composer = rectangle(snapshot.composer);
      if (composer && composer.y >= sidebar.y && composer.y + composer.height <= sidebar.y + sidebar.height) {
        const bottom = composer.y + composer.height;
        // The docked input grows upward. A shifting bottom can be a scrolled accessibility frame.
        composerBottom ??= bottom;
        if (Math.abs(bottom - composerBottom) <= 8) lastComposerTop = composer.y;
      } else if (snapshot.composer == null && composerBottom === undefined) {
        // Older versions of the native helper reported only the top coordinate.
        const top = snapshot.composerTop;
        if (Number.isFinite(top) && top >= sidebar.y && top < sidebar.y + sidebar.height) {
          lastComposerTop = top;
        }
      }
      onChange(sidebar, 'sidebar', lastComposerTop);
    } else if (workbenchComposer) {
      onChange(workbenchComposer, 'workbench-composer');
    } else if (lastSidebar && lastComposerTop !== undefined) {
      onChange(lastSidebar, 'sidebar', lastComposerTop);
    } else {
      onChange(window, 'window');
    }
  });
  helper.once('error', () => {});
  helper.once('close', () => {
    if (!stopped) onChange();
  });
  return () => {
    stopped = true;
    lines.close();
    helper.kill();
  };
}
