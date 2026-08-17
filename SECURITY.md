# Security Policy

dsh-session-git is a Web UI plugin that calls the official
`session.fork` RPC. It does not expose a network listener. Please still
report anything that would fork the wrong turn, archive a source session,
or inject HTML from user message previews.

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x | Yes |
| < 0.1.0 | No |

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's private disclosure channel:

1. Open the repository → **Security** tab → **Report a vulnerability**
   (GitHub Security Advisory).
2. Include: affected version, impact, and reproduction steps.
3. You will receive an acknowledgement; disclosure timing can be coordinated.

## What to report

- Any path that calls `ISessions.fork` without an integer `turn/end` `atSeq`
  (the host would silently retarget to the latest completed turn).
- HTML / script injection from turn previews or session titles.
- Anything that archives, cancels, or truncates the source session.

## Security model at a glance

- The only Host fork path is `executeFork`. `atSeq` is never omitted.
- Overlapping forks of the same source are refused (`error.in-flight`).
- Picker previews are React text nodes, truncated to 48 characters.
- Titles are incremented with the official `(1)` / `（n）` rules and are
  not interpreted as markup.
- Uninstall removes slots and locale only. Child sessions remain ordinary
  sessions; `parentSession` is written by the official fork, not leftover
  plugin state.

See `README.md` for the stability contract and configuration notes.
