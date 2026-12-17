---
type: Guide
title: Build and inspect a model
description: Use Sculta to model an assembly or solid, check geometry and export deliverables.
status: stable
tags: [sculta, modeling, blender]
generated:
  by: "process:plugin-release"
  at: "2026-12-17T12:00:00Z"
stale_after: "2027-03-17T12:00:00Z"
---
# Build and inspect a model

The plugin runs Sculta 0.4.7 locally. Its MCP server provides four stateful tools. Use `eval` to build parts, `inspect` to measure them, `tx` to checkpoint or undo changes and `export` to write the result. Keep a source file alongside exported assets because closing the process discards the session.

## Try a solid and an assembly

Run these commands from a plugin checkout with Node.js 24 or newer and tar.

```sh
node skills/sculta-3d-modeling/scripts/sculta.mts version
node skills/sculta-3d-modeling/scripts/sculta.mts build skills/sculta-3d-modeling/examples/radio.sculta first-look
node skills/sculta-3d-modeling/scripts/sculta.mts eval --strict --json --out plate.3mf skills/sculta-3d-modeling/examples/mount.sculta
```

The plate measures 84 × 34 × 5 mm. It has three through holes and one connected component. The radio uses separate solids and repeated parts. Change the frequency from 100.5 to a value between 88 and 108 MHz to adjust two controls together.

`build` accepts a self-contained source and a new directory whose parent exists. Avoid leading dashes, leading whitespace and commas in the source filename. It copies the source and evaluates it in the new directory, then writes a GLB, isometric PNG, orthographic SVG and JSON geometry report. Read warnings and check the part list before delivery. A watertight mesh can still have inadequate clearance.

## Choose an output

Use `--scene` on multipart CLI exports or `scene: true` over MCP. Without it Sculta defaults to the last modified part. Prefix temporary tools and cutters with an underscore. Use `spec scene` to see grouping and pivot syntax. Sculta uses Z up, and GLB converts to Y up.

```sh
node skills/sculta-3d-modeling/scripts/sculta.mts render --scene --view front --out front.png first-look/radio.sculta
node skills/sculta-3d-modeling/scripts/sculta.mts eval --strict --scene --out radio.blend first-look/radio.sculta
```

Blender imports Sculta's GLB in background mode for the second command. Install Blender locally and set `BLENDER_BIN` to its executable if discovery fails. For exchange, prefer GLB for named groups and materials, 3MF for a print with units, or OBJ for mesh editing. STL omits units and STEP stores faceted geometry. Direct exports can overwrite existing paths.

## Run offline

The first run fetches the pinned archive from registry.npmjs.org and verifies its SHA-256 before extracting. The default cache is `~/.cache/helms-ai/sculta`. Set `SCULTA_CACHE` to use a different writable folder. For offline use, copy the previously verified `sculta-3d-0.4.7.tgz` into that folder. If integrity verification fails, replace the damaged archive with a fresh copy. No scene data is sent to the registry.

MCP restricts mesh reads and exports to the server's working directory. A client may launch servers in its own directory. If a project file is outside that root, run the CLI in the intended project directory. Use trusted files and review paths in scripts before evaluation. The CLI has normal user filesystem access.

See [publication and checks](publishing.md) for test and release commands.
