# Bloxels Mod — Visual Controls

A local Chrome/Edge extension that adds a small control panel on `https://app.bloxels.ru`.

## Install
1. Download the repository ZIP from GitHub and extract it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable **Developer mode**.
4. Choose **Load unpacked** and select the `bloxels-mod` folder (not the repository root).

## Current controls
- Original / Midnight / Contrast / Soft visual modes.
- UI scale presets from 75% to 125%.
- Reset settings and collapse/hide the floating panel.
- Settings are stored locally by the browser extension.

## Important limits
This modifies only the page presentation in your browser. It does not change Bloxels servers, other users' screens, game data, or account permissions. Internal Svelte controls are not yet mapped; that requires inspecting the live page DOM and testing selectors. Some visual effects may not affect canvas-rendered Unity UI.

## Project files
- `manifest.json` — Manifest V3 extension.
- `mod.js` — floating controls and local settings.
- `mod.css` — visual overrides.
