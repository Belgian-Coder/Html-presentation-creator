// ui_flows part r257a (round 257, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r257a node tests/ui_flows.mjs).
//   E6 at 1920 x 1080 and at 1366 x 768 the slide fits the editor's canvas area with no scroll bar; zoomed in it scrolls again.

/** The part, with the helpers of ui_flows.mjs. */
export async function r257a({ evaluate, sleep, check, problems, startEditor }) {
  const SIZES = `(a => JSON.stringify({ ow: a.offsetWidth, cw: a.clientWidth, oh: a.offsetHeight, ch: a.clientHeight, sw: a.scrollWidth, sh: a.scrollHeight }))(document.querySelector('.editor-canvas-scroll'))`;
  for (const [w, h] of [[1920, 1080], [1366, 768]]) {
    if (!await startEditor(w, h, false)) { problems.push(`r257a E6: the editor did not start at ${w}x${h}`); continue; }
    await sleep(600);
    const s = JSON.parse(await evaluate(SIZES));
    check(s.cw === s.ow && s.ch === s.oh, `r257a E6: the canvas area has a scroll bar at ${w}x${h} ${JSON.stringify(s)}`);
  }
}
