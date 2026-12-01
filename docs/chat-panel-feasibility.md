# macOS Codex panel positioning

The standalone probe checks the foreground VS Code or VS Code Insiders process. It asks macOS Accessibility for the focused window and its position and size, then samples structural elements in the workbench hierarchy. It uses AppKit and ApplicationServices with no package dependencies and runs independently of Kindling.

## Live findings

VS Code 1.148.0 exposed eight outer window/group elements through depth 6 in the initial snapshot. All had the window rectangle. The expanded probe followed their structural links without hitting its traversal limit. Electron’s `AXManualAccessibility` request returned success, but the immediate snapshot still contained the same eight elements. A subsequent capture with Codex open exposed the workbench web area and two nested web areas. This confirms that Chromium geometry can be exposed. The captures do not isolate whether the opt-in request, subsequent focus or UI changes, or initialization time caused the deeper tree to appear. [Electron macOS Accessibility](https://www.electronjs.org/docs/latest/tutorial/accessibility#macos)

The focused window stayed at `(0, 34, 1710, 983)` throughout the panel comparison. Both nested web areas were reached through `AXVisibleChildren` as well as `AXChildren`.

| State | Rows | Shared rectangle for the two nested web areas |
| --- | ---: | --- |
| Codex open | 430 | `(1219, 102, 485, 877)` |
| After widening with the divider | 445 | `(1097, 102, 607, 877)` |
| After closing the chat with the sidebar still open | 476 | `(1097, 102, 607, 877)` |

The two rectangles tracked the divider without fixed coordinates. None of the compared snapshots exposed a known Codex identifier. The same web-area structure and bounds persisted after closing the chat while the sidebar stayed open. The web-area pair alone cannot establish Codex identity or visibility. Keep window-relative positioning as the fallback unless a Codex-specific signal is verified.

## Run the probe

Build with Xcode Command Line Tools from the repository root.

```sh
swiftc scripts/probe-codex-ax.swift -o /tmp/kindling-codex-ax
/tmp/kindling-codex-ax --watch
```

Grant the terminal running the probe Accessibility access in **System Settings → Privacy & Security → Accessibility**. If macOS identifies the probe executable separately, allow that executable. Relaunch the terminal or probe after granting access. No Screen Recording permission is required. The probe exits if its process lacks Accessibility trust.

Start the watcher, then bring VS Code forward. Use an empty workspace and an empty Codex chat if possible. Open and close Codex, switch to another sidebar view, drag the sidebar divider, move and resize the window, and switch between two editor windows. Also try docking Codex on the opposite side if your VS Code setup allows it. Stop with Ctrl+C. Without `--watch`, the probe takes one snapshot of whichever app is already in the foreground.

The watcher samples every 750 ms and prints a JSON array only when the snapshot changes. Each row includes its role, depth, snapshot-local parent index, the attributes that linked it to that parent, per-attribute child counts, inferred visibility, and bounds where available. Filter on `differsFromWindow` to find smaller or offset elements. Indexes describe relationships within one snapshot and can change between captures. The breadth-first walk follows `AXChildren`, `AXVisibleChildren`, `AXContents`, and `AXSplitters`, including nested web areas. It reports if the depth or element limit was reached.

The probe skips common text and control leaves and the known editor subtree. It does not request titles, labels, values, descriptions, URLs, or text. It prints only allowlisted identifiers. Status messages go to stderr.

For repeatable comparisons, run the following commands individually and switch to VS Code during each delay. Keep the editor window fixed. Open Codex for the first capture, resize it for the second, then hide the sidebar for the third.

```sh
/tmp/kindling-codex-ax --delay 5 > open.json
/tmp/kindling-codex-ax --delay 5 > resized.json
/tmp/kindling-codex-ax --delay 5 > closed.json
diff -u open.json resized.json
diff -u resized.json closed.json
```

Compare the role, parent chain, and rectangle. Whole-tree row counts and index changes alone cannot identify a panel. Repeat with another sidebar view open to check whether the same pattern belongs to the generic webview host.

## Renderer and editor settings

For an outer-only result, repeat a capture with `--enable-renderer-ax`. This experiment explicitly sets Electron’s `AXManualAccessibility` flag on foreground VS Code and waits briefly before capturing. The request can affect that VS Code process until it restarts. A successful AX return code only confirms that the request was accepted. Capture once with your usual setting and once with `editor.accessibilitySupport` set to `on`, keeping the same panel and window state. VS Code documents that this setting controls screen reader mode. Whether it changes the native renderer hierarchy should be measured separately from the manual renderer flag. [Electron macOS Accessibility](https://www.electronjs.org/docs/latest/tutorial/accessibility#macos) · [VS Code Accessibility](https://code.visualstudio.com/docs/configure/accessibility/accessibility)

The live settings toggle was skipped, so the effect of `editor.accessibilitySupport` on this hierarchy remains unverified.

## What to verify

| Capability | Evidence to look for |
| --- | --- |
| Active editor window | An `AXWindow` appears when VS Code is frontmost and follows the focused window when switching between editor windows. |
| Editor window geometry | The window's `x`, `y`, `width`, and `height` follow the editor window. |
| Codex panel identity | A known Codex identifier appears on a structural node when the panel opens and stays associated with Codex after moving or reopening it. |
| Panel geometry | That same node's rectangle matches the panel and follows its divider. A generic web area or auxiliary sidebar alone does not identify Codex. |
| Panel visibility | The identified node disappears or becomes hidden when Codex closes or another view replaces it, and returns when reopened. `in-window` means geometric intersection, which does not establish that the element is selected, drawn, or unobscured. |
| Movement and resize | Window and panel rectangle changes appear in successive snapshots. This establishes sampled detection, not native notification support or continuous drag tracking. |

The installed Codex extension (26.1120.50957) declares `codexViewContainer`, `codexSecondaryViewContainer`, `chatgpt.sidebarView`, and `chatgpt.sidebarSecondaryView` in its manifest. The probe matches those exact IDs against `AXIdentifier` and `AXDOMIdentifier`. Manifest IDs may never reach Chromium's macOS Accessibility tree. A missing match is inconclusive because the ID may be absent, the tree may be incomplete, or the bounded walk may skip the node.

## Positioning options

The separate `--agents-window` diagnostic distinguishes VS Code’s dedicated Agents window from the editor. Run `/tmp/kindling-codex-ax --agents-window --watch` and switch between the two VS Code windows. It looks for the dedicated workbench document or known window controls such as **New Session** and **Automations**. It prints only the classification and fixed marker names. It does not request input values or inspect labels inside nested chat webviews. The geometry watcher uses the same classification to select the Agents window placement. [VS Code Agents window](https://code.visualstudio.com/docs/agents/run/agents-window)

To inspect the Codex message input separately from the sidebar, run the compiled probe with `--composer --watch`. It emits only the sidebar rectangle and the roles and rectangles of text inputs inside it. It never requests text values or input identifiers. The ordinary composer was exposed as an `AXTextArea` at `(1124, 878, 560, 40)` in the test window. More than one text area can be present when other UI is open, so selecting a composer for overlay placement needs an ambiguity check.

The experimental runtime uses the same probe in `--geometry --watch` mode. It picks a single matching pair of nested web areas with identical bounds near a window edge. If the pair is absent or multiple distinct rectangles match, it uses the focused editor window. See the README for how to build and enable the helper.

If the live test confirms a stable, visible Codex container with accurate bounds, retain the existing idle and foreground checks and add the panel rectangle as a positioning input. Anchor the existing overlay near the lower-right of that rectangle and clamp it to the display work area. Re-evaluate on focused-window and geometry changes. Prefer window-level AX notifications where supported and sample the panel geometry while the supported editor is foregrounded if panel notifications are missing. Verify coordinates on multiple displays before enabling the anchor. [Apple AX notifications](https://developer.apple.com/documentation/applicationservices/carbon_accessibility/notifications?language=objc)

If the panel has no dependable identifier, visibility signal, or bounds, use the focused editor window rectangle instead. Anchor near its lower-right corner using the current overlay dimensions and offsets. This fallback provides window-relative positioning without making assumptions about which sidebar is open. Keep Kindling's current fixed placement when trusted window geometry is unavailable. [Apple AXUIElement API](https://developer.apple.com/documentation/applicationservices/axuielement_h?changes=_5)
