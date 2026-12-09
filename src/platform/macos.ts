import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

// Run one system-provided helper, sleeping in AppKit's run loop between
// activation notifications. Output is limited to the foreground process ID and bundle ID.
const foregroundScript = `
ObjC.import('AppKit');

const workspace = $.NSWorkspace.sharedWorkspace;
function publish(application) {
  const bundleId = application && ObjC.unwrap(application.bundleIdentifier);
  const pid = application ? Number(application.processIdentifier) : 0;
  const line = $(String(pid) + '\\t' + String(bundleId || '') + '\\n');
  $.NSFileHandle.fileHandleWithStandardOutput.writeData(line.dataUsingEncoding($.NSUTF8StringEncoding));
}

ObjC.registerSubclass({
  name: 'KindlingForegroundObserver',
  methods: {
    'applicationActivated:': {
      types: ['void', ['id']],
      implementation: function (notification) {
        publish(notification.userInfo.objectForKey($.NSWorkspaceApplicationKey));
      }
    }
  }
});
const observer = $.KindlingForegroundObserver.alloc.init;
workspace.notificationCenter.addObserverSelectorNameObject(
  observer, 'applicationActivated:', $.NSWorkspaceDidActivateApplicationNotification, workspace
);
publish(workspace.frontmostApplication);
$.NSRunLoop.currentRunLoop.run;
`;

export function watchForegroundApplication(onChange: (bundleId: string | null, pid: number | null) => void) {
  const helper = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', foregroundScript], {
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const lines = createInterface({ input: helper.stdout });
  let stopped = false;
  lines.on('line', line => {
    const match = /^(\d+)\t(.*)$/.exec(line);
    if (!match) {
      console.error('Kindling foreground monitor returned an invalid notification.');
      onChange(null, null);
      return;
    }
    onChange(match[2] || null, Number(match[1]) || null);
  });
  // A spawn error is followed by 'close', which clears the foreground state.
  helper.once('error', () => {});
  helper.once('close', () => {
    if (!stopped) onChange(null, null);
  });

  return () => {
    stopped = true;
    lines.close();
    helper.kill();
  };
}
