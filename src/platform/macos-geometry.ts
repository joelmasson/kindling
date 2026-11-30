import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Rectangle } from '../overlay-position.js';

function rectangle(value: unknown): Rectangle | undefined {
  if (!value || typeof value !== 'object') return;
  const { x, y, width, height } = value as Rectangle;
  if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
    return { x, y, width, height };
  }
}

export function watchEditorAnchor(
  helperPath: string,
  onChange: (anchor?: Rectangle, anchorKind?: 'sidebar' | 'window', composerTop?: number) => void,
) {
  const helper = spawn(helperPath, ['--geometry', '--watch'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const lines = createInterface({ input: helper.stdout });
  let stopped = false;

  lines.on('line', line => {
    let snapshot;
    try {
      snapshot = JSON.parse(line);
    } catch {
      return;
    }
    const window = rectangle(snapshot?.window);
    const sidebar = window && rectangle(snapshot?.sidebar);
    const workbenchComposer = window && rectangle(snapshot?.workbenchComposer);
    const composerTop = snapshot?.composerTop;
    if (sidebar) onChange(sidebar, 'sidebar', Number.isFinite(composerTop) ? composerTop : undefined);
    else if (workbenchComposer) onChange(workbenchComposer, 'sidebar', workbenchComposer.y);
    else onChange(window, 'window');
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
