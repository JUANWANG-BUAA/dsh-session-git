# Contributing

Thanks for your interest in dsh-session-git
([github.com/JUANWANG-BUAA/dsh-session-git](https://github.com/JUANWANG-BUAA/dsh-session-git)).
It is a small, single-purpose
[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle:
fork a conversation at a completed turn and draw the family tree. It does
not rewind workspace files or merge session logs.

## Getting started

Dependencies install from npm — no special layout is required.

- `pnpm install` (frozen lockfile) + `pnpm run check:ci` works anywhere:
  the CI fallback declarations in `types/ci.d.ts` stand in for the harness
  client types.
- `pnpm run bootstrap` (optional) clones a pinned DeepSeek Harness checkout
  next to this repo and builds its client types, so `pnpm run check` runs
  against the real type contracts. `tsconfig.json` maps the client
  specifiers to that sibling checkout's `lib/types` when present.

## Checks

```sh
pnpm run check       # lint + typecheck (real harness types) + tests + build
pnpm run check:ci    # lint + typecheck with the CI fallback declarations + tests + build
```

Keep new parameters and fields typed rather than adding `any`.

## Tests

- `tests/*.test.ts` — policy and host tests via `node:test` (run as TypeScript
  through `node --experimental-strip-types`): fork planning, host-boundary
  replica, family tree, title increment, in-flight lock.
- `tests/session-git.client.test.tsx` — client UI tests via `vitest` +
  Testing Library (header picker, parent chip, turnTail, XSS-as-text).

Add or update tests for every behavior change. UI must keep calling
`executeFork` only — never `ISessions.fork` with a missing `atSeq` or
`increaseTitle: true`.

## Commit messages

Follow the repo's existing style: short imperative summary lines in Chinese
or English describing the change, e.g. `修复 …` / `Add …`.

## Pull requests

1. Fork, branch, change, test (`pnpm run check` green locally).
2. Update `README.md` / `README.zh.md` and `CHANGELOG.md` when behavior,
   configuration, or docs change.
3. Keep the two READMEs in sync — they are translations of each other.
4. Do not commit build outputs (`lib/`), tarballs, Playwright dumps, or secrets.
5. If you touch `src/client` and use more of the DeepSeek Harness client API,
   keep `types/ci.d.ts` in sync.

## Release notes

Unreleased changes go under an Unreleased heading of `CHANGELOG.md`
until the next version is cut. The current release is `0.1.0`.

## GitHub Releases (no npm)

Do not `npm publish`. Users install a packed tarball from GitHub Releases.

1. Bump `package.json` `version` and move Unreleased notes in `CHANGELOG.md`.
2. Commit and push `main`.
3. Tag the same version and push the tag:

```sh
git tag v0.1.0
git push origin v0.1.0
```

4. The **Release** workflow runs `check:ci`, `pnpm pack`, and uploads
   `dsh-session-git.tgz` (stable latest URL) plus
   `dsh-session-git-<version>.tgz` (pin). To retry without a new tag, use
   **Actions → Release → Run workflow** and pass the existing tag.

The latest install URL is:

```sh
dsh plugin --profile web add https://github.com/JUANWANG-BUAA/dsh-session-git/releases/latest/download/dsh-session-git.tgz
```
