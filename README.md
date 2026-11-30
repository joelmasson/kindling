# Kindling 🔥
A Clippy-like campfire for idle coding agents. Ten-day hackathon prototype.

## Run
Requires Node.js 22+ and a graphical desktop. Run `npm install`, then `npm start`. Quit with Ctrl+C in the launching terminal. By default the overlay sits near the bottom-right of the primary display.

On macOS, the overlay appears only when the agent is idle and Visual Studio Code or VS Code Insiders is in the foreground. Switching apps hides it. Returning to a supported editor restores it if the agent is still idle. Kindling hides its Dock icon and shows the overlay without taking keyboard focus.

Kindling uses the macOS system script runner to subscribe to AppKit workspace activation notifications. This requires no Accessibility or Screen Recording permissions. On other platforms, visibility follows agent activity.

## Experimental macOS positioning

With Xcode Command Line Tools installed, run `npm run build:macos-geometry`, then restart Kindling with `npm start`. If macOS denies Accessibility access, grant it to the launching terminal or the helper at `dist/kindling-codex-ax` in **System Settings → Privacy & Security → Accessibility**, then restart Kindling. Screen Recording permission is unnecessary.

When the native helper finds one matching sidebar webview and one likely composer, the overlay follows the top edge of the input as it grows and shrinks. The helper checks geometry about every 750 ms. If the composer is missing or ambiguous, the overlay uses the fixed sidebar offset. It falls back to the focused VS Code window, then to the primary display if window geometry is unavailable. The match is based on the Accessibility layout, so another editor webview can match it. The helper reports only rectangles and leaves the existing visibility rules in effect. To disable the experiment, remove the compiled helper and restart Kindling.

## Codex activity
Kindling checks `~/.codex/sessions/` recursively about once a second. It reads each session's existing JSONL records once to establish its state, then reads appended records and discovers new session files automatically. This uses the lifecycle events observed in the Codex VS Code extension on macOS. No Codex hook configuration is needed.

The robot hides on `task_started` and can appear once all tracked sessions have finished. Both `task_complete` and `turn_aborted` end a task. If Codex exits without recording a terminal event, that session can still appear busy. Kindling reads the logs locally and retains only activity and file tracking metadata. It does not store, transmit, or log prompt, code, or conversation content.

## Copilot Chat

In VS Code’s Chat view or Agents window, choose **Copilot** as the session target for this workspace. The repository hook at `.github/hooks/kindling.json` sends working and idle signals on prompt submission and agent stop, and clears the Copilot state on session end. It assumes the hook runs locally, Node.js is available, and the script path points at your Kindling checkout. The workspace must trust repository hooks. See the [VS Code Copilot hook setup](https://code.visualstudio.com/docs/agent-customization/hooks).

Kindling tracks one Copilot activity state alongside the Codex watcher. Either can keep the overlay hidden while working. With experimental macOS positioning enabled, Kindling can use a recognized VS Code workbench chat input when the Codex sidebar is absent. The hook sends fixed activity states and the helper uses the composer’s geometry.

## Manual signals
The local HTTP signals remain available for testing. Run these in another terminal while Kindling is running:

```sh
npm run signal -- idle
npm run signal -- working
npm run signal -- offline
```

`idle` makes the robot eligible to appear under the same foreground rule. `working` and `offline` hide it. A later Codex lifecycle event can update the activity state again. The loopback endpoint accepts fixed state names and a custom header. Other local processes can also send these signals.

For Claude Code hooks, use the absolute path to `scripts/signal.mjs`. Map SessionStart and Stop to `idle`, UserPromptSubmit to `working`, and SessionEnd to `offline`. Merge the hooks into existing settings. Kindling does not edit agent settings automatically.

## Test
`npm test` builds the app and tests the combined visibility rules, Codex session detection with temporary JSONL files, and manual signals with a local mock receiver. To check live macOS behavior, send `idle` with VS Code in the foreground, switch to another app, and switch back. The robot should appear, hide, and reappear without taking keyboard focus.

See the [macOS chat panel feasibility notes](docs/chat-panel-feasibility.md) for the standalone Accessibility probe and its test procedure.
