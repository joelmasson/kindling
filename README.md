# Kindling 🔥
A Clippy-like campfire for idle coding agents. Ten-day hackathon prototype.

## Run
Requires Node.js 22+ and a graphical desktop. Run `npm install`, then `npm start`. Quit with Ctrl+C in the launching terminal. On macOS, the default placement estimates the right sidebar divider. Other platforms use the bottom-right of the display.

On macOS, the overlay appears in Visual Studio Code or VS Code Insiders. Switching apps hides it. Returning to a supported editor restores the current animation if one is active. Kindling hides its Dock icon and shows the overlay without taking keyboard focus.

Kindling uses the macOS system script runner to subscribe to AppKit workspace activation notifications. This requires no Accessibility or Screen Recording permissions. On other platforms, visibility follows agent activity.

## Llama and campfire

The transparent, click-through overlay shows a pixel-art llama beside a campfire. The nine-frame idle GIF plays at approximately 6 frames per second. Kindling unloads the current GIF when the overlay is hidden and starts the current sequence again when the overlay reappears. With reduced motion enabled, it displays a still frame.

The llama walks in and sits by the fire at launch. It puts on glasses when a task starts, reads a book while the agent works, and puts the book away when the agent returns to idle. The typing sequence marks task start and uses no keyboard monitoring. The artwork is stored as transparent animated GIFs that the overlay plays directly.

Click the desktop llama to see a usage status message; click the llama again or the close button to dismiss it. Kindling does not currently have access to GitHub Copilot usage or account-plan details, so it cannot identify whether an account is on Copilot Business or display actual usage.

The 122 × 120 px GIFs are in `assets/llama/`: `startup.gif`, `idle.gif`, `typing.gif`, `working.gif`, and `complete.gif`. The original `source.gif` and the idle sprite strip are in the same directory.

## Public animation demo

Run `npm install` and `npm run build:demo`, then publish the contents of `demo-dist/` to any static web host. No server, Electron, or agent integration is required at runtime, and the demo also works under a subpath. For a local preview, run `python3 -m http.server --directory demo-dist` and open `http://localhost:8000/`.

The GitHub Pages workflow builds and publishes the demo when changes are pushed to `main`.

Visitors can send a message in a mock agent window and watch the animation while a prewritten response is prepared. Clicking the llama shows the desktop app's usage-unavailable message. The demo uses the same animation transitions as the desktop overlay; it does not connect to coding agents or send messages anywhere. Reduced-motion preferences show a still frame.

## Experimental macOS positioning

With Xcode Command Line Tools installed, run `npm run build:macos-geometry`, then restart Kindling with `npm start`. If macOS denies Accessibility access, grant it to the launching terminal or the helper at `dist/kindling-codex-ax` in **System Settings → Privacy & Security → Accessibility**, then restart Kindling. Screen Recording permission is unnecessary.

When the native helper detects a right-docked chat sidebar, the overlay sits just to its left near the bottom of the VS Code window. The placement uses the editor’s right edge and the window bottom, so it stays put when you switch between Codex and VS Code Chat in the same sidebar. For a left-docked sidebar, the overlay follows the chat input as it grows or shrinks. The helper requests VS Code renderer accessibility and checks geometry about every 750 ms. For the left-docked placement, Kindling keeps the last measured input position while the editor stays in place if a reading loses the input or its bottom edge shifts during scrolling. If there is no such measurement, Kindling uses a fixed offset from the bottom of the sidebar. In the dedicated VS Code Agents window, Kindling places the overlay just above the right side of the chat input. It keeps the last input position if a reading loses the input while the window stays in place; without one, it uses the window’s lower-right corner. In the regular editor, when only a recognized workbench chat input is available, the overlay sits above it. When chat geometry is unavailable, Kindling estimates the divider at 76% of the VS Code window width, or of the primary display width if the window bounds are unavailable. The match is based on the Accessibility layout, so another editor webview can match it. The helper reports only rectangles and leaves the existing visibility rules in effect. To disable the experiment, remove the compiled helper and restart Kindling.

## Codex activity
Kindling checks `~/.codex/sessions/` recursively about once a second. It reads each session's existing JSONL records once to establish its state, then reads appended records and discovers new session files automatically. This uses the lifecycle events observed in the Codex VS Code extension on macOS. No Codex hook configuration is needed.

The overlay starts its typing and working sequences on `task_started` and plays the completion sequence once all tracked sessions return to idle. Both `task_complete` and `turn_aborted` end a task. If Codex exits without recording a terminal event, that session can still appear busy. Kindling reads the logs locally and retains only activity and file tracking metadata. It does not store, transmit, or log prompt, code, or conversation content.

## Copilot Chat

In VS Code’s Chat view or Agents window, choose **Copilot** as the session target for this workspace. The repository hook at `.github/hooks/kindling.json` sends idle at session start, working on prompt submission, idle on agent stop, and offline at session end. It assumes the hook runs locally and Node.js is available. On macOS, the hook also searches the usual Homebrew Node locations, which might be missing from a GUI app's PATH. Hook failures are reported if Node or Kindling is unavailable. Start a new Copilot session after changing the hook, and ensure the workspace trusts repository hooks. See the [VS Code Copilot hook setup](https://code.visualstudio.com/docs/agent-customization/hooks).

Kindling tracks one Copilot activity state alongside the Codex watcher. Either can keep the overlay in the working state. With experimental macOS positioning enabled, Kindling can use a recognized VS Code workbench chat input when the Codex sidebar is absent. The hook sends fixed activity states and the helper uses the composer’s geometry.

## Manual signals
The local HTTP signals remain available for testing. Run these in another terminal while Kindling is running:

```sh
npm run signal -- idle
npm run signal -- working
npm run signal -- offline
```

`idle` starts the idle countdown, `working` starts the typing and working sequences, and `offline` hides the overlay. A later Codex lifecycle event can update the activity state again. The loopback endpoint accepts fixed state names and a custom header. Other local processes can also send these signals.

For Claude Code hooks, use the absolute path to `scripts/signal.mjs`. Map SessionStart and Stop to `idle`, UserPromptSubmit to `working`, and SessionEnd to `offline`. Merge the hooks into existing settings. Kindling does not edit agent settings automatically.

## Test
`npm test` builds the app and tests the combined visibility rules, Codex session detection with temporary JSONL files, and manual signals with a local mock receiver. To check live macOS behavior, send `idle` with VS Code in the foreground, switch to another app, and switch back. The llama and campfire should appear, hide, and reappear without taking keyboard focus.

See the [macOS chat panel feasibility notes](docs/chat-panel-feasibility.md) for the standalone Accessibility probe and its test procedure.
