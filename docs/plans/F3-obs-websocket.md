---
description: "OBS link: the presenter view switches OBS scenes by cue and starts and stops the recording over obs-websocket"
status: planned
---

# OBS link over its WebSocket (F3)

**The user can:** in the presenter view, *Connect › Link with OBS…*: give the port (4455) and password, then see whether
OBS records and for how long, and start or stop the recording. A production cue `OBS: <scene name>` (with `at click N`
when wanted) switches OBS's program scene when the talk reaches it. Off until the presenter presses *Link*.

**Not included:** anything needed to present without OBS; a remote OBS (only 127.0.0.1); a new editor field (the
Production cues field already writes per-slide and per-click lines); streaming, sources or audio control.

**How it works.**
- New presenter-only part `12c-obs-link.js`: `obsLink` speaks obs-websocket 5 (Hello, Identify with the SHA-256
  challenge, Request, Event Outputs) to `ws://127.0.0.1:<port>`. No reconnect loop: a closed link says so and offers *Link* again.
- Password: kept in `sessionStorage` of the presenter tab only, never in the file, a copy or `localStorage`. The port is
  kept in `localStorage`.
- Scene: pure `obsSceneAt(cues, step)` gives the last `OBS` cue of the slide at or before the click; none leaves OBS as
  it is. Sent only when it differs from the last one sent, from the presenting window's update (the same place
  `operatorDesk.check` is called). An unknown scene name shows one toast.
- Recording: `GetRecordStatus` once after linking and every second while active (for the time);
  `RecordStateChanged` events keep the state; `StartRecord` / `StopRecord` from one button. *Stop* asks nothing twice:
  it is the button's own press. The presenter view shows a small "● REC 01:23" while OBS records.
- Cues of kind `OBS` stay private like all cues (no new copy rule).

**How we check it.** Unit tests for the authentication string (the protocol's documented example) and `obsSceneAt`.
A trial against a real portable OBS 30+ on this computer: link with a password, two scenes switch by cue, start and stop
make one recording file; a wrong password says so.

- [ ] link, password, state  - [ ] scene cues  - [ ] guide, release note, AGENTS.md network rule  - [ ] real OBS trial
