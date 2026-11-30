export type Rectangle = { x: number; y: number; width: number; height: number };

export function overlayPosition(
  anchor: Rectangle,
  workArea: Rectangle,
  size: { width: number; height: number },
  anchorKind?: 'sidebar' | 'window',
  composerTop?: number,
) {
  const x = anchor.x + anchor.width - size.width - 20;
  const bottomInset = anchorKind === 'sidebar' ? 120 : 60;
  const bottom = anchorKind === 'sidebar' && composerTop !== undefined
    ? composerTop - 20
    : anchor.y + anchor.height - bottomInset;
  const y = bottom - size.height;
  return {
    x: Math.round(Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - size.width))),
    y: Math.round(Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - size.height))),
  };
}
