type Activity = 'idle' | 'working' | 'offline';

const supportedApps = new Set(['com.microsoft.VSCode', 'com.microsoft.VSCodeInsiders']);

export function createOverlayVisibility(requireSupportedApp: boolean, onChange: (visible: boolean) => void) {
  let activity: Activity = 'offline';
  let supportedAppInForeground = false;
  let visible = false;

  function update() {
    const next = activity === 'idle' && (!requireSupportedApp || supportedAppInForeground);
    if (next !== visible) {
      visible = next;
      onChange(visible);
    }
  }

  return {
    setActivity(next: Activity) {
      activity = next;
      update();
    },
    setForegroundApplication(bundleId: string | null) {
      supportedAppInForeground = bundleId !== null && supportedApps.has(bundleId);
      update();
    },
  };
}
