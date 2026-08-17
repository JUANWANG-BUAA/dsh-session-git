# Changelog

All notable changes to dsh-session-git are documented in this file.

## Unreleased

### Changed

- Align the repo with dsh-full-remote: English `README.md` plus `README.zh.md`,
  Schemastery `Config`, eslint / `check` / `check:ci`, CI workflow,
  `CONTRIBUTING.md` / `SECURITY.md`, and optional `pnpm run bootstrap` for
  sibling harness client types.
- Point package metadata and Git install docs at
  `github.com/JUANWANG-BUAA/dsh-session-git`.
- Distribute via GitHub Release tarballs (`dsh-session-git.tgz`), not npm.
- Move planning notes to `docs/`. Ignore Playwright dumps and pack artifacts.

### Fixed

- Historical `turnTail` now registers at chain `priority: 50` so it cannot
  replace official produced-files. The chain entry no longer passes a list
  `id` (chain slots elect by `select` / `priority`).
- Overlapping forks of the same source are refused (`error.in-flight`).

## 0.1.0 — 2026-08-17

First installable release: fork from a completed turn and draw the family tree
in the header.

### Added

- Header “Branch from turn”: lists loaded completed `turn/end` seqs; picking
  a row calls `fork({ sessionId, atSeq })`.
- Historical `turnTail` “Branch from here”. The transcript **tail is not
  rendered** by this plugin; the official Branch control keeps it.
- Family-tree popover from sidebar `parentId`; archived parents become
  placeholders; `origin: subagent` is not a Git branch.
- Read-only parent chip.
- Every failure has a `messageKey`. Product copy does not say rewind / undo.

### Compatibility

- Host `session.fork` boundary selection is locked in
  `src/policy/host-boundary.ts` against DeepSeek Harness **0.1.0-rc.5**.
- Smoked on local CLI **0.1.0-rc.6**.
- Web boot does not forward host yaml; `turnTail` stays on by default;
  `prefillComposer: true` is ignored.

### Deferred to 0.2

- Event diff between two branches (needs Host reads of cold logs).
- Family-tree Markdown / JSON export.

### Compliance

- Slots and locale register through Cordis `effect` and unwind on uninstall.
- No custom session events; `agent-loop` is untouched.
- Source is never archived, cancelled, or auto-prompted. Children remain
  ordinary sessions after uninstall.
