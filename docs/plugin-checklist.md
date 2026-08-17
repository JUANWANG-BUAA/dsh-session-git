# Plugin checklist (dsh-plugin-development §13)

This package is a **publishable bundle** (skill path B), not an in-repo
workspace package and not a `cordis_define` session plugin.

Checked against `/Users/juanwang/.agents/skills/dsh-plugin-development/SKILL.md`
on 2026-08-17.

| Item | Status |
|---|---|
| Function plugin: named exports, no default export | Host `src/index.ts` and client `src/client/index.ts` |
| ESM `"type": "module"`; in-package imports use `.ts` | Yes |
| Hard deps via `inject`; optional via `ctx.get` | Client `inject = ['slots','locale','sessions']`. Host injects nothing. No undeclared `ctx.<key>` |
| Do not assign/delete Cordis mixin methods | Not done |
| Side effects reversible | `ctx.effect` (locale) + `slots.inject` / `register` |
| No agent-loop changes | Yes |
| Model-visible ⟺ in the log | Plugin adds no model-visible input and no custom session events |
| `Config` is a Schemastery schema, not a plain object | `src/index.ts` |
| Bundle `dsh.bundle` + patch + entry in `files` | Yes |
| Public GitHub repo metadata | `package.json` `repository` / `homepage` / `bugs` → JUANWANG-BUAA/dsh-session-git |
| Git install has self-contained `prepare` | `scripts/prepare.mjs`; packed tarball skips rebuild |
| User install without npm | GitHub Release tarball; `dsh plugin add` the `.tgz` URL |
| Optional sibling types for local `check` | `scripts/bootstrap.mjs` builds `../deepseek-harness` `lib/types` |
| Patch insert does not rely on deep-merge | `cordis.patch.yml` only inserts a row |
| Client: `slots.register`, components never see `ctx` | `createSessionGitPort` is injected; components take a port. Chain `turnTail` uses `priority`/`select`, not list `id` |
| Verified composition | `dsh --profile web --dump-config` shows `# == dsh-session-git` |

Not applicable: waterfall events, preset `isolate` realms, in-repo README
Model Experience / `./invariant` gates (path C only).

Known boot gap (documented, not a skill miss): web client entries are
created as `loader.create({ name })` without forwarding host yaml, so
`turnTail: false` in the host row is not yet seen by the browser half.
