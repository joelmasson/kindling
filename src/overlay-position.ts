export type Rectangle = { x: number; y: number; width: number; height: number };

export type AnchorKind = 'sidebar' | 'right-sidebar' | 'workbench-composer' | 'agents-window' | 'window';

export function overlayPosition(
  anchor: Rectangle,
  workArea: Rectangle,
  size: { width: number; height: number },
  anchorKind?: AnchorKind,
  composerTop?: number,
) {
  let x = anchor.x + anchor.width - size.width - 20;
  let y = anchor.y + anchor.height - size.height - 60;
  if (anchorKind === 'right-sidebar' || anchorKind === 'window') {
    // Estimate the divider from the observed layout when VS Code only reports its window.
    const dividerX = anchorKind === 'right-sidebar' ? anchor.x : anchor.x + anchor.width * 0.76;
    x = dividerX - size.width - 8;
    y = anchor.y + anchor.height - size.height - 20;
  } else if (anchorKind === 'sidebar') {
    const bottom = composerTop === undefined ? anchor.y + anchor.height - 120 : composerTop - 20;
    y = bottom - size.height;
  } else if (anchorKind === 'workbench-composer') {
    y = anchor.y - size.height - 20;
  }
  return {
    x: Math.round(Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - size.width))),
    y: Math.round(Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - size.height))),
  };
}
