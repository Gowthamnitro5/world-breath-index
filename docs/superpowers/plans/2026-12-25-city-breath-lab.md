# City Breath Lab Implementation Plan

**Goal:** Ship a local Vite app where a visitor can pick a city, watch Rapier smoke drift, and toggle sources.

**Architecture:** Vanilla Vite + Three.js + `@dimforge/rapier3d-compat`. Snapshot data lives in `src/data.js`. Scene, physics, and UI stay in separate modules.

**Tech:** Vite, Three.js, Rapier 3D compat, Bun.

## Files
- `src/data.js` — 12-city snapshot, sources, India outline
- `src/geo.js` — lon/lat to scene projection and wind vectors
- `src/physics.js` — Rapier world, smoke bodies, wind forces
- `src/scene.js` — Three.js map, markers, smoke meshes
- `src/ui.js` — city picker, toggles, readings, share
- `src/main.js` — boot and loop
- `src/style.css` — winter inversion visual system

## Tasks
1. Scaffold Vite and install Three.js + Rapier.
2. Load snapshot data and draw the India scene.
3. Emit Rapier smoke from enabled sources and apply wind.
4. Wire city switching, toggles, and share links.
5. Run the app and verify in the browser.
