type Activity = 'idle' | 'working' | 'offline';
export type Scene = 'startup' | 'idle' | 'typing' | 'working' | 'complete';

const supportedApps = new Set(['com.microsoft.VSCode', 'com.microsoft.VSCodeInsiders', 'com.anthropic.claudecode']);

export function createOverlayVisibility(requireSupportedApp: boolean, onChange: (scene: Scene | null) => void) {
  let activity: Activity = 'offline';
  let supportedAppInForeground = false;
  let scene: Scene | null = null;
  let visibleScene: Scene | null = null;
  let startup = false;
  let startupTimer: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function update() {
    const next = !requireSupportedApp || supportedAppInForeground ? (startup ? 'startup' : scene) : null;
    if (next !== visibleScene) {
      visibleScene = next;
      onChange(next);
    }
  }

  function play(next: Scene | null) {
    scene = next;
    update();
  }

  return {
    start() {
      startup = true;
      update();
      startupTimer = setTimeout(() => {
        startup = false;
        if (scene === null) scene = 'idle';
        update();
      }, 1500);
    },
    setActivity(next: Activity) {
      if (activity === next) return;
      const previous = activity;
      activity = next;
      clearTimeout(timer);

      if (next === 'working') {
        play('typing');
        timer = setTimeout(() => play('working'), 1200);
      } else if (next === 'idle') {
        if (previous === 'working') {
          play('complete');
          timer = setTimeout(() => play('idle'), 1800);
        } else {
          play('idle');
        }
      } else {
        play(null);
      }
    },
    setForegroundApplication(bundleId: string | null, isOwnProcess = false) {
      if (isOwnProcess) return;
      supportedAppInForeground = bundleId !== null && supportedApps.has(bundleId);
      update();
    },
    stop() {
      clearTimeout(startupTimer);
      clearTimeout(timer);
      activity = 'offline';
      scene = null;
      startup = false;
      visibleScene = null;
      onChange(null);
    },
  };
}
