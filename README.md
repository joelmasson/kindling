# Kindling 🔥
A Clippy-like campfire for idle coding agents. Ten-day hackathon prototype.

## Run
Requires Node.js 22+ and a graphical desktop. `npm install`, then `npm start`. In another terminal:

```sh
npm run signal -- idle
npm run signal -- working
npm run signal -- offline
```

The placeholder robot appears on idle and disappears on working/offline. Quit with Ctrl+C in the launching terminal. The overlay is fixed near the bottom-right of the primary display; chat anchoring and repositioning are not implemented.

## Agent integration
Use the absolute path to `scripts/signal.mjs` in agent hook commands. For Claude Code, map SessionStart and Stop to `idle`, UserPromptSubmit to `working`, and SessionEnd to `offline`. Example command: `node /absolute/path/to/kindling/scripts/signal.mjs idle`. Merge hooks into existing settings rather than overwriting them. See [Claude hooks](https://code.claude.com/docs/en/hooks), [VS Code hooks](https://code.visualstudio.com/docs/agent-customization/hooks), and [Codex hooks](https://developers.openai.com/codex/hooks). VS Code and Codex mappings and all live hook execution remain to be verified. No automatic settings changes are made.

## Scope
Single session, single display, fixed position, one animation. No prompt or code collection. The loopback HTTP endpoint accepts fixed state names and a custom header; this is not authentication against other local processes. No multi-session coordination, crash recovery, installer or automatic startup yet.

## Test
`npm test` tests the signal adapter against a local mock receiver. Desktop rendering and real agent hooks require manual testing on the target machine.
