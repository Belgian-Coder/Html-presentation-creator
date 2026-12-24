// B57: a presenter view closed and reopened at once still gets its Coming up pictures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('Coming up: the idle wait of a closed view never holds back the new view', () => {
  const waits = [];
  const view = () => ({ querySelectorAll: () => [{ firstElementChild: { firstElementChild: null } }] });
  const context = load([['fillSoon', '10b-presenter-upnext.js']], { window: { requestIdleCallback: work => waits.push(work) }, presenter: {} });
  const strip = { pending: false, room: true, fillSoon: context.fillSoon };
  const old = view(), fresh = view();
  strip.fillSoon(old);
  strip.fillSoon(fresh);   // (reopened before the old wait ran)
  assert.equal(waits.length, 2);
  context.presenter.panel = fresh;
  waits[0]({ timeRemaining: () => 0 });
  assert.equal(strip.pending, fresh);
});
