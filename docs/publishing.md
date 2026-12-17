---
type: Guide
title: Validate and publish the plugin
description: Check the portable plugin, update versions and verify the marketplace copy.
status: stable
tags: [release, validation]
generated:
  by: "process:plugin-release"
  at: "2026-12-17T12:00:00Z"
stale_after: "2027-03-17T12:00:00Z"
---
# Validate and publish the plugin

Run `npm ci`, `npm test` and `claude plugin validate --strict .` on Node 24. The suite covers the launcher, the [sample models](modeling.md), MCP rollback and path limits, archive integrity and the release file list. The coverage gate compares exact counts against the repository baseline. The initial release has full coverage in each metric.

For a Sculta upgrade, verify the upstream package, replace the archive name and SHA-256 together, and retest both online and cached startup. Update the examples and skill if the language changes.

Keep the root plugin, client manifests and package version aligned. Submit a pull request to main with the changelog. A successful main build runs the Helms AI marketplace vendor workflow. It reads vendor.json, tests the source and validates a staged copy. A changed version opens a marketplace pull request. After the guard checks and required reviews pass, merge it and verify the catalog entry and the source revision in `.vendored-from`. A main run for an already published version leaves the copy unchanged.

Tag the validated source commit with its version prefixed by v. Publish release notes and export examples from the same commit.
