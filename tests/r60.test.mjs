// F5: the separate camera recording — the sync marks beside the file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { cameraMarksCsv } = load([['cameraMarksCsv', '12c-obs-camera-record.js']]);

test('the marks file numbers each sync mark with its time in the camera file', () => {
  assert.equal(cameraMarksCsv([0.5, 1200.126]), 'mark,time_s\n1,0.50\n2,1200.13\n');
});
