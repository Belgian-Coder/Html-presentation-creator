// touch_flows_b118.mjs: B118: on a touch screen every field of the program has letters of 16 px or more (an iPhone zooms into a smaller one); a field inside a slide keeps its own letters.

/** Runs the part: `evaluate`, `check`, `device`, `problems` are the runner's own. */
export async function b118({ evaluate, check, problems, device }) {
  if (!await device(956, 440, '#numbers')) { problems.push('b118: the page did not start on a lying phone'); return; }
  const sizes = await evaluate(`(() => { const made = [...'input,select,textarea'.split(','), 'div'].flatMap(tag => [document.getElementById('deck'), document.querySelector('#stage .scene.is-active')].map(home => {
    const field = home.appendChild(document.createElement(tag)); if (tag === 'div') field.contentEditable = 'true'; field.style.fontSize = '12px'; return field; }));
    const out = made.map(field => parseFloat(getComputedStyle(field).fontSize)); made.forEach(field => field.remove()); return out; })()`);
  check(sizes.filter((size, i) => i % 2 === 0).every(size => size >= 16), 'b118: a field of the program is under 16 px on a phone ' + JSON.stringify(sizes));
  check(sizes.filter((size, i) => i % 2 === 1).every(size => size === 12), 'b118: the rule changed the letters of a field on a slide ' + JSON.stringify(sizes));
  const large = await evaluate(`['goto-input', 'qa-input'].map(name => { const field = document.getElementById('deck').appendChild(document.createElement('input')); field.className = name; const size = parseFloat(getComputedStyle(field).fontSize); field.remove(); return size; })`);
  check(large.every(size => size === 18), 'b118: a field that is larger than 16 px got smaller ' + JSON.stringify(large));
  const big = await evaluate(`(() => { const root = document.documentElement, was = root.style.fontSize; root.style.fontSize = '24px'; const field = document.getElementById('deck').appendChild(document.createElement('input')); const size = parseFloat(getComputedStyle(field).fontSize); field.remove(); root.style.fontSize = was; return size; })()`);
  check(big >= 24, 'b118: a field got smaller than the large letters of the page ' + big);
}
