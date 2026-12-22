// Unit tests of round 300: a font wait never holds anything up longer than its cap (fontsOrCap), and the faces still loading
// after the start-up's cap fit the slides again when they come after all (refitWhenFontsCome). The browser part is ui_flows r300.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, until } from './helpers.mjs';

const { fontsOrCap, refitWhenFontsCome } = load(['fontsOrCap', 'refitWhenFontsCome'], { setTimeout, Promise });
const never = () => new Promise(() => {});
const tick = ms => new Promise(done => setTimeout(done, ms));

test('fontsOrCap: a wait that never answers ends at the cap', async () => {
  const began = Date.now();
  await fontsOrCap(never(), 40);
  const took = Date.now() - began;
  assert.ok(took >= 35, 'ended after ' + took + ' ms');
});

test('fontsOrCap: a font that comes or fails before the cap ends the wait at once, and a failure is no error', async () => {
  let began = Date.now();
  await fontsOrCap(Promise.resolve(['face']), 5000);
  assert.ok(Date.now() - began < 4000);   // (well before the cap of 5 s, also on a busy machine)
  began = Date.now();
  await fontsOrCap(Promise.reject(new Error('bad font data')), 5000);
  assert.ok(Date.now() - began < 4000);   // (well before the cap of 5 s, also on a busy machine)
  await fontsOrCap(undefined, 5000);   // (a browser without the wait: nothing to wait for)
});

/** A stand-in FontFaceSet: faces with a status and a loaded promise that the test settles. */
function fakeFonts(statuses) {
  const faces = statuses.map(status => {
    const face = { status };
    face.loaded = new Promise((done, fail) => { face.come = () => { face.status = 'loaded'; done(face); }; face.fail = () => { face.status = 'error'; fail(new Error('x')); }; });
    face.loaded.catch(() => {});
    return face;
  });
  return { faces, forEach: fn => faces.forEach(fn) };
}

test('refitWhenFontsCome: measures once for faces that come together, again for a later one, never for a face that fails or never comes', async () => {
  const fonts = fakeFonts(['loading', 'loading', 'loading', 'loaded', 'loading']);
  let measured = 0;
  refitWhenFontsCome(fonts, () => measured++);
  await tick(10);
  assert.equal(measured, 0, 'nothing came yet');
  fonts.faces[0].come(); fonts.faces[1].come();
  await until(() => measured >= 1);
  await tick(10);
  assert.equal(measured, 1, 'two faces that came together: one measure');
  fonts.faces[2].come();
  await until(() => measured >= 2);
  await tick(10);
  assert.equal(measured, 2, 'a later face: one measure more');
  fonts.faces[4].fail();
  await tick(10);
  assert.equal(measured, 2, 'a face that failed keeps the fallback: no measure');
});

test('refitWhenFontsCome: a page without a font set does nothing', () => {
  assert.doesNotThrow(() => refitWhenFontsCome(null, () => assert.fail('measured')));
  assert.doesNotThrow(() => refitWhenFontsCome({}, () => assert.fail('measured')));
});
